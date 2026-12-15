import { useState } from 'react'
import { useConfig } from '@/config/context'
import { Button } from '@/components/ui/Button'
import { cx } from '@/lib/utils'
import {
  FIELD_BASE,
  FIELD_BORDER,
  FIELD_BORDER_ERROR,
  FIELD_LABEL,
} from '@/components/ui/fieldStyles'

/** What a visitor booking without an account tells TutorCruncher, as `booking-intent` takes it. */
export interface GuestDetails {
  first_name: string
  last_name: string
  email: string
  phone: string
  /** False when the lesson is for the visitor themselves: then there is no Student's name. */
  for_someone_else: boolean
  student_first_name: string
  /** Optional: TutorCruncher gives a Student with no last name the visitor's. */
  student_last_name: string
}

export type GuestField = Exclude<keyof GuestDetails, 'for_someone_else'>
export type GuestErrors = Partial<Record<GuestField, string>>

export const GUEST_FIELDS: GuestField[] = [
  'first_name',
  'last_name',
  'email',
  'phone',
  'student_first_name',
  'student_last_name',
]

const EMPTY: GuestDetails = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  for_someone_else: false,
  student_first_name: '',
  student_last_name: '',
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Who the lesson is for: the Student's name, or the visitor's when it's for them. */
export function guestStudentName(d: GuestDetails): string {
  const name = d.for_someone_else
    ? [d.student_first_name, d.student_last_name.trim() || d.last_name]
    : [d.first_name, d.last_name]
  return name.map((n) => n.trim()).filter(Boolean).join(' ')
}

/**
 * A visitor's details, for booking without an account: TutorCruncher makes them a
 * Client, and the Student the lesson is for (themselves, unless they name someone
 * else). Buying credit asks for the visitor alone (`withStudent` false).
 */
export function GuestBookingForm({
  initial,
  errors: serverErrors,
  submitting,
  withStudent = true,
  onSubmit,
  onUseSignIn,
}: {
  /** What they typed before, when they come back to change it. */
  initial?: GuestDetails | null
  /** TutorCruncher's refusals, by field. */
  errors?: GuestErrors
  submitting: boolean
  /** False when there is no lesson to put a student on, e.g. buying credit. */
  withStudent?: boolean
  onSubmit: (details: GuestDetails) => void
  /** Offers Sign in to a visitor who has an account; left out when nobody can sign in. */
  onUseSignIn?: () => void
}) {
  const config = useConfig()
  const uid = config.random_id
  const [values, setValues] = useState<GuestDetails>(initial ?? EMPTY)
  const [errors, setErrors] = useState<GuestErrors>(serverErrors ?? {})

  const set = <K extends keyof GuestDetails>(k: K, v: GuestDetails[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }))
    if (k !== 'for_someone_else' && errors[k as GuestField])
      setErrors((prev) => ({ ...prev, [k]: undefined }))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const required = config.get_text('apt_field_required')
    const next: GuestErrors = {}
    if (!values.first_name.trim()) next.first_name = required
    if (!values.last_name.trim()) next.last_name = required
    if (!values.email.trim()) next.email = required
    else if (!EMAIL_RE.test(values.email.trim())) next.email = config.get_text('apt_email_invalid')
    const forOther = withStudent && values.for_someone_else
    if (forOther && !values.student_first_name.trim()) next.student_first_name = required
    setErrors(next)
    if (Object.keys(next).length) return
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    ) as unknown as GuestDetails
    onSubmit(
      forOther ? trimmed : { ...trimmed, for_someone_else: false, student_first_name: '', student_last_name: '' },
    )
  }

  const field = (name: GuestField, label: string, props: Partial<FieldProps> = {}) => (
    <Field
      id={`tcs-${uid}-gb-${name}`}
      label={label}
      value={values[name]}
      onChange={(v) => set(name, v)}
      error={errors[name]}
      {...props}
    />
  )

  return (
    // noValidate: this form does its own validation with translatable messages.
    // Without it the browser's native bubble fires first on type="email"/required,
    // blocking submit, so our styled, tenant-customisable errors never render and
    // only the first offending field is reported.
    <form onSubmit={submit} noValidate className="tw:flex tw:flex-col tw:gap-4">
      {/* The heading and intro come from the flow shell. */}
      <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
        {field('first_name', config.get_text('apt_first_name'), { autoComplete: 'given-name', required: true })}
        {field('last_name', config.get_text('apt_last_name'), { autoComplete: 'family-name', required: true })}
      </div>
      {field('email', config.get_text('apt_your_email'), { type: 'email', autoComplete: 'email', required: true })}
      {field('phone', config.get_text('apt_your_phone'), { type: 'tel', autoComplete: 'tel', optional: true })}

      {withStudent && (
        <fieldset className="tw:flex tw:flex-col tw:gap-2">
          <legend className={cx(FIELD_LABEL, 'tw:mb-1')}>{config.get_text('apt_lesson_for')}</legend>
          {(
            [
              [false, 'apt_lesson_for_me'],
              [true, 'apt_lesson_for_other'],
            ] as const
          ).map(([other, label]) => (
            <label key={label} className="tw:flex tw:items-center tw:gap-2.5 tw:text-sm tw:cursor-pointer">
              <input
                type="radio"
                name={`tcs-${uid}-gb-for`}
                checked={values.for_someone_else === other}
                onChange={() => set('for_someone_else', other)}
              />
              {config.get_text(label)}
            </label>
          ))}
        </fieldset>
      )}

      {withStudent && values.for_someone_else && (
        <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2">
          {field('student_first_name', config.get_text('apt_student_first_name'), { required: true })}
          {field('student_last_name', config.get_text('apt_student_last_name'), {
            optional: true,
            help: config.get_text('apt_student_last_name_help'),
          })}
        </div>
      )}

      {/* Review still follows, so this must not read as the final step. */}
      <Button type="submit" disabled={submitting} className="tw:py-2.5 tw:mt-1">
        {config.get_text('apt_details_continue')}
      </Button>

      {onUseSignIn && (
        <div className="tw:text-sm tw:text-muted-dark tw:text-center">
          {config.get_text('apt_have_account')}{' '}
          <button
            type="button"
            onClick={onUseSignIn}
            className="tw:text-link tw:hover:underline tw:rounded tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link"
          >
            {config.get_text('apt_sign_in_instead')}
          </button>
        </div>
      )}
    </form>
  )
}

interface FieldProps {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  help?: string
  type?: string
  required?: boolean
  /** Most fields are required, so the odd one out is what gets marked. */
  optional?: boolean
  autoComplete?: string
}

function Field({ id, label, value, onChange, error, help, type = 'text', required, optional, autoComplete }: FieldProps) {
  const config = useConfig()
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label}
        {optional && config.get_text('apt_optional')}
      </label>
      <input
        id={id}
        type={type}
        aria-required={required}
        value={value}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cx(FIELD_BASE, 'tw:w-full', error ? FIELD_BORDER_ERROR : FIELD_BORDER)}
      />
      {help && !error && (
        <div id={`${id}-help`} className="tw:text-xs tw:text-muted-dark">
          {help}
        </div>
      )}
      {error && (
        <div id={`${id}-err`} className="tw:text-xs tw:text-error">
          {error}
        </div>
      )}
    </div>
  )
}
