import { useEffect, useMemo, useState } from 'react'
import { deliveryLabelKey } from '@/lib/delivery'
import { useLocation, useNavigate } from 'react-router-dom'
import { useConfig, useUrl } from '@/config/context'
import {
  NO_FILTERS,
  useAppointmentsMonth,
  useAppointmentsWindow,
  useServices,
  type AppointmentFilters,
} from '@/api/queries'
import { useAppointmentAuth } from '@/lib/useAppointmentAuth'
import { dayKey, monthKey, todayKey } from '@/lib/calendar'
import type { Appointment, LessonTutor } from '@/api/types'
import { CenteredSpinner } from '@/components/ui/Spinner'
import { CalendarSkeleton } from './CalendarSkeleton'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { AccountLine } from './AccountLine'
import { SearchForm, classroomsOf, type AppointmentSearch } from './SearchForm'
import { CalendarStep, isBookable } from './CalendarStep'
import { BookingPanel } from './BookingPanel'
import { FlowLayout } from '@/components/shared/FlowLayout'
import { useBookingSteps } from './steps'
import { MyBookings } from './MyBookings'
import { SubjectEnquiryFlow, type SubjectEnquiryInitial } from '@/components/enquiry/SubjectEnquiry'
import { usePreviewScreen } from '@/lib/previewScreen'
import { SearchIcon } from '@/components/ui/Icons'
import { cx } from '@/lib/utils'

const NO_LESSONS: Appointment[] = []
// Every lesson the widget offers: the calendar the editor's preview opens on `#/lessons`.
const ALL_LESSONS: AppointmentSearch = { serviceId: null, delivery: null, classrooms: [] }

/**
 * Appointments: search-first booking flow:
 *   1. SearchForm:   pick lesson type, then online or a classroom
 *   2. CalendarStep: month grid of available dates + day slot list
 *   3. BookingPanel: book a place for a signed-in client's student, or as a guest
 *
 * Anyone can browse the lessons; booking needs the client to sign in with
 * TutorCruncher (`AccountLine`), unless the widget lets visitors book without
 * signing in. Only the booking step is routed (`#/appointment/:id`); search and calendar state live in
 * the component.
 */
export function Appointments() {
  const config = useConfig()
  const url = useUrl()
  const navigate = useNavigate()
  const loc = useLocation()
  const auth = useAppointmentAuth()
  // A signed-in client can manage their bookings.
  const hasBookings = !!auth.client

  const [view, setView] = useState<'book' | 'bookings'>('book')
  // Booking step is routed: #/appointment/<id>-<slug>
  const stripped = loc.pathname.replace(url(''), '').replace(/^\//, '')
  const [search, setSearch] = useState<AppointmentSearch | null>(() =>
    config.preview && stripped === 'lessons' ? ALL_LESSONS : null,
  )
  // "Change" reopens the search form pre-filled rather than discarding the search.
  const [editingSearch, setEditingSearch] = useState(false)
  // Narrow the calendar to one tutor's lessons. Optional, and offered only once the
  // visitor is looking at the calendar: parents start from a subject, not a tutor.
  const [tutorId, setTutorId] = useState<number | null>(null)
  // What the visitor searched, carried into a lesson request (routed: `#/request`).
  const [requestInitial, setRequestInitial] = useState<SubjectEnquiryInitial>({})
  // Both null until the visitor navigates; derived defaults are used meanwhile.
  const [month, setMonth] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const bookingSteps = useBookingSteps()
  const servicesQuery = useServices()
  const services = servicesQuery.data ?? []
  // Unfiltered window backs deep links (a booked slot may be outside the search).
  const allWindow = useAppointmentsWindow(NO_FILTERS)
  const searchFilters: AppointmentFilters = search
    ? {
        serviceIds: search.serviceId === null ? null : [search.serviceId],
        delivery: search.delivery,
        classrooms: search.classrooms,
      }
    : NO_FILTERS
  // Upcoming lessons from today: finds the next available lesson and backs the
  // "nothing to book" check. The calendar itself loads a month at a time below.
  const searchWindow = useAppointmentsWindow(searchFilters)
  const windowQuery = search ? searchWindow : allWindow
  const searchedAppointments = windowQuery.data?.appointments ?? NO_LESSONS
  // TutorCruncher can't filter lessons by tutor, so the tutor choice narrows here.
  const byTutor = (list: Appointment[]) =>
    tutorId === null ? list : list.filter((a) => a.contractors.some((c) => c.id === tutorId))
  const appointments = useMemo(() => byTutor(searchedAppointments), [searchedAppointments, tutorId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Next bookable lesson from today: derived, not an effect, so the calendar and
  // its slot list render together instead of popping a frame apart.
  const nextAvailable = useMemo(
    () => appointments.find((a) => dayKey(a.start) >= todayKey() && isBookable(a)) ?? null,
    [appointments],
  )

  // Open on the month of the next lesson until the visitor pages elsewhere.
  const activeMonth = month ?? (nextAvailable ? monthKey(dayKey(nextAvailable.start)) : monthKey(todayKey()))
  const monthQuery = useAppointmentsMonth(searchFilters, search ? activeMonth : null)
  // While the next month loads, the query still holds the previous month's lessons
  // (so the calendar frame does not flash to a skeleton). They must not be shown as
  // this month's, so the day list waits instead.
  const monthLoading = monthQuery.isPlaceholderData
  const monthAppointments: Appointment[] = useMemo(
    () => (monthLoading ? NO_LESSONS : byTutor(monthQuery.data ?? NO_LESSONS)),
    [monthLoading, monthQuery.data, tutorId], // eslint-disable-line react-hooks/exhaustive-deps
  )
  // The chosen day while it's in view; otherwise the month's first bookable day, so
  // paging to a new month always shows something to book.
  const activeDay = useMemo(() => {
    if (selectedDay && monthKey(selectedDay) === activeMonth) return selectedDay
    const today = todayKey()
    const first = monthAppointments.find((a) => dayKey(a.start) >= today && isBookable(a))
    return first ? dayKey(first.start) : null
  }, [selectedDay, activeMonth, monthAppointments])

  const aptMatch = stripped.match(/^appointment\/(\d+)/)
  const bookingId = aptMatch ? parseInt(aptMatch[1], 10) : null
  const foundApt: Appointment | null = useMemo(() => {
    if (bookingId === null) return null
    return (
      searchedAppointments.find((a) => a.id === bookingId) ??
      (monthQuery.data ?? NO_LESSONS).find((a) => a.id === bookingId) ??
      allWindow.data?.appointments.find((a) => a.id === bookingId) ??
      null
    )
  }, [bookingId, searchedAppointments, monthQuery.data, allWindow.data])
  // The lesson the checkout opened on. Booking its last place refreshes the lists, which
  // then leave it out as full: the checkout keeps it, so its confirmation stays.
  const [openedApt, setOpenedApt] = useState<Appointment | null>(null)
  useEffect(() => {
    if (foundApt) setOpenedApt(foundApt)
  }, [foundApt])
  const bookingApt = foundApt ?? (openedApt?.id === bookingId ? openedApt : null)

  const showsRequest = config.show_requests && stripped === 'request'
  // On the editor's preview: the search form is the widget as a visitor first sees it; the calendar and the booking
  // that follows are its lessons.
  usePreviewScreen(
    showsRequest ? 'request' : bookingId === null && (!search || editingSearch) ? null : 'lessons',
  )

  // --- Step 3: booking ---
  if (bookingId !== null) {
    if (allWindow.isPending) {
      return (
        <div className="tcs-root tw:font-body tw:text-primary">
          <CenteredSpinner message={config.get_text('loading')} />
        </div>
      )
    }
    return (
      <div className="tcs-root tw:font-body tw:text-primary">
        {bookingApt ? (
          <BookingPanel apt={bookingApt} auth={auth} onBack={() => navigate(url(''))} />
        ) : (
          <div className="tw:max-w-lg tw:mx-auto tw:flex tw:flex-col tw:gap-3">
            <Alert variant="warning">
              {config.get_text('appointment_not_found_id', {
                apt_id: bookingId,
              })}
            </Alert>
            <Button variant="secondary" onClick={() => navigate(url(''))}>
              {config.get_text('apt_back_to_calendar')}
            </Button>
          </div>
        )}
      </div>
    )
  }

  const offerRequest = config.show_requests
    ? () => {
        setRequestInitial({ delivery: search?.delivery ?? null })
        navigate(url('request'))
      }
    : undefined

  // --- Lesson request, when nothing bookable suits ---
  if (showsRequest) {
    return (
      <div className="tcs-root tw:font-body tw:text-primary">
        <SubjectEnquiryFlow initial={requestInitial} onExit={() => navigate(url(''))} />
      </div>
    )
  }

  // Kept visible while on the bookings tab, even after the last one is cancelled.
  const nav = <BookingsNav view={view} onChange={setView} hasBookings={hasBookings || view === 'bookings'} />
  const topRow = (
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-x-4 tw:gap-y-2">
      {nav}
      <AccountLine auth={auth} className="tw:ml-auto" />
    </div>
  )

  // --- My bookings ---
  if (view === 'bookings') {
    return (
      <div className="tcs-root tw:font-body tw:text-primary tw:flex tw:flex-col tw:gap-4">
        {topRow}
        <MyBookings auth={auth} />
      </div>
    )
  }

  // --- Step 1: search ---
  if (!search || editingSearch) {
    return (
      <div className="tcs-root tw:font-body tw:text-primary tw:flex tw:flex-col tw:gap-4">
        {nav}
        <SearchForm
          services={services}
          loading={servicesQuery.isPending}
          initial={search}
          onSearch={(s) => {
            setSearch(s)
            setTutorId(null)
            setEditingSearch(false)
            setSelectedDay(null)
            setMonth(null)
          }}
          onRequest={offerRequest}
        />
        {servicesQuery.isError && (
          <Alert variant="danger" className="tw:max-w-lg tw:mx-auto">
            {config.get_text('apt_load_failed')}
          </Alert>
        )}
        {/* Under the narrow search card, centred with it. */}
        <AccountLine auth={auth} className="tw:justify-center" />
      </div>
    )
  }

  // --- Step 2: calendar ---
  const service = search.serviceId === null ? null : (services.find((s) => s.id === search.serviceId) ?? null)
  // Tutors teaching the lessons searched, one entry each, by name.
  const tutors: LessonTutor[] = [
    ...new Map(searchedAppointments.flatMap((a) => a.contractors).map((t) => [t.id, t])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name))
  const rooms = classroomsOf(services).filter((r) => search.classrooms.includes(r.id))
  // Several lesson types in the list: each row says which.
  const mixed = new Set(searchedAppointments.map((a) => a.service.id)).size > 1

  // What the calendar shows, above it, with the way back to the search: the summary
  // rail only appears once a lesson is chosen.
  const chip =
    'tcs-chip tw:inline-flex tw:items-center tw:gap-2 tw:px-3 tw:py-1 tw:bg-white tw:border tw:border-default tw:rounded-full tw:text-sm'
  const searchSummary = (
    <div className="tcs-search-summary tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:p-2 tw:pl-3 tw:bg-content tw:border tw:border-default tw:rounded-lg">
      <span className="tw:text-sm tw:text-muted-dark">{config.get_text('apt_showing')}</span>
      <span className={cx(chip, 'tw:font-medium')}>
        {service?.colour && (
          <span className="tw:w-2.5 tw:h-2.5 tw:rounded-full tw:shrink-0" style={{ background: service.colour }} />
        )}
        {service?.name ?? config.get_text('apt_service_placeholder')}
      </span>
      {search.delivery && <span className={chip}>{config.get_text(deliveryLabelKey(search.delivery))}</span>}
      {rooms.length > 0 && (
        <span className={chip}>
          {rooms.length <= 2
            ? rooms.map((r) => r.name).join(', ')
            : config.get_text('apt_classrooms_count', { count: rooms.length })}
        </span>
      )}
      {tutors.length > 1 && (
        <select
          aria-label={config.get_text('apt_tutor_label')}
          value={tutorId ?? ''}
          onChange={(e) => {
            setTutorId(e.target.value ? Number(e.target.value) : null)
            setSelectedDay(null)
          }}
          className={cx(chip, 'tcs-input tw:text-primary tw:cursor-pointer')}
        >
          <option value="">{config.get_text('apt_any_tutor')}</option>
          {tutors.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
      <Button
        variant="secondary"
        size="small"
        className="tw:ml-auto"
        icon={<SearchIcon className="tw:w-3 tw:h-3" />}
        onClick={() => setEditingSearch(true)}
      >
        {config.get_text('apt_edit_search')}
      </Button>
    </div>
  )

  return (
    <div className="tcs-root tw:font-body tw:text-primary tw:flex tw:flex-col tw:gap-4">
      {topRow}
      <FlowLayout
        steps={bookingSteps}
        stepId="time"
        intro={config.get_text('apt_step_time_intro')}
      >
        {searchSummary}
        {windowQuery.isError && <Alert variant="danger">{config.get_text('apt_load_failed')}</Alert>}

        {windowQuery.isPending || monthQuery.isPending ? (
          <CalendarSkeleton />
        ) : (
          <CalendarStep
            appointments={monthAppointments}
            loading={monthLoading}
            nextAvailable={nextAvailable}
            month={activeMonth}
            onMonthChange={setMonth}
            selectedDay={activeDay}
            onSelectDay={(d) => {
              setSelectedDay(d)
              setMonth(monthKey(d))
            }}
            onBook={(apt) => navigate(url(`appointment/${apt.id}`))}
            attendees={auth.attendees}
            describe={(apt) => ({
              subject: mixed ? apt.service.name : null,
              tutor: apt.contractors[0] ?? null,
            })}
          />
        )}

        {/* Covers an empty search, an empty month, and times that exist but do not suit. */}
        {offerRequest && (
          <p className="tw:text-sm tw:text-muted-dark tw:pt-3 tw:border-t tw:border-default">
            {config.get_text('req_cant_find')}{' '}
            <button
              type="button"
              onClick={offerRequest}
              className="tw:text-link tw:hover:underline tw:rounded tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link"
            >
              {config.get_text('req_request_link')}
            </button>
          </p>
        )}
      </FlowLayout>
    </div>
  )
}

/** Tab strip between booking a lesson and managing existing bookings. */
function BookingsNav({
  view,
  onChange,
  hasBookings,
}: {
  view: 'book' | 'bookings'
  onChange: (v: 'book' | 'bookings') => void
  hasBookings: boolean
}) {
  const config = useConfig()
  // Only surface "My bookings" once there is something to manage.
  if (!hasBookings) return null
  const tabs: Array<{ id: 'book' | 'bookings'; label: string }> = [
    { id: 'book', label: config.get_text('nav_book') },
    { id: 'bookings', label: config.get_text('nav_my_bookings') },
  ]
  return (
    <div className="tw:flex tw:gap-1 tw:border-b tw:border-default">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-selected={view === t.id}
          onClick={() => onChange(t.id)}
          className={`tw:px-3 tw:py-2 tw:text-sm tw:-mb-px tw:border-b-2 tw:transition-colors tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link ${
            view === t.id
              ? 'tw:border-primary tw:text-primary tw:font-medium'
              : 'tw:border-transparent tw:text-muted-dark tw:hover:text-primary'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
