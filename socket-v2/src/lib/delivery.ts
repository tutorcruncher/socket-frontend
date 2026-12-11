import type { Appointment, DeliveryMode } from '@/api/types'
import type { ResolvedConfig } from '@/config/types'

/** Online, or in one of the company's classrooms. Widgets never list a lesson at somebody's home. */
export const DELIVERY_MODES: DeliveryMode[] = ['online', 'in_person']

/** Message key for a delivery mode's label / help text. */
export const deliveryLabelKey = (m: DeliveryMode) => `delivery_${m}` as const
export const deliveryHelpKey = (m: DeliveryMode) => `delivery_${m}_help` as const

const KM_PER_MILE = 1.609344

/**
 * A tutor's distance, sent as whole kilometres, in the branch's `distance_units`.
 * TutorCruncher measures to a point rounded to about a kilometre, so a whole number is honest.
 */
export function formatDistance(config: ResolvedConfig, km: number): string {
  if (config.distance_units === 'miles') {
    return config.get_text('distance_away_miles', { distance: Math.max(1, Math.round(km / KM_PER_MILE)) })
  }
  return config.get_text('distance_away', { distance: Math.max(1, km) })
}

/** Where a lesson is: its classroom's name and address, or null online. */
export function lessonPlace(apt: Pick<Appointment, 'classroom'>): string | null {
  const room = apt.classroom
  if (!room) return null
  return room.address ? `${room.name}, ${room.address}` : room.name
}
