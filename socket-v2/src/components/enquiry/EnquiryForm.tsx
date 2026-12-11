import { useMemo, useState } from 'react'
import { useConfig, useApi } from '@/config/context'
import { useEnquiryForm } from '@/api/queries'
import { useEventCallback } from '@/lib/useEventCallback'
import type { ApiError } from '@/api/client'
import type { Contractor } from '@/api/types'
import { Field } from './Field'
import { Markdown } from '@/components/ui/Markdown'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { CenteredSpinner } from '@/components/ui/Spinner'
import { Captcha } from '@/components/shared/Captcha'

type FormValues = Record<string, unknown>

/** `subject` is the contact step of a lesson request: no intro, its own endpoint. */
export type EnquiryMode = 'plain' | 'modal' | 'con-modal' | 'subject'

const isEmpty = (v: unknown) => v === '' || v === undefined || v === null || v === false

/** Errors TutorCruncher gives a key of their own, shown beside what they are about. */
const CAPTCHA = 'captcha'
const TERMS = 'terms_and_conditions'

/**
 * The enquiry form, shared across every entry point. Its fields are the widget's
 * own, as its editor set them (GET enquiry); TutorCruncher checks them again, with
 * a Turnstile captcha, when it is sent.
 *
 * The optional props let another flow reuse it as its contact step: `endpoint`
 * and `extra` change where and what is posted, `onBack` adds a Back button and
 * `onSuccess` hands the result to the caller instead of showing the thank-you.
 */
export function EnquiryForm({
  mode,
  contractor,
  endpoint = 'enquiry',
  extra,
  onBack,
  onSuccess,
}: {
  mode: EnquiryMode
  contractor?: Contractor
  endpoint?: string
  /** Merged into the posted payload. */
  extra?: Record<string, unknown>
  onBack?: () => void
  onSuccess?: () => void
}) {
  const config = useConfig()
  const api = useApi()
  const emit = useEventCallback()
  const { data: formInfo, isLoading, isError } = useEnquiryForm()

  const [values, setValues] = useState<FormValues>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [topError, setTopError] = useState<string | null>(null)
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  // A token passes once: a new frame after every attempt.
  const [captchaRound, setCaptchaRound] = useState(0)

  const intro = useMemo(() => {
    if (contractor) return config.get_text('contractor_enquiry', { contractor_name: contractor.name })
    return config.get_text('enquiry')
  }, [config, contractor])

  if (isLoading) return <CenteredSpinner />
  if (isError || !formInfo) {
    return <Alert variant="danger">Something went wrong loading this form. Please try again.</Alert>
  }
  const fields = formInfo.visible

  const setValue = (key: string, prefix: string | null | undefined, value: unknown) => {
    setValues((prev) => {
      if (!prefix) return { ...prev, [key]: value }
      const group = { ...((prev[prefix] as FormValues) || {}), [key]: value }
      return { ...prev, [prefix]: group }
    })
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  const getValue = (key: string, prefix: string | null | undefined) =>
    prefix ? ((values[prefix] as FormValues)?.[key] ?? '') : (values[key] ?? '')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTopError(null)
    // Catch missing required fields here, with every one marked, rather than
    // waiting for the server to refuse the form (and spend the captcha).
    const missing: Record<string, string> = {}
    for (const f of fields) {
      if (f.required && isEmpty(getValue(f.field, f.prefix))) {
        missing[f.field] = config.get_text('apt_field_required')
      }
    }
    if (config.terms_link && !agreedTerms) missing[TERMS] = config.get_text('apt_must_accept_terms')
    // The editor's preview checks the form as a visitor's would be, then sends nothing.
    if (config.preview) {
      setErrors(missing)
      if (Object.keys(missing).length === 0) setTopError(config.get_text('preview_no_send'))
      return
    }
    if (!config.captcha_url) {
      setTopError(config.get_text('captcha_unavailable'))
      return
    }
    if (!captchaToken) missing[CAPTCHA] = config.get_text('captcha_required')
    setErrors(missing)
    if (Object.keys(missing).length > 0) return

    setSubmitting(true)
    try {
      const payload = {
        ...values,
        ...extra,
        ...(contractor && config.kind === 'contractors' ? { contractor: contractor.id } : {}),
        ...(config.terms_link ? { [TERMS]: true } : {}),
        captcha: captchaToken,
        // The page the form is on, and where the visitor came to it from.
        http_referrer: window.location.href,
        upstream_http_referrer: document.referrer || undefined,
      }
      await api.post(endpoint, payload, { expectedStatuses: [201] })
      emit('enquiry_submitted', { mode })
      if (onSuccess) onSuccess()
      else setSubmitted(true)
    } catch (err) {
      const apiErr = err as ApiError
      const body = apiErr.body
      if (apiErr.status === 400 && body) {
        // `{field: [messages]}`, custom fields under their own names.
        const fieldErrors: Record<string, string> = {}
        const known = new Set([...fields.map((f) => f.field), CAPTCHA, TERMS])
        const other: string[] = []
        for (const [k, v] of Object.entries(body)) {
          const message = Array.isArray(v) ? String(v[0]) : String(v)
          if (known.has(k)) fieldErrors[k] = message
          else other.push(message)
        }
        setErrors(fieldErrors)
        if (other.length) setTopError(other.join(' '))
      } else {
        setTopError('Something went wrong sending this form. Please try again.')
      }
    } finally {
      setSubmitting(false)
      setCaptchaToken('')
      setCaptchaRound((n) => n + 1)
    }
  }

  if (submitted) {
    const thanks =
      config.thank_you ??
      config.get_text(mode === 'plain' ? 'enquiry_submitted_thanks' : 'enquiry_modal_submitted_thanks')
    return (
      <Alert variant="success">
        <span className="tw:whitespace-pre-line">{thanks}</span>
      </Alert>
    )
  }

  const submitText =
    mode === 'subject'
      ? config.get_text('req_send')
      : contractor
        ? config.get_text('contractor_enquiry_button', { contractor_name: contractor.name })
        : config.get_text('submit_enquiry')

  return (
    // noValidate: required fields are checked above, with translatable messages.
    <form onSubmit={submit} noValidate className="tw:flex tw:flex-col tw:gap-4">
      {mode !== 'subject' && <Markdown content={intro} className="tw:text-muted-dark" />}
      {topError && <Alert variant="danger">{topError}</Alert>}

      <div className="tw:flex tw:flex-col tw:gap-4">
        {fields.map((field) => (
          <Field
            key={`${field.prefix ?? ''}.${field.field}`}
            field={field}
            value={getValue(field.field, field.prefix)}
            error={errors[field.field]}
            onChange={(v) => setValue(field.field, field.prefix, v)}
          />
        ))}
      </div>

      {config.terms_link && (
        <div className="tw:flex tw:flex-col tw:gap-1">
          <label className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
            <input
              type="checkbox"
              checked={agreedTerms}
              aria-invalid={!!errors[TERMS]}
              onChange={(e) => {
                setAgreedTerms(e.target.checked)
                if (e.target.checked) setErrors((prev) => ({ ...prev, [TERMS]: '' }))
              }}
              className="tw:mt-1"
            />
            <span>
              {config.get_text('terms_help')}{' '}
              <a href={config.terms_link} target="_blank" rel="noreferrer" className="tw:underline">
                {config.get_text('terms_link')}
              </a>
            </span>
          </label>
          {errors[TERMS] && <div className="tw:text-xs tw:text-error">{errors[TERMS]}</div>}
        </div>
      )}

      {config.captcha_url && (
        <div className="tw:flex tw:flex-col tw:gap-1">
          <Captcha
            key={captchaRound}
            onToken={(token) => {
              setCaptchaToken(token)
              if (token) setErrors((prev) => ({ ...prev, [CAPTCHA]: '' }))
            }}
          />
          {errors[CAPTCHA] && <div className="tw:text-xs tw:text-error">{errors[CAPTCHA]}</div>}
        </div>
      )}

      {onBack ? (
        <div className="tw:flex tw:gap-2 tw:pt-2 tw:border-t tw:border-default">
          <Button type="button" variant="secondary" onClick={onBack} disabled={submitting} className="tw:py-2.5">
            {config.get_text('apt_back')}
          </Button>
          <Button type="submit" disabled={submitting} className="tw:flex-1 tw:py-2.5">
            {submitText}
          </Button>
        </div>
      ) : (
        <Button type="submit" disabled={submitting}>
          {submitText}
        </Button>
      )}
    </form>
  )
}
