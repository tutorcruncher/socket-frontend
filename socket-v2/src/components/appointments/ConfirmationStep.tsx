import { useConfig } from '@/config/context'
import type { Appointment, ClientBooking } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { CalendarPlusIcon, CheckIcon } from '@/components/ui/Icons'
import { downloadIcs } from '@/lib/ics'
import { lessonPlace } from '@/lib/delivery'

/**
 * Final step: what was booked, what happens next, and a calendar invite. A guest is
 * now a client with no password: TutorCruncher's welcome email lets them set one,
 * and they sign in to see their bookings and to book again.
 */
export function ConfirmationStep({
  apt,
  booking,
  guestEmail,
  onDone,
}: {
  apt: Appointment
  booking: ClientBooking
  /** Set when a visitor booked without signing in. */
  guestEmail?: string
  onDone: () => void
}) {
  const config = useConfig()
  const price = Number(apt.price)
  return (
    <div className="tw:flex tw:flex-col tw:items-center tw:text-center tw:gap-4 tw:py-2">
      <div className="tw:flex tw:items-center tw:justify-center tw:w-12 tw:h-12 tw:rounded-full tw:bg-success">
        <CheckIcon className="tw:w-5 tw:h-5 tw:text-success" />
      </div>

      {/* The step heading already says the lesson is booked. */}
      <div>
        <p className="tw:text-sm tw:text-muted-dark">
          {config.get_text('apt_confirmed_desc', {
            student_name: booking.student.name,
            service_name: apt.service.name,
          })}
        </p>
        <p className="tw:text-sm tw:text-muted-dark tw:mt-1">{config.format_dt(apt.start, 'full')}</p>
      </div>

      {price > 0 && (
        <p className="tw:text-sm tw:font-medium">
          {config.get_text('apt_invoiced_later', { amount: config.format_money(price) })}
        </p>
      )}

      <p className="tw:text-sm tw:text-muted-dark">
        {guestEmail
          ? config.get_text('apt_confirmed_email_plain_to', { email: guestEmail })
          : config.get_text('apt_confirmed_email_plain')}
      </p>

      {guestEmail && (
        <div className="tw:text-sm tw:text-muted-dark tw:max-w-md">
          <p>{config.get_text('apt_guest_set_password')}</p>
          <p className="tw:mt-1 tw:font-medium tw:text-primary">{config.get_text('apt_guest_next_time')}</p>
        </div>
      )}

      <div className="tw:flex tw:flex-wrap tw:justify-center tw:gap-2 tw:w-full">
        <Button
          variant="secondary"
          onClick={() =>
            downloadIcs(
              { id: apt.id, start: apt.start, finish: apt.finish, title: apt.topic || apt.service.name, place: lessonPlace(apt) },
              config.name,
            )
          }
          icon={<CalendarPlusIcon className="tw:w-3.5 tw:h-3.5" />}
        >
          {config.get_text('apt_add_to_calendar')}
        </Button>
        <Button onClick={onDone}>{config.get_text('apt_book_another')}</Button>
      </div>
    </div>
  )
}
