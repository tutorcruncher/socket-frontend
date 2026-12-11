import { useConfig } from '@/config/context'
import type { Appointment } from '@/api/types'
import { deliveryLabelKey, lessonPlace } from '@/lib/delivery'
import { CheckIcon } from '@/components/ui/Icons'
import { Photo } from '@/components/shared/Photo'
import { describeTimezone } from '@/lib/formatting'
import { dayKey } from '@/lib/calendar'
import { SummaryList, type SummaryRow } from '@/components/shared/SummaryList'
import { FieldValue } from '@/components/contractors/ContractorDetails'

/**
 * Left-hand booking summary. Starts as a lesson card (tutor, lesson type, its
 * custom fields, key facts) and gains the visitor's choices (date and time, place,
 * student, price) as they move through the flow, so the booking is always in view.
 */
export function SummaryRail({
  apt,
  studentName,
  showTotal,
  onChangeStudent,
  onChangeTime,
}: {
  apt: Appointment
  studentName?: string | null
  showTotal?: boolean
  /** Edit links on the summary rows, offered once the checkout is under way. */
  onChangeStudent?: () => void
  onChangeTime?: () => void
}) {
  const config = useConfig()
  const tutor = apt.contractors[0] ?? null
  const spaces = apt.max_spaces === null ? null : Math.max(apt.max_spaces - apt.spaces_taken, 0)

  // Key facts, checkmark-listed like a product card.
  const facts: string[] = [config.format_duration(apt.finish, apt.start)]
  facts.push(config.get_text(deliveryLabelKey(apt.delivery)))
  if (apt.delivery === 'online') facts.push(config.get_text('apt_online_no_travel'))
  facts.push(config.get_text('spaces', { spaces }))

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      <div className="tw:flex tw:items-start tw:gap-3">
        {/* As on the calendar: no photo, no avatar. */}
        {tutor?.photo && (
          <Photo
            src={tutor.photo}
            alt={tutor.name}
            placeholder="blank"
            className="tw:w-14 tw:h-14 tw:rounded-full tw:overflow-hidden tw:shrink-0"
          />
        )}
        <div className="tw:min-w-0">
          <h2 className="tw:flex tw:items-center tw:gap-2 tw:text-xl tw:font-medium tw:font-heading">
            {!tutor && apt.service.colour && (
              <span
                aria-hidden="true"
                className="tw:w-2.5 tw:h-2.5 tw:rounded-full tw:shrink-0"
                style={{ background: apt.service.colour }}
              />
            )}
            {apt.service.name}
          </h2>
          {tutor && (
            <p className="tw:text-sm tw:text-muted-dark tw:mt-1">
              {config.get_text('apt_with_tutor', { name: apt.contractors.map((c) => c.name).join(', ') })}
            </p>
          )}
        </div>
      </div>

      {apt.service.custom_fields.map((field, i) => (
        <div key={i} className="tw:text-muted-dark">
          <h3 className="tw:text-sm tw:font-semibold tw:font-heading tw:text-primary tw:mb-1">{field.name}</h3>
          <FieldValue field={field} />
        </div>
      ))}

      <ul className="tw:flex tw:flex-col tw:gap-1.5">
        {facts.map((f, i) => (
          <li key={i} className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
            <CheckIcon className="tw:w-3.5 tw:h-3.5 tw:mt-0.5 tw:shrink-0 tw:text-primary" />
            {f}
          </li>
        ))}
      </ul>

      <BookingSummary
        apt={apt}
        studentName={studentName}
        showTotal={showTotal}
        onChangeStudent={onChangeStudent}
        onChangeTime={onChangeTime}
        className="tw:pt-3 tw:border-t tw:border-default"
      />

      <p className="tw:text-xs tw:text-muted-dark">
        {config.get_text('assuming_timezone', { timezone: describeTimezone(config.timezone) })}
      </p>
    </div>
  )
}

/**
 * The booking as a label/value list: date, place, student and price. Used in the
 * rail, and inside the Review step on phones where the rail is out of view.
 * `lesson` names the lesson when there is no heading above to do so.
 */
export function BookingSummary({
  apt,
  lesson,
  studentName,
  showTotal,
  onChangeStudent,
  onChangeTime,
  className,
}: {
  apt: Appointment
  lesson?: string | null
  studentName?: string | null
  /** The invoiced total, once the checkout is under way. */
  showTotal?: boolean
  onChangeStudent?: () => void
  onChangeTime?: () => void
  className?: string
}) {
  const config = useConfig()
  const sameDay = dayKey(apt.start) === dayKey(apt.finish)
  const place = lessonPlace(apt)

  const rows: SummaryRow[] = []
  if (lesson) rows.push({ label: config.get_text('apt_summary_lesson'), value: lesson })
  rows.push({
    label: config.get_text('apt_summary_date'),
    value: sameDay
      ? config.format_dt(apt.start, 'full')
      : `${config.format_dt(apt.start, 'full')} to ${config.format_dt(apt.finish, 'full')}`,
    onChange: onChangeTime,
  })
  if (place) rows.push({ label: config.get_text('apt_summary_location'), value: place })
  if (studentName)
    rows.push({
      label: config.get_text('apt_summary_student'),
      value: studentName,
      onChange: onChangeStudent,
    })
  if (!showTotal) rows.push({ label: config.get_text('apt_summary_price'), value: config.format_money(apt.price) })

  return (
    <SummaryList
      rows={rows}
      total={showTotal ? { label: config.get_text('apt_summary_price'), value: config.format_money(apt.price) } : null}
      className={className}
    />
  )
}
