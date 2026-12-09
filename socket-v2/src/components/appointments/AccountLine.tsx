import { useConfig } from '@/config/context'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { cx } from '@/lib/utils'

const LINK =
  'tw:text-link tw:hover:underline tw:rounded tw:cursor-pointer tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link'

/**
 * Sign-in, offered while browsing. Anyone can look through the lessons; a client
 * signs in with TutorCruncher to book, see their bookings and which lessons their
 * students are already on. Hidden when the company's Client login is off.
 */
export function AccountLine({ auth, className }: { auth: AppointmentAuth; className?: string }) {
  const config = useConfig()
  if (!auth.client && !auth.canSignIn) return null
  return (
    <div className={cx('tw:flex tw:flex-wrap tw:items-center tw:gap-x-1.5 tw:text-sm tw:text-muted-dark', className)}>
      {auth.client ? (
        <>
          <span>{config.get_text('apt_signed_in_as', { name: auth.client.name })}</span>
          {auth.credit && Number(auth.credit.amount) > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {config.get_text('apt_credit', { amount: config.format_money(auth.credit.amount) })}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <button type="button" onClick={auth.signout} className={LINK}>
            {config.get_text('apt_sign_out')}
          </button>
        </>
      ) : (
        <>
          <span>{config.get_text('apt_already_client')}</span>
          <button type="button" onClick={auth.signin} className={LINK}>
            {config.get_text('apt_sign_in_instead')}
          </button>
        </>
      )}
    </div>
  )
}

/** The booking step for a visitor who hasn't signed in: booking needs an account. */
export function SignInCard({ auth }: { auth: AppointmentAuth }) {
  const config = useConfig()
  if (!auth.canSignIn) return <Alert variant="info">{config.get_text('apt_signin_unavailable')}</Alert>
  return (
    <div className="tw:flex tw:flex-col tw:items-start tw:gap-3">
      <p className="tw:text-sm tw:text-muted-dark">{config.get_text('apt_signin_help')}</p>
      <Button onClick={auth.signin}>{config.get_text('apt_signin_to_book')}</Button>
      {auth.signinNote === 'popup_blocked' && (
        <Alert variant="warning">{config.get_text('apt_signin_popup_blocked')}</Alert>
      )}
      {auth.signinNote === 'preview' && <Alert variant="info">{config.get_text('preview_no_signin')}</Alert>}
    </div>
  )
}
