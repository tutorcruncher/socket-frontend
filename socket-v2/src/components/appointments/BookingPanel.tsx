import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useApi, useConfig } from '@/config/context'
import { useEventCallback } from '@/lib/useEventCallback'
import type { Appointment, ClientBooking, NamedRecord } from '@/api/types'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import { errorMessage } from '@/api/client'
import { Alert } from '@/components/ui/Alert'
import { FlowLayout } from '@/components/shared/FlowLayout'
import { useBookingSteps } from './steps'
import { BookingSummary, SummaryRail } from './SummaryRail'
import { ReviewStep } from './ReviewStep'
import { ConfirmationStep } from './ConfirmationStep'
import { SignedInStudentPicker } from './SignedInStudentPicker'
import { SignInCard } from './AccountLine'

type Step = 'details' | 'review' | 'confirmed'

/**
 * Booking checkout, inline on the host page:
 *
 *   details   → sign in with TutorCruncher, then choose which student it's for
 *   review    → summary, and the terms when the company has them
 *   confirmed → what happens next, and a calendar invite
 *
 * TutorCruncher adds the student to the lesson as its client portal does: the
 * lesson is invoiced as usual, so nothing is paid here.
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

  const spacesAvailable = apt.max_spaces === null ? null : apt.max_spaces - apt.spaces_taken
  const attendeeIds = useMemo(() => new Set<number>(auth.attendees?.[apt.id] ?? []), [apt.id, auth.attendees])

  // Signing out part way through goes back to the start.
  const activeStep: Step = !auth.client && step !== 'confirmed' ? 'details' : step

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
      setBooking(data.booking)
      setStep('confirmed')
      emit('booked_appointment', { appointment: apt.id, booking: data.booking.id, student: student.id })
      void auth.refreshAttendees()
      // The lesson has a place fewer, and the client a booking more.
      for (const key of ['appointments-window', 'appointments-month', 'bookings'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    } catch (e) {
      auth.handleError(e)
      setError(errorMessage(e, config.get_text('apt_book_failed')))
    } finally {
      setSubmitting(false)
    }
  }

  const intros: Partial<Record<Step, string>> = {
    details: config.get_text(auth.client ? 'apt_step_details_intro' : 'apt_signin_needed'),
    review: config.get_text('apt_step_review_intro'),
  }
  // Edit links appear on review; on the details step the picker itself is the edit.
  const editable = activeStep === 'review'
  const onChangeStudent = editable ? () => setStep('details') : undefined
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
              studentName={activeStep === 'review' ? student?.name : null}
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
          ) : (
            <SignInCard auth={auth} />
          ))}

        {activeStep === 'review' && student && (
          <ReviewStep
            summary={
              <BookingSummary
                apt={apt}
                lesson={apt.service.name}
                studentName={student.name}
                showTotal
                onChangeStudent={onChangeStudent}
                onChangeTime={onChangeTime}
              />
            }
            submitLabel={config.get_text('apt_confirm_booking')}
            note={config.get_text(Number(apt.price) > 0 ? 'apt_invoiced_note' : 'apt_free_note')}
            requireTerms={!!config.terms_link}
            submitting={submitting}
            onBack={() => setStep('details')}
            onContinue={() => void book()}
          />
        )}

        {activeStep === 'confirmed' && booking && (
          <ConfirmationStep apt={apt} booking={booking} onDone={onBack} />
        )}
      </FlowLayout>
    </div>
  )
}
