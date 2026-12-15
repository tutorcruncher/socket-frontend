/**
 * Shapes served by TutorCruncher's widget API, `/widgets/<public_key>/...`
 * (TutorCruncher2 `TutorCruncher/widgets/`, see its CLAUDE.md "The response contract").
 *
 * Timestamps are ISO 8601 in UTC with a trailing `Z`. Lists are `{count, results}`,
 * paged with `page` and `page_size`. An error body is `{detail}` or `{field: [messages]}`.
 */

/** A record a config names, as GET options sends it. */
export interface NamedRecord {
  id: number
  name: string
}

/** The five kinds of widget, in TutorCruncher's terms. */
export type WidgetKind = 'contractors' | 'services' | 'enquiry' | 'subject_enquiry' | 'packages'

// ---------------------------------------------------------------------------
// GET options
// ---------------------------------------------------------------------------

/** An enquiry form's config: which fields show (beyond name and email) and which are required. */
export interface EnquiryFieldsConfig {
  /** `client_phone`, `service_recipient_name`, `subject`, `qual_level` or `attr_<machine name>`. */
  form_fields: string[]
  required_fields: string[]
}

export interface ContractorsConfig extends EnquiryFieldsConfig {
  subject_categories: NamedRecord[]
  qual_levels: NamedRecord[]
  labels: NamedRecord[]
  layout: 'grid' | 'list'
  sort: 'name' | 'review_rating'
  description_field: NamedRecord | null
  show_location_search: boolean
  show_category_filter: boolean
  show_stars: boolean
  show_hours: boolean
  show_labels: boolean
  /** `review_rating`, `hours_taught`, `labels`, `skills` and `attr_<machine name>`. */
  profile_fields: string[]
  /** The Contact button on each tutor, and its form. */
  show_contact: boolean
}

export interface ServicesConfig extends EnquiryFieldsConfig {
  services: NamedRecord[]
  /** "Request another time": the lesson request form. */
  show_requests: boolean
  request_categories: NamedRecord[]
  qual_levels: NamedRecord[]
  /**
   * The editor's "Let visitors book without signing in" tick. The branch's settings can
   * override it, so the widget reads options' `guest_booking`, not this.
   */
  guest_booking: boolean
}

export interface EnquiryConfig extends EnquiryFieldsConfig {
  display: 'inline' | 'modal'
  /** Shown once an enquiry is sent; empty for the default. */
  thank_you: string
}

export interface SubjectEnquiryConfig extends EnquiryConfig {
  request_categories: NamedRecord[]
  qual_levels: NamedRecord[]
}

/** A widget's config, by kind. Every key is optional: an old config gains a key when saved. */
export type WidgetConfig = Partial<
  ContractorsConfig & ServicesConfig & EnquiryConfig & SubjectEnquiryConfig
>

/** What every widget on a branch is drawn with. */
export interface BranchOptions {
  /** ISO 4217 code, e.g. "GBP". */
  currency: string
  /** The branch's IANA timezone. */
  timezone: string
  distance_units: 'miles' | 'km'
  name_display: 'first_name' | 'first_name_initial' | 'full_name' | string
  gtm_container_id: string | null
  /** TutorCruncher's page of the branch's Client terms and privacy policy; null when it has neither. */
  terms_url: string | null
  /** A services widget's sign-in pop-up; null while the branch's Client login is off. */
  auth_url: string | null
}

export interface WidgetOptions {
  kind: WidgetKind
  name: string
  config: WidgetConfig
  branch: BranchOptions
  /**
   * A services widget's: whether a visitor can book without signing in (the editor's
   * tick, while the branch has Client signup and Client login on). Null for other kinds.
   */
  guest_booking: boolean | null
  /** Filled by later release stages: payments, custom code. */
  payment: PaymentConfig | null
  custom: unknown | null
  /** The Turnstile captcha frame, on TutorCruncher's domain; null on the editor's preview page. */
  captcha_url: string | null
}

// ---------------------------------------------------------------------------
// Contractors
// ---------------------------------------------------------------------------

export interface Skill {
  subject: string
  category: string | null
  qual_levels: string[]
}

export interface CustomField {
  name: string
  /** AttributeDefinition.attrtype, e.g. `text_short`, `text_extended`, `checkbox`, `select`, `date`. */
  type: string
  value: string | number | boolean
}

/**
 * A tutor on the list. Parts the widget's `show_*` settings switch off are left
 * out of the response, not sent empty.
 */
export interface ContractorSummary {
  id: number
  name: string
  town: string | null
  photo: string | null
  description: string | null
  skills?: Skill[]
  labels?: string[]
  review_rating?: number | null
  /** Whole hours. */
  hours_taught?: number
  /** Set on a location search: whole kilometres. */
  distance_km: number | null

  // --- Not served by TutorCruncher yet (ROADMAP §3.1, §3.2): rendered only when present. ---
  review_count?: number | null
  rate_from?: number | null
  remote?: boolean | null
  next_available?: string | null
}

/** A tutor's profile: what `profile_fields` ticks, and no distance. */
export interface Contractor extends Omit<ContractorSummary, 'distance_km'> {
  custom_fields: CustomField[]
  /** Not served by TutorCruncher yet (ROADMAP §3.1). */
  reviews?: Review[]
}

/** A written review. Not served by TutorCruncher yet (ROADMAP §3.1). */
export interface Review {
  id: number
  author: string
  rating: number
  body: string
  created: string
  service?: string | null
}

export interface ContractorListResponse {
  count: number
  results: ContractorSummary[]
  /** Set when the visitor searched a place: `found` is false when it couldn't be found. */
  location: { text: string; found: boolean } | null
}

/** A free slot from GET contractors/<id>/availability. */
export interface AvailabilitySlot {
  start: string
  finish: string
}

/** GET subjects. */
export interface Subject {
  id: number
  name: string
  category: string | null
}

/** GET qual-levels and GET subject-categories. */
export type QualLevel = NamedRecord
export type SubjectCategory = NamedRecord

// ---------------------------------------------------------------------------
// Services and appointments
// ---------------------------------------------------------------------------

/** Online, or in one of the company's classrooms. Lessons at somebody's home are never listed. */
export type DeliveryMode = 'online' | 'in_person'

/** One of the company's classrooms. `lat`/`lng` are null until its address is found on the map. */
export interface Classroom {
  id: number
  name: string
  address: string | null
  lat: number | null
  lng: number | null
}

/** A Job whose lessons a services widget offers. */
export interface Service {
  id: number
  name: string
  colour: string
  custom_fields: CustomField[]
  subject_categories: NamedRecord[]
  qual_levels: NamedRecord[]
  /** Whether it has an online lesson to book. */
  online: boolean
  /** The classrooms its bookable lessons are in, by name. */
  classrooms: Classroom[]
}

export interface ServiceListResponse {
  count: number
  results: Service[]
}

/**
 * GET classroom-distances?location=: how far each classroom the widget offers is
 * from where the visitor typed, nearest first. Distances, never the place's
 * coordinates. `location` is null when nothing was looked up (blank text, or
 * fewer than two classrooms on the map).
 */
export interface ClassroomDistancesResponse {
  location: { text: string; found: boolean } | null
  classrooms: { id: number; distance_km: number }[]
}

/** A tutor on a lesson: only those with an approved profile. */
export interface LessonTutor {
  id: number
  name: string
  photo: string | null
}

export interface Appointment {
  id: number
  topic: string
  start: string
  finish: string
  service: { id: number; name: string; colour: string; custom_fields: CustomField[] }
  /** Two-decimal string, rounded as an invoice rounds. */
  price: string
  /** Null when unlimited. */
  max_spaces: number | null
  spaces_taken: number
  delivery: DeliveryMode
  /** Null for an online lesson. */
  classroom: Classroom | null
  contractors: LessonTutor[]
}

export interface AppointmentListResponse {
  count: number
  results: Appointment[]
}

// ---------------------------------------------------------------------------
// Signed-in clients
// ---------------------------------------------------------------------------

/** Who signed in, as the sign-in pop-up posts it beside the signed payload. */
export interface ClientDetails {
  name: string
  students: NamedRecord[]
}

/** What the pop-up posts to the page, and the widget keeps for the session. */
export interface SsoSession {
  sso_data: string
  signature: string
  client: ClientDetails
}

export interface CheckClientResponse {
  credit_balance: { amount: string; currency: string } | null
  students: Array<NamedRecord & { booked: number[] }>
}

/** A place a client's student has on a lesson. */
export interface ClientBooking {
  id: number
  appointment: {
    id: number
    topic: string
    start: string
    finish: string
    service: { id: number; name: string }
  }
  student: NamedRecord
  can_cancel: boolean
  /** Null while the branch's clients can't cancel. */
  cancellation_deadline: string | null
}

/** POST booking-intent: a place held for a guest while they book it with `booking-confirm`. */
export interface BookingIntentResponse {
  booking_token: string
  /** The lesson's price as the widget listed it. */
  amount: { amount: string; currency: string }
  expires_at: string
}

/** POST lookup-client: whether an email address is one of the company's clients. */
export interface LookupClientResponse {
  known: boolean
}

export interface BookingListResponse {
  count: number
  results: ClientBooking[]
}

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------

export type EnquiryFieldType =
  | 'text'
  | 'email'
  | 'checkbox'
  | 'select'
  | 'date'
  | 'datetime'
  | 'integer'
  | 'decimal'

export interface EnquiryFieldChoice {
  value: string | number
  display_name: string
}

export interface EnquiryField {
  type: EnquiryFieldType
  field: string
  label: string
  required: boolean
  help_text?: string | null
  max_length?: number | null
  choices?: EnquiryFieldChoice[] | null
  /** `attributes` for a custom field, posted nested under that key. */
  prefix?: string | null
  sort_index?: number
}

export interface EnquiryFormInfo {
  visible: EnquiryField[]
}

// ---------------------------------------------------------------------------
// Payments and packages: not served by TutorCruncher yet (ROADMAP §3.5, §3.8).
// The packages flow runs on the mock layer (`api/mock.ts`) until they are.
// ---------------------------------------------------------------------------

export interface PaymentConfig {
  required: boolean
  provider: 'stripe'
  publishable_key?: string
  mode?: 'full' | 'deposit'
  deposit_amount?: number
  cancellation_policy?: string
  cancellation_policy_url?: string
}

export interface SavedCard {
  id: string
  brand: string
  last4: string
  exp_month: number
  exp_year: number
}

export interface CreditPackage {
  id: number
  name: string
  summary?: string | null
  description?: string | null
  cost: number
  bonus_credit: number
  icon?: string | null
  icon_colour?: string | null
}

export interface PackageIntent {
  purchase_id: string
  amount: number
  client_secret?: string
  saved_cards?: SavedCard[]
}

export interface PackageConfirmation {
  purchase_id: string
  status: 'paid'
  package: number
  amount_paid: number
  credit_added: number
  account_created?: boolean
  receipt_url?: string
}
