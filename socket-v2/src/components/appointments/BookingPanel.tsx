import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useApi, useConfig } from '@/config/context'
import { useEventCallback } from '@/lib/useEventCallback'
import type {
  Appointment,
  BookingIntentResponse,
  ClientBooking,
  LookupClientResponse,
  NamedRecord,
} from '@/api/types'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import { errorMessage, type ApiError } from '@/api/client'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Captcha } from '@/components/shared/Captcha'
import { FlowLayout } from '@/components/shared/FlowLayout'
import { useBookingSteps } from './steps'
import { BookingSummary, SummaryRail } from './SummaryRail'
import { ReviewStep } from './ReviewStep'
import { ConfirmationStep } from './ConfirmationStep'
import { SignedInStudentPicker } from './SignedInStudentPicker'
import { SignInCard } from './AccountLine'
import {
  GUEST_FIELDS,
  GuestBookingForm,
  guestStudentName,
  type GuestDetails,
  type GuestErrors,
  type GuestField,
} from './GuestBookingForm'

type Step = 'details' | 'review' | 'confirmed'

/** An address TutorCruncher refused because it has an account: its message, and whether it's a client's. */
interface Refusal {
  message: string
  /** True once `lookup-client` says it's a client's, who can sign in to book. */
  canSignIn: boolean
}

/**
 * Booking checkout, inline on the host page:
 *
 *   details   → sign in with TutorCruncher and choose which student it's for, or,
 *               where the widget lets visitors book without signing in, their details
 *   review    → summary, the terms when the company has them, and a guest's captcha
 *   confirmed → what happens next, and a calendar invite
 *
 * TutorCruncher adds the student to the lesson as its client portal does: the
 * lesson is invoiced as usual, so nothing is paid here. A guest's booking holds the
 * place (`booking-intent`) and books it at once (`booking-confirm`), making them a
 * new client, whose next booking signs in.
 */
export function BookingPanel({
  apt,
  auth,
  onBack,
}: {
  apt: Appointment
  auth: AppointmentAuth
  onBack: () => void
}) {
  const config = useConfig()
  const api = useApi()
  const emit = useEventCallback()
  const queryClient = useQueryClient()
  const steps = useBookingSteps(false)

  const [step, setStep] = useState<Step>('details')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [student, setStudent] = useState<NamedRecord | null>(null)
  const [booking, setBooking] = useState<ClientBooking | null>(null)

  // A visitor booking without signing in.
  const asGuest = !auth.client && config.guest_booking
  const [guest, setGuest] = useState<GuestDetails | null>(null)
  const [guestErrors, setGuestErrors] = useState<GuestErrors>({})
  const [bookedAsGuest, setBookedAsGuest] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [captchaToken, setCaptchaToken] = useState('')
  const [captchaError, setCaptchaError] = useState<string | null>(null)
  // A token passes once: a new frame after every attempt.
  const [captchaRound, setCaptchaRound] = useState(0)
  // A refused address to ask `lookup-client` about with the next token.
  const lookupEmail = useRef<string | null>(null)

  const spacesAvailable = apt.max_spaces === null ? null : apt.max_spaces - apt.spaces_taken
  const attendeeIds = useMemo(() => new Set<number>(auth.attendees?.[apt.id] ?? []), [apt.id, auth.attendees])

  // Signing in or out part way through goes back to the start, as who it's for changes.
  const ready = auth.client ? !!student : asGuest && !!guest
  const activeStep: Step = step === 'confirmed' || (step === 'review' && ready) ? step : 'details'

  const booked = (data: { booking: ClientBooking }, asGuestBooking: boolean) => {
    setBooking(data.booking)
    setBookedAsGuest(asGuestBooking)
    setStep('confirmed')
    emit('booked_appointment', {
      appointment: apt.id,
      booking: data.booking.id,
      student: data.booking.student.id,
      guest: asGuestBooking,
    })
    // The lesson has a place fewer, and the client a booking more.
    for (const key of ['appointments-window', 'appointments-month', 'bookings'])
      void queryClient.invalidateQueries({ queryKey: [key] })
  }

  const book = async () => {
    if (!student) return
    setSubmitting(true)
    setError(null)
    try {
      const { data } = await api.post<{ booking: ClientBooking }>(
        'book-appointment',
        { appointment: apt.id, student: student.id },
        { headers: auth.headers },
      )
      booked(data, false)
      void auth.refreshAttendees()
    } catch (e) {
      auth.handleError(e)
      setError(errorMessage(e, config.get_text('apt_book_failed')))
    } finally {
      setSubmitting(false)
    }
  }

  const renewCaptcha = () => {
    setCaptchaToken('')
    setCaptchaRound((n) => n + 1)
  }

  /** Whether a refused address is a client's, so Sign in is worth offering. Costs a captcha, as it tells. */
  const lookupClient = async (email: string, captcha: string) => {
    setCaptchaToken('')
    try {
      const { data } = await api.post<LookupClientResponse>(
        'lookup-client',
        { email, captcha },
        { expectedStatuses: [200] },
      )
      if (data.known) setRefusal((r) => r && { ...r, canSignIn: true })
    } catch {
      // Without the answer the message still says what to do.
    } finally {
      renewCaptcha()
    }
  }

  const onCaptchaToken = (token: string) => {
    setCaptchaToken(token)
    if (!token) return
    setCaptchaError(null)
    const email = lookupEmail.current
    if (email) {
      lookupEmail.current = null
      void lookupClient(email, token)
    }
  }

  /** TutorCruncher refused the guest's booking: say why, where it can be put right. */
  const guestRefused = (e: unknown) => {
    const err = e as ApiError
    const body = err.body
    if (err.status === 400 && body) {
      const messages: Record<string, string> = {}
      for (const [k, v] of Object.entries(body)) messages[k] = Array.isArray(v) ? String(v[0]) : String(v)
      const fieldErrors: GuestErrors = {}
      for (const f of GUEST_FIELDS) if (messages[f]) fieldErrors[f as GuestField] = messages[f]
      if (messages.captcha) setCaptchaError(messages.captcha)
      const others = Object.keys(fieldErrors).filter((f) => f !== 'email')
      if (others.length) {
        // A detail the form can put right: back to it, with the message on the field.
        setGuestErrors(fieldErrors)
        setStep('details')
      } else if (fieldErrors.email) {
        // The address has an account. A client's can sign in: the next token asks which it is.
        setRefusal({ message: fieldErrors.email, canSignIn: false })
        if (auth.canSignIn && !config.preview && guest) lookupEmail.current = guest.email
      } else if (!messages.captcha) {
        setError(errorMessage(e, config.get_text('apt_book_failed')))
      }
      return
    }
    // 409: the lesson filled or can't be booked; 410: start again; 429: too many attempts.
    setError(errorMessage(e, config.get_text('apt_book_failed')))
    if (err.status === 409) {
      for (const key of ['appointments-window', 'appointments-month'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    }
  }

  const bookAsGuest = async () => {
    if (!guest) return
    setError(null)
    setRefusal(null)
    lookupEmail.current = null
    // The editor's preview has no captcha: its example data acts the booking out.
    if (!config.preview) {
      if (!config.captcha_url) {
        setError(config.get_text('captcha_unavailable'))
        return
      }
      if (!captchaToken) {
        setCaptchaError(config.get_text('captcha_required'))
        return
      }
    }
    setSubmitting(true)
    try {
      const { data: hold } = await api.post<BookingIntentResponse>('booking-intent', {
        appointment: apt.id,
        first_name: guest.first_name,
        last_name: guest.last_name,
        email: guest.email,
        phone: guest.phone,
        student_first_name: guest.student_first_name,
        student_last_name: guest.student_last_name,
        // Only reached once the box is ticked.
        terms_and_conditions: !!config.terms_link,
        captcha: captchaToken,
      })
      const { data } = await api.post<{ booking: ClientBooking }>('booking-confirm', {
        booking_token: hold.booking_token,
      })
      booked(data, true)
    } catch (e) {
      guestRefused(e)
    } finally {
      setSubmitting(false)
      renewCaptcha()
    }
  }

  const changeDetails = () => {
    setError(null)
    setRefusal(null)
    setStep('details')
  }

  const intros: Partial<Record<Step, string>> = {
    details: config.get_text(auth.client ? 'apt_step_details_intro' : asGuest ? 'apt_guest_intro' : 'apt_signin_needed'),
    review: config.get_text('apt_step_review_intro'),
  }
  const studentName = auth.client ? student?.name : guest ? guestStudentName(guest) : null
  // Edit links appear on review; on the details step the picker itself is the edit.
  const editable = activeStep === 'review'
  const onChangeStudent = editable ? changeDetails : undefined
  const onChangeTime = editable ? onBack : undefined

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <FlowLayout
        steps={steps}
        stepId={activeStep}
        back={
          activeStep !== 'confirmed' ? { label: config.get_text('apt_back_to_calendar'), onClick: onBack } : undefined
        }
        title={activeStep === 'confirmed' ? config.get_text('apt_confirmed_title') : undefined}
        intro={intros[activeStep]}
        // The confirmation is the record of the booking; a rail beside it would
        // repeat it and show stale "spaces available".
        rail={
          activeStep === 'confirmed' ? undefined : (
            <SummaryRail
              apt={apt}
              studentName={activeStep === 'review' ? studentName : null}
              showTotal={activeStep === 'review'}
              onChangeStudent={onChangeStudent}
              onChangeTime={onChangeTime}
            />
          )
        }
        railOnMobile={activeStep !== 'review'}
      >
        {error && <Alert variant="danger">{error}</Alert>}

        {activeStep === 'details' &&
          (auth.client ? (
            <SignedInStudentPicker
              auth={auth}
              attendeeIds={attendeeIds}
              disabled={spacesAvailable === 0}
              onChoose={(s) => {
                setStudent(s)
                setError(null)
                setStep('review')
              }}
            />
          ) : asGuest ? (
            <>
              <GuestBookingForm
                initial={guest}
                errors={guestErrors}
                submitting={submitting}
                onSubmit={(d) => {
                  setGuest(d)
                  setGuestErrors({})
                  setError(null)
                  setRefusal(null)
                  setStep('review')
                }}
                onUseSignIn={auth.canSignIn ? auth.signin : undefined}
              />
              {auth.signinNote === 'popup_blocked' && (
                <Alert variant="warning">{config.get_text('apt_signin_popup_blocked')}</Alert>
              )}
            </>
          ) : (
            <SignInCard auth={auth} />
          ))}

        {activeStep === 'review' && studentName && (
          <ReviewStep
            summary={
              <BookingSummary
                apt={apt}
                lesson={apt.service.name}
                studentName={studentName}
                showTotal
                onChangeStudent={onChangeStudent}
                onChangeTime={onChangeTime}
              />
            }
            submitLabel={config.get_text('apt_confirm_booking')}
            note={config.get_text(Number(apt.price) > 0 ? 'apt_invoiced_note' : 'apt_free_note')}
            requireTerms={!!config.terms_link}
            submitting={submitting}
            onBack={changeDetails}
            onContinue={() => void (auth.client ? book() : bookAsGuest())}
          >
            {!auth.client && refusal && (
              <Alert variant="warning">
                <div className="tw:flex tw:flex-col tw:gap-2">
                  <p>{refusal.message}</p>
                  <div className="tw:flex tw:flex-wrap tw:gap-2">
                    {refusal.canSignIn && auth.canSignIn && (
                      <Button type="button" onClick={auth.signin}>
                        {config.get_text('apt_sign_in_instead')}
                      </Button>
                    )}
                    <Button type="button" variant="secondary" onClick={changeDetails}>
                      {config.get_text('apt_change_details')}
                    </Button>
                  </div>
                </div>
              </Alert>
            )}
            {!auth.client && auth.signinNote === 'popup_blocked' && (
              <Alert variant="warning">{config.get_text('apt_signin_popup_blocked')}</Alert>
            )}
            {!auth.client && config.captcha_url && (
              <div className="tw:flex tw:flex-col tw:gap-1">
                <Captcha key={captchaRound} onToken={onCaptchaToken} />
                {captchaError && <div className="tw:text-xs tw:text-error">{captchaError}</div>}
              </div>
            )}
          </ReviewStep>
        )}

        {activeStep === 'confirmed' && booking && (
          <ConfirmationStep
            apt={apt}
            booking={booking}
            guestEmail={bookedAsGuest ? guest?.email : undefined}
            onDone={onBack}
          />
        )}
      </FlowLayout>
    </div>
  )
}
