import { parseTs } from './formatting'

/** Escape per RFC 5545: backslash, semicolon, comma and newline are special. */
const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

/** An API timestamp -> "20260803T090000Z" */
const stamp = (ts: string) => parseTs(ts).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

/** What a calendar entry needs about a lesson. */
export interface IcsLesson {
  id: number
  start: string
  finish: string
  title: string
  /** Where it is held, or null online. */
  place: string | null
}

/**
 * Build an iCalendar file for a booked lesson so parents can add it to their
 * calendar: one of the cheapest ways to cut no-shows.
 */
export function buildIcs(lesson: IcsLesson, organiser?: string): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TutorCruncher//Widgets//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:tcw-${lesson.id}@tutorcruncher.com`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(lesson.start)}`,
    `DTEND:${stamp(lesson.finish)}`,
    `SUMMARY:${esc(lesson.title)}`,
    `LOCATION:${esc(lesson.place ?? 'Online')}`,
    organiser ? `ORGANIZER;CN=${esc(organiser)}:MAILTO:noreply@tutorcruncher.com` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n')
}

/** Trigger a download of the .ics for a lesson. */
export function downloadIcs(lesson: IcsLesson, organiser?: string): void {
  const blob = new Blob([buildIcs(lesson, organiser)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `lesson-${lesson.id}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke on the next tick so the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
