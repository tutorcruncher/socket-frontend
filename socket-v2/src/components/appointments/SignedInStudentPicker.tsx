import { useConfig } from '@/config/context'
import type { NamedRecord } from '@/api/types'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { AccountLine } from './AccountLine'
import { CheckIcon } from '@/components/ui/Icons'

/**
 * Who is the lesson for? The students the signed-in client can book for, as
 * TutorCruncher sent them at sign-in: a booking needs one of them.
 */
export function SignedInStudentPicker({
  auth,
  attendeeIds,
  disabled,
  onChoose,
}: {
  auth: AppointmentAuth
  attendeeIds: Set<number>
  disabled: boolean
  onChoose: (student: NamedRecord) => void
}) {
  const config = useConfig()
  const students = auth.client?.students ?? []

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      {students.length === 0 ? (
        <Alert variant="warning">{config.get_text('apt_no_students')}</Alert>
      ) : (
        <div>
          <div className="tw:text-sm tw:font-medium tw:mb-2">{config.get_text('apt_student_existing')}</div>
          <div className="tw:flex tw:flex-col tw:gap-2">
            {students.map((s) => (
              <div
                key={s.id}
                className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:px-3 tw:py-2 tw:bg-content tw:border tw:border-default tw:rounded-lg"
              >
                <span className="tw:text-sm">{s.name}</span>
                {attendeeIds.has(s.id) ? (
                  <span className="tw:inline-flex tw:items-center tw:gap-1 tw:text-sm tw:text-success">
                    {config.get_text('apt_student_booked')} <CheckIcon className="tw:w-3.5 tw:h-3.5" />
                  </span>
                ) : (
                  <Button size="small" disabled={disabled} onClick={() => onChoose(s)}>
                    {config.get_text('apt_student_choose')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <AccountLine auth={auth} className="tw:pt-3 tw:border-t tw:border-default" />
    </div>
  )
}
