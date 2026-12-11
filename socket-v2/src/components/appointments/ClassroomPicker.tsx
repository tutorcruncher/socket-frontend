import { useEffect, useMemo, useRef, useState } from 'react'
import { useConfig } from '@/config/context'
import type { Classroom, Service } from '@/api/types'
import { useClassroomDistances } from '@/api/queries'
import { CheckIcon, LocationIcon, SearchIcon } from '@/components/ui/Icons'
import { Spinner } from '@/components/ui/Spinner'
import { FIELD_BASE, FIELD_BORDER, FIELD_LABEL } from '@/components/ui/fieldStyles'
import {
  CLASSROOM_CARD_LIMIT,
  byDistance,
  directionsUrl,
  distancesFrom,
  lessonTypesAt,
  roomDistance,
} from '@/lib/classrooms'
import { useVisitorLocation } from '@/lib/useVisitorLocation'
import { regionalText } from '@/lib/region'
import { cx } from '@/lib/utils'

const CARD =
  'tw:relative tw:flex tw:gap-3 tw:px-3 tw:py-2.5 tw:rounded-lg tw:border tw:text-left tw:cursor-pointer ' +
  'tw:transition-colors tw:has-[:focus-visible]:outline-2 tw:has-[:focus-visible]:outline-link'
const cardState = (on: boolean) =>
  on ? 'tw:border-link tw:bg-info' : 'tw:border-default tw:bg-white tw:hover:bg-hover'
const TEXT_BUTTON = 'tw:text-muted-dark tw:underline tw:underline-offset-2 tw:cursor-pointer tw:hover:text-primary'

/** How long typing pauses before the classrooms are sorted from what was typed. */
const SEARCH_DELAY_MS = 500
/** Shorter than this is still being typed: Enter searches it anyway. */
const MIN_SEARCH = 3

/** A place typed, without the spaces and stray punctuation around it. */
const cleanPlace = (text: string) => text.trim().replace(/^[\s,.]+|[\s,.]+$/g, '')

/** What the list is sorted from: a postcode or place typed, or where the browser says the visitor is. */
type Origin = { kind: 'typed'; text: string } | { kind: 'here' } | null

/** The line under the box: what the list is sorted from, or why it isn't. */
interface Status {
  text: string
  busy?: boolean
  error?: boolean
  action?: 'cancel' | 'clear'
}

/** The tick box each card leads with: a parent ticks every classroom they can get to. */
function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        'tw:mt-0.5 tw:w-4 tw:h-4 tw:shrink-0 tw:rounded tw:border tw:flex tw:items-center tw:justify-center',
        on ? 'tw:border-link tw:bg-link tw:text-white' : 'tw:border-muted tw:bg-white',
      )}
    >
      {on && <CheckIcon className="tw:w-2.5 tw:h-2.5" />}
    </span>
  )
}

/** A classroom card's shape while the classrooms are being sorted. */
function SkeletonCard() {
  return (
    <div className="tw:flex tw:gap-3 tw:px-3 tw:py-2.5 tw:rounded-lg tw:border tw:border-default tw:bg-white">
      <span className="tw:mt-0.5 tw:w-4 tw:h-4 tw:shrink-0 tw:rounded tw:bg-hover tw:animate-pulse" />
      <span className="tw:flex tw:flex-col tw:gap-1.5 tw:flex-1">
        <span className="tw:h-3.5 tw:w-2/5 tw:rounded tw:bg-hover tw:animate-pulse" />
        <span className="tw:h-3 tw:w-3/5 tw:rounded tw:bg-hover tw:animate-pulse" />
      </span>
    </div>
  )
}

/**
 * "Where": which of the classrooms the chosen lessons are held in, as many as the
 * parent can get to, or (none ticked) any of them.
 * Each classroom is a card with what a parent needs to pick one: its name, its
 * address with a link for directions, and, when several lesson types are on offer,
 * which of them run there. Past CLASSROOM_CARD_LIMIT the cards sit in a scrolling list.
 *
 * A parent who doesn't know the venues by name types their address or postcode, or
 * uses their location, and the nearest come first with how far each is. Typing
 * sorts once the parent pauses; meanwhile the cards wait as skeletons. TutorCruncher measures
 * from a postcode (`classroom-distances`); the browser's location never leaves the
 * page, as the widget already has each classroom's point.
 */
export function ClassroomPicker({
  rooms,
  services,
  value,
  onChange,
}: {
  /** At least two: with one there is nothing to choose. */
  rooms: Classroom[]
  /** The lesson types chosen, to say which run in each classroom. */
  services: Service[]
  /** The classrooms ticked; empty for any. */
  value: number[]
  onChange: (classrooms: number[]) => void
}) {
  const config = useConfig()
  const [draft, setDraft] = useState('')
  const [origin, setOrigin] = useState<Origin>(null)
  const here = useVisitorLocation()
  const typed = useClassroomDistances(origin?.kind === 'typed' ? origin.text : null)
  const listRef = useRef<HTMLDivElement>(null)

  // Ranking needs at least two venues on the map.
  const canRank = rooms.filter((r) => r.lat !== null && r.lng !== null).length > 1
  const scrolls = rooms.length > CLASSROOM_CARD_LIMIT

  const distances = useMemo(() => {
    if (origin?.kind === 'here' && here.point) return distancesFrom(rooms, here.point)
    if (origin?.kind === 'typed' && typed.data?.location?.found) {
      return new Map(typed.data.classrooms.map((d) => [d.id, d.distance_km]))
    }
    return null
  }, [origin, here.point, typed.data, rooms])
  const shown = byDistance(rooms, distances)

  // Re-sorted nearest first: bring the nearest into view.
  useEffect(() => {
    if (distances && listRef.current) listRef.current.scrollTop = 0
  }, [distances])

  const place = cleanPlace(draft)
  const searchedText = origin?.kind === 'typed' ? origin.text : ''
  // What the box says to sort from, once it's long enough to be worth looking up.
  const typedText = place.length >= MIN_SEARCH ? place : ''
  // Typing still to be looked up, sorted once the visitor pauses. A short place
  // looked up with Enter stays looked up.
  const typing = origin?.kind !== 'here' && place !== searchedText && typedText !== searchedText

  useEffect(() => {
    if (!typing) return
    const timer = setTimeout(
      () => setOrigin(typedText ? { kind: 'typed', text: typedText } : null),
      SEARCH_DELAY_MS,
    )
    return () => clearTimeout(timer)
  }, [typing, typedText])

  // Enter looks up whatever is typed, without waiting.
  const search = () => {
    const text = cleanPlace(draft)
    setOrigin(text ? { kind: 'typed', text } : null)
  }
  const type = (text: string) => {
    setDraft(text)
    if (origin?.kind === 'here') {
      here.clear()
      setOrigin(null)
    }
  }
  const sortFromHere = () => {
    setDraft('')
    setOrigin({ kind: 'here' })
    here.locate()
  }
  const clear = () => {
    setDraft('')
    setOrigin(null)
    here.clear()
  }

  // The cards wait as skeletons while there's a new order on its way.
  const sorting =
    (typing && !!typedText) ||
    (origin?.kind === 'typed' && typed.isFetching) ||
    (origin?.kind === 'here' && here.status === 'locating')

  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])

  let status: Status | null = null
  if (typing && typedText) {
    status = { busy: true, text: config.get_text('apt_classroom_finding', { location: typedText }) }
  } else if (origin?.kind === 'here') {
    if (here.status === 'locating') {
      status = { busy: true, text: config.get_text('apt_classroom_locating'), action: 'cancel' }
    } else if (here.status === 'located') {
      status = { text: config.get_text('apt_classroom_sorted'), action: 'clear' }
    } else if (here.status === 'failed') {
      status = { text: config.get_text('apt_classroom_locate_failed'), error: true }
    }
  } else if (origin?.kind === 'typed') {
    const location = origin.text
    if (typed.isFetching) {
      status = { busy: true, text: config.get_text('apt_classroom_finding', { location }) }
    } else if (typed.isError) {
      status = { text: config.get_text('apt_classroom_lookup_failed'), error: true }
    } else if (typed.data?.location?.found) {
      status = { text: config.get_text('apt_classroom_sorted_from', { location }), action: 'clear' }
    } else if (typed.data) {
      status = { text: regionalText(config, 'apt_classroom_not_found', { location }), error: true }
    }
  }

  return (
    <fieldset className="tw:flex tw:flex-col tw:gap-2">
      <legend className={cx(FIELD_LABEL, 'tw:mb-2')}>{config.get_text('apt_classroom_label')}</legend>

      {canRank && (
        <div className="tw:flex tw:flex-col tw:gap-1.5">
          <div className="tw:relative">
            <SearchIcon className="tw:absolute tw:left-3 tw:top-1/2 tw:-translate-y-1/2 tw:w-3.5 tw:h-3.5 tw:text-muted tw:pointer-events-none" />
            <input
              type="text"
              value={draft}
              enterKeyHint="search"
              autoComplete="postal-code"
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                // Enter here sorts the list; it mustn't submit the form.
                if (e.key === 'Enter') {
                  e.preventDefault()
                  search()
                }
              }}
              placeholder={regionalText(config, 'apt_classroom_postcode_placeholder')}
              aria-label={regionalText(config, 'apt_classroom_postcode')}
              className={cx(FIELD_BASE, FIELD_BORDER, 'tw:w-full tw:pl-9', here.supported && 'tw:pr-36')}
            />
            {here.supported && (
              <button
                type="button"
                onClick={sortFromHere}
                className="tw:absolute tw:right-1.5 tw:top-1/2 tw:-translate-y-1/2 tw:inline-flex tw:items-center tw:gap-1.5 tw:px-2 tw:py-1 tw:rounded tw:text-xs tw:font-medium tw:text-link tw:cursor-pointer tw:hover:bg-hover tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link"
              >
                <LocationIcon className="tw:w-3 tw:h-3" />
                {config.get_text('apt_classroom_use_location')}
              </button>
            )}
          </div>

          {status && (
            <p className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1 tw:text-sm" aria-live="polite">
              {status.busy && <Spinner className="tw:w-4 tw:h-4" label={status.text} />}
              <span
                className={
                  status.error
                    ? 'tw:text-xs tw:text-error'
                    : status.busy
                      ? 'tw:text-muted-dark'
                      : 'tw:font-medium tw:text-link'
                }
              >
                {status.text}
              </span>
              {status.action && (
                <button type="button" onClick={clear} className={TEXT_BUTTON}>
                  {config.get_text(
                    status.action === 'cancel' ? 'apt_classroom_locate_cancel' : 'apt_classroom_sort_clear',
                  )}
                </button>
              )}
            </p>
          )}
        </div>
      )}

      <label className={cx(CARD, cardState(value.length === 0), 'tw:items-center')}>
        <input
          type="checkbox"
          checked={value.length === 0}
          onChange={() => onChange([])}
          className="tw:sr-only"
        />
        <Tick on={value.length === 0} />
        <span className="tw:flex tw:flex-col">
          <span className="tw:text-sm tw:font-medium">{config.get_text('apt_classroom_any')}</span>
          <span className="tw:text-xs tw:text-muted-dark">
            {config.get_text('apt_classroom_any_help', { count: rooms.length })}
          </span>
        </span>
      </label>

      <div
        ref={listRef}
        className={cx(
          'tw:flex tw:flex-col tw:gap-2',
          // About four and a half cards tall: the cut-off card shows there is more.
          scrolls && 'tw:max-h-80 tw:overflow-y-auto tw:p-0.5 tw:-m-0.5',
        )}
      >
        {sorting && (
          <div aria-hidden className="tw:contents">
            {Array.from({ length: Math.min(rooms.length, CLASSROOM_CARD_LIMIT) }, (_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}
        {!sorting && shown.map(({ room, km }) => {
          const on = value.includes(room.id)
          const url = directionsUrl(room)
          // One lesson type: every classroom runs it, so saying so on each card is noise.
          const types = services.length > 1 ? lessonTypesAt(room, services) : []
          const away =
            km === null
              ? null
              : config.get_text(config.distance_units === 'miles' ? 'distance_away_miles' : 'distance_away', {
                  distance: roomDistance(km, config.distance_units),
                })
          return (
            <label key={room.id} className={cx(CARD, cardState(on))}>
              <input type="checkbox" checked={on} onChange={() => toggle(room.id)} className="tw:sr-only" />
              <Tick on={on} />
              <span className="tw:flex tw:flex-col tw:gap-0.5 tw:min-w-0 tw:flex-1">
                <span className="tw:text-sm tw:font-medium">{room.name}</span>
                {(room.address || away) && (
                  <span className="tw:flex tw:items-start tw:gap-1.5 tw:text-xs tw:text-muted-dark">
                    <LocationIcon className="tw:w-3 tw:h-3 tw:mt-0.5 tw:shrink-0" />
                    <span>
                      {room.address}
                      {room.address && away && ' · '}
                      {away && <span className="tw:font-medium tw:text-primary tw:whitespace-nowrap">{away}</span>}
                    </span>
                  </span>
                )}
                {types.length > 0 && (
                  <span className="tw:text-xs tw:text-muted-dark">
                    {config.get_text('apt_classroom_lesson_types', { names: types.join(', ') })}
                  </span>
                )}
              </span>
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tw:self-start tw:shrink-0 tw:text-xs tw:font-medium tw:text-link tw:underline-offset-2 tw:hover:underline"
                >
                  {config.get_text('apt_classroom_directions')}
                </a>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
