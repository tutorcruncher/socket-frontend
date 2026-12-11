import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useApi, useConfig } from '@/config/context'
import { useEventCallback } from '@/lib/useEventCallback'
import { mockPackages } from './mock'
import { addMonths, dayKey, monthKey } from '@/lib/calendar'
import type { AppointmentAuth } from '@/lib/useAppointmentAuth'
import type {
  Appointment,
  AppointmentListResponse,
  BookingListResponse,
  ClassroomDistancesResponse,
  ClientBooking,
  Contractor,
  ContractorListResponse,
  DeliveryMode,
  EnquiryFormInfo,
  QualLevel,
  ServiceListResponse,
  Subject,
  SubjectCategory,
} from './types'

/** GET subject-categories: the categories the listed tutors teach, for the filter. */
export function useSubjectCategories(enabled = true) {
  const api = useApi()
  return useQuery({
    queryKey: ['subject-categories'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<SubjectCategory[]>('subject-categories', undefined, { signal })
      return data
    },
  })
}

/** GET subjects: what a lesson request offers (a subject enquiry, or a services widget's requests). */
export function useSubjects(enabled = true) {
  const api = useApi()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['subjects'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<Subject[]>('subjects', undefined, { signal })
      emit('get_subjects', data)
      return data
    },
  })
}

/** GET qual-levels: the levels a widget offers. */
export function useQualLevels(enabled = true) {
  const api = useApi()
  return useQuery({
    queryKey: ['qual-levels'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<QualLevel[]>('qual-levels', undefined, { signal })
      return data
    },
  })
}

export interface ContractorQueryArgs {
  /** A subject category the visitor chose, among the widget's. */
  category: number | null
  page: number
  /** A place the visitor searched: tutors within 100 km, nearest first. */
  location: string | null
}

/** GET contractors: the widget's tutors, sorted as its editor set. */
export function useContractors(args: ContractorQueryArgs) {
  const api = useApi()
  const config = useConfig()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['contractors', args, config.pagination],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<ContractorListResponse>(
        'contractors',
        {
          subject_category: args.category,
          location: args.location,
          page: args.page,
          page_size: config.pagination,
        },
        { signal },
      )
      emit('updated_contractors', data)
      return data
    },
    placeholderData: (prev) => prev,
  })
}

/** GET contractors/<id>: a tutor's profile (null on 404). */
export function useContractor(id: number) {
  const api = useApi()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['contractor', id],
    queryFn: async ({ signal }) => {
      const { status, data } = await api.get<Contractor>(`contractors/${id}`, undefined, {
        expectedStatuses: [200, 404],
        signal,
      })
      if (status === 404) return null
      emit('get_contractor_details', data)
      return data
    },
  })
}

/** GET services: the Jobs whose lessons can be booked, with where they're held. */
export function useServices() {
  const api = useApi()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['services'],
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<ServiceListResponse>('services', undefined, { signal })
      emit('get_services', data)
      return data.results
    },
  })
}

/**
 * GET classroom-distances: each classroom's distance from where the visitor typed.
 * Each search costs TutorCruncher a lookup, so it runs only once they search, and
 * an answer is kept for the visit.
 */
export function useClassroomDistances(location: string | null) {
  const api = useApi()
  return useQuery({
    queryKey: ['classroom-distances', location],
    enabled: !!location,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<ClassroomDistancesResponse>('classroom-distances', { location }, { signal })
      return data
    },
  })
}

// TutorCruncher caps a page of lessons at 50. A calendar needs a wide window, so
// fetch the first page for the count, then the rest in parallel up to a cap.
const PAGE_SIZE = 50
const MAX_PAGES = 6 // 300 upcoming lessons is plenty to find the next one

export interface AppointmentFilters {
  /** Services to include; null for all of the widget's. */
  serviceIds: number[] | null
  delivery: DeliveryMode | null
  /** Classrooms' ids, for lessons held in any of them; empty for any classroom. */
  classrooms: number[]
}

export const NO_FILTERS: AppointmentFilters = { serviceIds: null, delivery: null, classrooms: [] }

const filterArgs = (f: AppointmentFilters) => {
  const rooms = f.delivery === 'online' ? [] : f.classrooms
  return {
    services: f.serviceIds?.length ? f.serviceIds.join(',') : undefined,
    // Several classrooms: in person only, as TutorCruncher filters by one classroom at most.
    delivery: rooms.length > 1 ? 'in_person' : f.delivery,
    classroom: rooms.length === 1 ? rooms[0] : undefined,
  }
}

/**
 * The lessons in the classrooms chosen. TutorCruncher filters by one classroom, so
 * with several the lessons are narrowed here (by then they are all in person).
 */
const inClassrooms = (appointments: Appointment[], f: AppointmentFilters): Appointment[] =>
  f.delivery === 'online' || f.classrooms.length < 2
    ? appointments
    : appointments.filter((a) => a.classroom !== null && f.classrooms.includes(a.classroom.id))

const filterKey = (f: AppointmentFilters) => [
  f.serviceIds?.join(',') ?? null,
  f.delivery,
  [...f.classrooms].sort((a, b) => a - b).join(','),
]

export interface AppointmentsWindow {
  appointments: Appointment[]
  /** Total upcoming on the server; more than `appointments` when the cap was hit. */
  total: number
  truncated: boolean
}

async function fetchPages(
  api: ReturnType<typeof useApi>,
  args: Record<string, unknown>,
  maxPages: number,
  signal: AbortSignal,
): Promise<{ appointments: Appointment[]; total: number }> {
  const page = (n: number) =>
    api.get<AppointmentListResponse>('appointments', { ...args, page: n, page_size: PAGE_SIZE }, { signal })
  const first = await page(1)
  const total = first.data.count
  const pages = Math.min(Math.ceil(total / PAGE_SIZE), maxPages)
  const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => page(i + 2)))
  return { appointments: [first, ...rest].flatMap((r) => r.data.results), total }
}

/**
 * Upcoming lessons from today, soonest first: finds the next available lesson and
 * backs a deep link to one. TutorCruncher leaves out full lessons and any at
 * somebody's home.
 */
export function useAppointmentsWindow(filters: AppointmentFilters) {
  const api = useApi()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['appointments-window', ...filterKey(filters)],
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<AppointmentsWindow> => {
      const fetched = await fetchPages(api, filterArgs(filters), MAX_PAGES, signal)
      const appointments = inClassrooms(fetched.appointments, filters)
      // Narrowed here, the server's count is of more lessons than were asked for.
      const total = appointments === fetched.appointments ? fetched.total : appointments.length
      emit('updated_appointments', { count: total, results: appointments })
      return { appointments, total, truncated: fetched.total > fetched.appointments.length }
    },
  })
}

// A month of a busy Job can run to hundreds of lessons; this is a safety cap.
const MONTH_MAX_PAGES = 20

/**
 * One calendar month ("YYYY-MM") of lessons, fetched as the visitor pages through
 * the calendar. TutorCruncher reads `start_after`/`start_before` as days in the
 * branch's timezone, so the range is widened a day each side and the lessons kept
 * by the day they fall on for the visitor.
 */
export function useAppointmentsMonth(filters: AppointmentFilters, month: string | null) {
  const api = useApi()
  return useQuery({
    queryKey: ['appointments-month', month, ...filterKey(filters)],
    enabled: month !== null,
    staleTime: 60_000,
    // Keep the previous month on screen while the next loads, rather than a skeleton.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }): Promise<Appointment[]> => {
      const dayBefore = (d: Date) => new Date(d.getTime() - 86_400_000).toISOString().substring(0, 10)
      const dayAfter = (d: Date) => new Date(d.getTime() + 86_400_000).toISOString().substring(0, 10)
      const from = new Date(`${month}-01T00:00:00Z`)
      const to = new Date(`${addMonths(month!, 1)}-01T00:00:00Z`)
      const args = { ...filterArgs(filters), start_after: dayBefore(from), start_before: dayAfter(to) }
      const { appointments } = await fetchPages(api, args, MONTH_MAX_PAGES, signal)
      return inClassrooms(appointments, filters).filter((a) => monthKey(dayKey(a.start)) === month)
    },
  })
}

/** GET bookings: the signed-in client's places on lessons still to come. */
export function useBookings(auth: AppointmentAuth) {
  const api = useApi()
  const signedIn = !!auth.client
  return useQuery({
    queryKey: ['bookings', auth.headers['X-Widget-SSO'] ?? null],
    enabled: signedIn,
    queryFn: async ({ signal }): Promise<ClientBooking[]> => {
      try {
        const { data } = await api.get<BookingListResponse>('bookings', { page_size: 100 }, {
          headers: auth.headers,
          signal,
        })
        return data.results
      } catch (e) {
        auth.handleError(e)
        throw e
      }
    },
  })
}

/** GET enquiry: the widget's form, as its editor set it. */
export function useEnquiryForm(enabled = true) {
  const api = useApi()
  const emit = useEventCallback()
  return useQuery({
    queryKey: ['enquiry-form'],
    enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await api.get<EnquiryFormInfo>('enquiry')
      emit('get_enquiry_data', data)
      return data
    },
  })
}

/** The credit packages the company sells. TutorCruncher doesn't serve these yet: mocked. */
export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    staleTime: 5 * 60_000,
    queryFn: () => mockPackages(),
  })
}
