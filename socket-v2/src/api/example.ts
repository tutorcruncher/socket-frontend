/**
 * Example data for TutorCruncher's widget editor preview (`preview.html`). The
 * editor sends the unsaved settings, not any records, so the preview draws these
 * instead of calling the API. They follow the rules TutorCruncher's API does, so
 * a draft's settings show as they will on a website: a card leaves out what its
 * `show_*` settings switch off, a profile shows what `profile_fields` ticks, the
 * list sorts as `sort` says, and an enquiry asks for the draft's `form_fields`.
 *
 * Only the preview page imports this, so none of it is in `socket.js`.
 */
import type { Api, ApiError, ApiResult } from './client'
import { mockPost } from './mock'
import { PREVIEW_SESSION } from './previewClient'
import type { ResolvedConfig } from '@/config/types'
import { distancesFrom, type Point } from '@/lib/classrooms'
import type {
  Appointment,
  AppointmentListResponse,
  BookingIntentResponse,
  BookingListResponse,
  CheckClientResponse,
  ClientBooking,
  Classroom,
  ClassroomDistancesResponse,
  Contractor,
  ContractorListResponse,
  ContractorSummary,
  EnquiryField,
  EnquiryFormInfo,
  NamedRecord,
  Service,
  Skill,
  Subject,
} from './types'

/** What the editor sends beside the config: the labels of its lists of choices, by field and value. */
export type PreviewLabels = Record<string, Record<string, string>>

const CATEGORIES: NamedRecord[] = [
  { id: 1, name: 'English' },
  { id: 2, name: 'Languages' },
  { id: 3, name: 'Maths' },
  { id: 4, name: 'Sciences' },
]

const SUBJECTS: Subject[] = [
  { id: 1, name: 'English Language', category: 'English' },
  { id: 2, name: 'English Literature', category: 'English' },
  { id: 3, name: 'French', category: 'Languages' },
  { id: 4, name: 'Spanish', category: 'Languages' },
  { id: 5, name: 'Mathematics', category: 'Maths' },
  { id: 6, name: 'Further Maths', category: 'Maths' },
  { id: 7, name: 'Biology', category: 'Sciences' },
  { id: 8, name: 'Chemistry', category: 'Sciences' },
  { id: 9, name: 'Physics', category: 'Sciences' },
]

const LEVELS: NamedRecord[] = [
  { id: 1, name: 'Primary' },
  { id: 2, name: 'Key Stage 3' },
  { id: 3, name: 'GCSE' },
  { id: 4, name: 'A Level' },
]

interface ExampleTutor {
  id: number
  first: string
  last: string
  town: string
  bio: string
  subjects: string[]
  levels: string[]
  labels: string[]
  rating: number
  hours: number
}

const TUTORS: ExampleTutor[] = [
  {
    id: 1,
    first: 'Ana',
    last: 'Okafor',
    town: "Shepherd's Bush",
    bio: 'I teach French and Spanish to GCSE and A Level, with plenty of speaking practice so students go into orals feeling ready.',
    subjects: ['French', 'Spanish'],
    levels: ['GCSE', 'A Level'],
    labels: ['Teaches online'],
    rating: 4.7,
    hours: 120,
  },
  {
    id: 2,
    first: 'Ben',
    last: 'Hughes',
    town: 'Manchester',
    bio: 'English teacher of six years. I help students plan essays they can write under time pressure, and enjoy them.',
    subjects: ['English Language', 'English Literature'],
    levels: ['Key Stage 3', 'GCSE', 'A Level'],
    labels: ['DBS checked'],
    rating: 4.5,
    hours: 85,
  },
  {
    id: 3,
    first: 'Chloe',
    last: 'Patel',
    town: 'Bristol',
    bio: 'Chemistry and Biology, taught with lots of worked past paper questions and short weekly recaps.',
    subjects: ['Chemistry', 'Biology'],
    levels: ['GCSE', 'A Level'],
    labels: ['DBS checked', 'Teaches online'],
    rating: 4.9,
    hours: 240,
  },
  {
    id: 4,
    first: 'Daniel',
    last: 'Reyes',
    town: 'Camden',
    bio: 'Maths from Key Stage 3 to Further Maths. I find the one example that makes an idea click.',
    subjects: ['Mathematics', 'Further Maths'],
    levels: ['Key Stage 3', 'GCSE', 'A Level'],
    labels: ['DBS checked'],
    rating: 4.8,
    hours: 310,
  },
  {
    id: 5,
    first: 'Elena',
    last: 'Rossi',
    town: 'Islington',
    bio: 'Physics graduate who loves turning formulas into something students can picture.',
    subjects: ['Physics', 'Mathematics'],
    levels: ['GCSE', 'A Level'],
    labels: ['Teaches online'],
    rating: 4.6,
    hours: 60,
  },
  {
    id: 6,
    first: 'Femi',
    last: 'Adeyemi',
    town: 'Leeds',
    bio: 'Primary and Key Stage 3 maths and English, at a gentle pace that builds confidence.',
    subjects: ['Mathematics', 'English Language'],
    levels: ['Primary', 'Key Stage 3'],
    labels: ['DBS checked'],
    rating: 5,
    hours: 180,
  },
]

/** The tutor the editor's profile and contact steps open. */
export const EXAMPLE_PROFILE_ID = 4

const ROOMS: Classroom[] = [
  { id: 1, name: 'High Street classroom', address: '12 High Street', lat: 51.528, lng: -0.1416 },
  { id: 2, name: 'Library room', address: '3 Park Road', lat: 51.532, lng: -0.178 },
]

// Where the preview takes any postcode typed to be, so its classrooms sort as a visitor's would.
const EXAMPLE_VISITOR: Point = { lat: 51.5246, lng: -0.134 }

/** GET classroom-distances from example data: whatever was typed is found, at `EXAMPLE_VISITOR`. */
function classroomDistances(args: Record<string, unknown>): ClassroomDistancesResponse {
  const text = String(args.location ?? '').trim()
  if (!text) return { location: null, classrooms: [] }
  const classrooms = [...distancesFrom(ROOMS, EXAMPLE_VISITOR)]
    .map(([id, km]) => ({ id, distance_km: Math.round(km * 10) / 10 }))
    .sort((a, b) => a.distance_km - b.distance_km)
  return { location: { text, found: true }, classrooms }
}

interface ExampleJob {
  service: Service
  price: string
  max_spaces: number | null
  tutor: number
  /** Weekday (0 Sunday), UTC hour and minute, and where: a classroom's id or online. */
  times: Array<{ weekday: number; hour: number; minute: number; room: number | null }>
}

const JOBS: ExampleJob[] = [
  {
    service: {
      id: 1,
      name: 'GCSE Maths',
      colour: '#4f46e5',
      custom_fields: [
        {
          name: 'About the course',
          type: 'text_extended',
          value: 'A weekly class working through the GCSE syllabus, with a past paper every half term.',
        },
      ],
      subject_categories: [{ id: 3, name: 'Maths' }],
      qual_levels: [{ id: 3, name: 'GCSE' }],
      online: true,
      classrooms: [ROOMS[0]],
    },
    price: '45.00',
    max_spaces: 6,
    tutor: 4,
    times: [
      { weekday: 1, hour: 17, minute: 0, room: null },
      { weekday: 6, hour: 10, minute: 0, room: 1 },
    ],
  },
  {
    service: {
      id: 2,
      name: 'A Level Chemistry',
      colour: '#059669',
      custom_fields: [],
      subject_categories: [{ id: 4, name: 'Sciences' }],
      qual_levels: [{ id: 4, name: 'A Level' }],
      online: false,
      classrooms: ROOMS,
    },
    price: '60.00',
    max_spaces: 8,
    tutor: 3,
    times: [
      { weekday: 3, hour: 16, minute: 0, room: 1 },
      { weekday: 6, hour: 11, minute: 30, room: 2 },
    ],
  },
  {
    service: {
      id: 3,
      name: 'Year 6 English',
      colour: '#d97706',
      custom_fields: [],
      subject_categories: [{ id: 1, name: 'English' }],
      qual_levels: [{ id: 1, name: 'Primary' }],
      online: true,
      classrooms: [],
    },
    price: '30.00',
    max_spaces: null,
    tutor: 6,
    times: [{ weekday: 2, hour: 16, minute: 30, room: null }],
  },
]

/** A tutor's name as the branch shows names. */
function tutorName(config: ResolvedConfig, t: ExampleTutor): string {
  if (config.branch.name_display === 'full_name') return `${t.first} ${t.last}`
  if (config.branch.name_display === 'first_name') return t.first
  return `${t.first} ${t.last[0]}`
}

function skills(t: ExampleTutor): Skill[] {
  return t.subjects.map((subject) => ({
    subject,
    category: SUBJECTS.find((s) => s.name === subject)?.category ?? null,
    qual_levels: t.levels,
  }))
}

function card(config: ResolvedConfig, t: ExampleTutor, distance: number | null): ContractorSummary {
  const w = config.widget
  return {
    id: t.id,
    name: tutorName(config, t),
    town: t.town,
    photo: null,
    // A card's description is the custom field the editor chose; without one there is none.
    description: w.description_field ? t.bio : null,
    skills: skills(t),
    ...(w.show_labels !== false ? { labels: t.labels } : {}),
    ...(w.show_stars !== false ? { review_rating: t.rating } : {}),
    ...(w.show_hours !== false ? { hours_taught: t.hours } : {}),
    distance_km: distance,
  }
}

function profile(config: ResolvedConfig, labels: PreviewLabels, t: ExampleTutor): Contractor {
  // A widget with no `profile_fields` (a services widget's tutor) shows all of it.
  const ticked = config.widget.profile_fields
  const shows = (part: string) => !ticked || ticked.includes(part)
  // As in TC, the description field shows as the description, only when ticked, and not again as a custom field. The
  // editor names it as its option reads ("Bio (Long Textbox)"), and the ticks by the field's own name ("Bio").
  const descriptionName = config.widget.description_field?.name
  const isDescription = (field: string) => {
    const label = labels.profile_fields?.[field]
    return !!descriptionName && !!label && (descriptionName === label || descriptionName.startsWith(`${label} (`))
  }
  const customFields = (ticked ?? []).filter((f) => f.startsWith('attr_'))
  return {
    id: t.id,
    name: tutorName(config, t),
    town: t.town,
    photo: null,
    description: descriptionName && (!ticked || customFields.some(isDescription)) ? t.bio : null,
    ...(shows('skills') ? { skills: skills(t) } : {}),
    ...(shows('labels') ? { labels: t.labels } : {}),
    ...(shows('review_rating') ? { review_rating: t.rating } : {}),
    ...(shows('hours_taught') ? { hours_taught: t.hours } : {}),
    custom_fields: customFields
      .filter((f) => !isDescription(f))
      .map((f) => ({ name: labels.profile_fields?.[f] ?? f.slice(5), type: 'text_short', value: 'Example answer' })),
  }
}

function contractors(config: ResolvedConfig, args: Record<string, unknown>): ContractorListResponse {
  const location = typeof args.location === 'string' && args.location ? args.location : null
  const category = CATEGORIES.find((c) => c.id === Number(args.subject_category))
  let tutors = category
    ? TUTORS.filter((t) => t.subjects.some((s) => SUBJECTS.find((x) => x.name === s)?.category === category.name))
    : [...TUTORS]
  // Near to far on a location search; otherwise as the editor sorts them.
  const distance = (t: ExampleTutor) => (location ? ((t.id * 7) % 11) + 1 : null)
  if (location) tutors.sort((a, b) => distance(a)! - distance(b)!)
  else if (config.widget.sort === 'review_rating') tutors.sort((a, b) => b.rating - a.rating)
  else tutors.sort((a, b) => tutorName(config, a).localeCompare(tutorName(config, b)))
  const size = Number(args.page_size) || 8
  const page = Number(args.page) || 1
  const count = tutors.length
  tutors = tutors.slice((page - 1) * size, page * size)
  return {
    count,
    results: tutors.map((t) => card(config, t, distance(t))),
    location: location ? { text: location, found: true } : null,
  }
}

/** Lessons on the example Jobs for the next eight weeks, soonest first. */
function lessons(config: ResolvedConfig): Appointment[] {
  const now = Date.now()
  const today = new Date()
  const base = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const result: Appointment[] = []
  let id = 1
  for (let day = 0; day < 56; day++) {
    const date = new Date(base + day * 86_400_000)
    for (const job of JOBS) {
      for (const time of job.times) {
        if (time.weekday !== date.getUTCDay()) continue
        const start = new Date(base + day * 86_400_000 + (time.hour * 60 + time.minute) * 60_000)
        const lessonId = id++
        if (start.getTime() <= now) continue
        const tutor = TUTORS.find((t) => t.id === job.tutor)!
        const room = ROOMS.find((r) => r.id === time.room) ?? null
        const { id: serviceId, name, colour, custom_fields } = job.service
        result.push({
          id: lessonId,
          topic: name,
          start: start.toISOString().replace('.000Z', 'Z'),
          finish: new Date(start.getTime() + 3_600_000).toISOString().replace('.000Z', 'Z'),
          service: { id: serviceId, name, colour, custom_fields },
          price: job.price,
          max_spaces: job.max_spaces,
          spaces_taken: job.max_spaces === null ? 2 : lessonId % job.max_spaces,
          delivery: room ? 'in_person' : 'online',
          classroom: room,
          contractors: [{ id: tutor.id, name: tutorName(config, tutor), photo: null }],
        })
      }
    }
  }
  return result.sort((a, b) => a.start.localeCompare(b.start))
}

function appointments(config: ResolvedConfig, args: Record<string, unknown>): AppointmentListResponse {
  const services = typeof args.services === 'string' ? args.services.split(',').map(Number) : null
  const rooms = typeof args.classrooms === 'string' ? args.classrooms.split(',').map(Number) : null
  const day = (iso: string) => iso.substring(0, 10)
  const found = lessons(config).filter(
    (a) =>
      (!services || services.includes(a.service.id)) &&
      (!args.delivery || a.delivery === args.delivery) &&
      (!rooms || (a.classroom !== null && rooms.includes(a.classroom.id))) &&
      (!args.start_after || day(a.start) > String(args.start_after)) &&
      (!args.start_before || day(a.start) < String(args.start_before)),
  )
  const size = Number(args.page_size) || 50
  const page = Number(args.page) || 1
  return { count: found.length, results: found.slice((page - 1) * size, page * size) }
}

/** The enquiry form as the draft asks for it: name and email, then its `form_fields`. */
function enquiryForm(config: ResolvedConfig, labels: PreviewLabels): EnquiryFormInfo {
  const required = config.widget.required_fields ?? []
  const asked = config.widget.form_fields ?? ['client_phone', 'service_recipient_name']
  const field = (name: string, label: string, extra: Partial<EnquiryField> = {}): EnquiryField => ({
    field: name,
    type: 'text',
    label,
    required: required.includes(name),
    help_text: null,
    max_length: 255,
    choices: null,
    prefix: null,
    sort_index: 0,
    ...extra,
  })
  const visible: EnquiryField[] = [
    field('client_name', 'Name', { required: true }),
    field('client_email', 'Email', { type: 'email', required: true }),
  ]
  for (const name of asked) {
    const label = labels.form_fields?.[name] ?? name
    if (name === 'subject') {
      visible.push(field(name, label, { type: 'select', choices: SUBJECTS.map((s) => ({ value: s.id, display_name: s.name })) }))
    } else if (name === 'qual_level') {
      visible.push(field(name, label, { type: 'select', choices: LEVELS.map((l) => ({ value: l.id, display_name: l.name })) }))
    } else if (name.startsWith('attr_')) {
      // A custom field is sent under its machine name, inside `attributes`.
      visible.push(field(name.slice(5), label, { prefix: 'attributes', required: required.includes(name) }))
    } else {
      visible.push(field(name, label))
    }
  }
  return { visible: visible.map((f, i) => ({ ...f, sort_index: i })) }
}

/**
 * The test client's bookings, made in the preview: kept in the page, so booking a
 * lesson shows in My bookings and cancelling it takes it away, until the page reloads.
 */
const testBookings: ClientBooking[] = []
let bookingSeq = 1

function checkClient(): CheckClientResponse {
  return {
    credit_balance: null,
    students: PREVIEW_SESSION.client.students.map((s) => ({
      ...s,
      booked: testBookings.filter((b) => b.student.id === s.id).map((b) => b.appointment.id),
    })),
  }
}

/** POST book-appointment for the test client: the place is "booked" in the page only. */
function bookAppointment(config: ResolvedConfig, body: Record<string, unknown>): { booking: ClientBooking } | null {
  const apt = lessons(config).find((a) => a.id === Number(body.appointment))
  const student = PREVIEW_SESSION.client.students.find((s) => s.id === Number(body.student))
  if (!apt || !student) return null
  const booking: ClientBooking = {
    id: bookingSeq++,
    appointment: {
      id: apt.id,
      topic: apt.topic,
      start: apt.start,
      finish: apt.finish,
      service: { id: apt.service.id, name: apt.service.name },
    },
    student,
    can_cancel: true,
    cancellation_deadline: null,
  }
  testBookings.push(booking)
  return { booking }
}

/**
 * A guest's booking in the preview: `booking-intent` keeps what they typed under a
 * made-up token and `booking-confirm` "books" it, in the page only. The address is
 * never looked up, so the admin sees the booking as a new visitor would.
 */
const guestHolds = new Map<string, { appointment: number; student: string }>()

function bookingIntent(config: ResolvedConfig, body: Record<string, unknown>): BookingIntentResponse | null {
  const apt = lessons(config).find((a) => a.id === Number(body.appointment))
  if (!apt) return null
  const str = (k: string) => String(body[k] ?? '').trim()
  const student = str('student_first_name')
    ? `${str('student_first_name')} ${str('student_last_name') || str('last_name')}`
    : `${str('first_name')} ${str('last_name')}`
  const token = `preview-${bookingSeq++}`
  guestHolds.set(token, { appointment: apt.id, student })
  return {
    booking_token: token,
    amount: { amount: apt.price, currency: config.branch.currency },
    expires_at: new Date(Date.now() + 20 * 60_000).toISOString(),
  }
}

function bookingConfirm(config: ResolvedConfig, body: Record<string, unknown>): { booking: ClientBooking } | null {
  const hold = guestHolds.get(String(body.booking_token))
  const apt = hold && lessons(config).find((a) => a.id === hold.appointment)
  if (!hold || !apt) return null
  return {
    booking: {
      id: bookingSeq++,
      appointment: {
        id: apt.id,
        topic: apt.topic,
        start: apt.start,
        finish: apt.finish,
        service: { id: apt.service.id, name: apt.service.name },
      },
      student: { id: 0, name: hold.student },
      can_cancel: true,
      cancellation_deadline: null,
    },
  }
}

/**
 * The API, answered from example data. Nothing is ever sent: the test client's
 * bookings and a package's card payment are acted out in the page, and an enquiry
 * says it would be sent on the company's website.
 */
export function exampleApi(config: ResolvedConfig, labels: PreviewLabels): Api {
  const ok = <T>(data: T, status = 200): Promise<ApiResult<T>> => Promise.resolve({ status, data })
  const answer = (path: string, args: Record<string, unknown> = {}): Promise<ApiResult<unknown>> => {
    const p = path.replace(/^\/|\/$/g, '')
    const profileMatch = p.match(/^contractors\/(\d+)$/)
    if (profileMatch) {
      const tutor = TUTORS.find((t) => t.id === Number(profileMatch[1]))
      return tutor ? ok(profile(config, labels, tutor)) : ok(null, 404)
    }
    if (/^contractors\/\d+\/availability$/.test(p)) return ok([])
    switch (p) {
      case 'contractors':
        return ok(contractors(config, args))
      case 'subject-categories':
        return ok(CATEGORIES)
      case 'subjects':
        return ok(SUBJECTS)
      case 'qual-levels':
        return ok(config.widget.qual_levels?.length ? config.widget.qual_levels : LEVELS)
      case 'services':
        return ok({ count: JOBS.length, results: JOBS.map((j) => j.service) })
      case 'appointments':
        return ok(appointments(config, args))
      case 'classroom-distances':
        return ok(classroomDistances(args))
      case 'check-client':
        return ok(checkClient())
      case 'bookings':
        return ok<BookingListResponse>({ count: testBookings.length, results: testBookings })
      case 'enquiry':
        return ok(enquiryForm(config, labels))
      default: {
        const err: ApiError = { msg: `The preview has no example data for ${p}.`, url: p, status: 404 }
        return Promise.reject(err)
      }
    }
  }
  return {
    get: <T>(path: string, args?: Record<string, unknown>) => answer(path, args) as Promise<ApiResult<T>>,
    post: <T>(path: string, data?: unknown): Promise<ApiResult<T>> => {
      // A package's card payment: the same simulated payment as the demo's.
      const paid = mockPost<T>(path, data)
      if (paid) return paid
      const body = (data ?? {}) as Record<string, unknown>
      if (path === 'book-appointment') {
        const booked = bookAppointment(config, body)
        if (booked) return ok(booked as T, 201)
      }
      if (path === 'booking-intent') {
        const hold = bookingIntent(config, body)
        if (hold) return ok(hold as T, 201)
      }
      if (path === 'booking-confirm') {
        const guestBooking = bookingConfirm(config, body)
        if (guestBooking) return ok(guestBooking as T, 201)
      }
      const cancel = path.match(/^bookings\/(\d+)\/cancel$/)
      if (cancel) {
        const i = testBookings.findIndex((b) => b.id === Number(cancel[1]))
        if (i >= 0) testBookings.splice(i, 1)
        return ok({} as T)
      }
      const detail = config.get_text('preview_no_send')
      const err: ApiError = { msg: detail, url: path, status: 403, body: { detail } }
      return Promise.reject(err)
    },
  }
}
