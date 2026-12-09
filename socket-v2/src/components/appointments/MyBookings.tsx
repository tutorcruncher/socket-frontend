import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useApi, useConfig } from '@/config/context'
import type { ClientBooking } from '@/api/types'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import { errorMessage } from '@/api/client'
import { useBookings } from '@/api/queries'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { CenteredSpinner } from '@/components/ui/Spinner'
import { CalendarPlusIcon } from '@/components/ui/Icons'
import { downloadIcs } from '@/lib/ics'
import { SignInCard } from './AccountLine'

/**
 * Lessons the signed-in client's students are booked on, with cancellation while
 * the company's policy allows it, so a parent needn't email to change a booking.
 */
export function MyBookings({ auth }: { auth: AppointmentAuth }) {
  const config = useConfig()
  const api = useApi()
  const queryClient = useQueryClient()
  const query = useBookings(auth)
  const [cancelling, setCancelling] = useState<number | null>(null)
  // Booking awaiting a yes/no on cancellation; inline rather than a browser dialog.
  const [confirming, setConfirming] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!auth.client) {
    return (
      <div className="tw:flex tw:flex-col tw:gap-3">
        <p className="tw:text-sm tw:text-muted-dark">{config.get_text('bookings_signin')}</p>
        <SignInCard auth={auth} />
      </div>
    )
  }

  const cancel = async (b: ClientBooking) => {
    setConfirming(null)
    setCancelling(b.id)
    setError(null)
    setNotice(null)
    try {
      await api.post(`bookings/${b.id}/cancel`, {}, { headers: auth.headers, expectedStatuses: [200] })
      setNotice(config.get_text('bookings_cancelled'))
      void auth.refreshAttendees()
      // Lessons regain the place, and the list loses the booking.
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['appointments-window'] })
      void queryClient.invalidateQueries({ queryKey: ['appointments-month'] })
    } catch (e) {
      auth.handleError(e)
      setError(errorMessage(e, config.get_text('bookings_cancel_failed')))
    } finally {
      setCancelling(null)
    }
  }

  if (query.isPending) return <CenteredSpinner message={config.get_text('loading')} />
  if (query.isError) return <Alert variant="danger">{config.get_text('bookings_load_failed')}</Alert>

  const bookings = query.data
  if (bookings.length === 0) {
    return (
      <div className="tw:flex tw:flex-col tw:gap-3">
        {notice && <Alert variant="success">{notice}</Alert>}
        <EmptyState
          title={config.get_text('bookings_none')}
          description={config.get_text('bookings_none_desc')}
          icon={<CalendarPlusIcon className="tw:w-10 tw:h-10" />}
        />
      </div>
    )
  }

  return (
    <div className="tw:flex tw:flex-col tw:gap-3">
      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}

      {bookings.map((b) => {
        const apt = b.appointment
        return (
          <div
            key={b.id}
            className="tcs-slot tw:flex tw:items-start tw:gap-3 tw:p-3 tw:bg-white tw:border tw:border-default tw:rounded-lg tw:shadow-sm"
          >
            <div className="tw:flex-1 tw:min-w-0">
              <div className="tw:font-medium tw:truncate">{apt.service.name}</div>
              <div className="tw:text-sm tw:text-muted-dark tw:mt-0.5">
                {config.format_dt(apt.start, 'full')} · {b.student.name}
              </div>
              {b.can_cancel && b.cancellation_deadline && (
                <div className="tw:text-xs tw:text-muted-dark tw:mt-1">
                  {config.get_text('bookings_free_until', { date: config.format_dt(b.cancellation_deadline, 'full') })}
                </div>
              )}
              {confirming === b.id ? (
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mt-2 tw:text-sm">
                  <span>{config.get_text('bookings_cancel_confirm', { student_name: b.student.name })}</span>
                  <Button size="small" variant="danger" onClick={() => void cancel(b)}>
                    {config.get_text('bookings_cancel_yes')}
                  </Button>
                  <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                    {config.get_text('bookings_cancel_keep')}
                  </Button>
                </div>
              ) : (
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mt-2">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() =>
                      downloadIcs(
                        { id: apt.id, start: apt.start, finish: apt.finish, title: apt.topic || apt.service.name, place: null },
                        config.name,
                      )
                    }
                  >
                    {config.get_text('apt_add_to_calendar')}
                  </Button>
                  {b.can_cancel ? (
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={cancelling === b.id}
                      onClick={() => setConfirming(b.id)}
                    >
                      {config.get_text('bookings_cancel')}
                    </Button>
                  ) : (
                    <span className="tw:text-xs tw:text-muted-dark">{config.get_text('bookings_cannot_cancel')}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
