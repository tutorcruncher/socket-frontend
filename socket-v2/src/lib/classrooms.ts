import type { Classroom, Service } from '@/api/types'

/**
 * Up to this many classrooms are shown in full. Past it the cards sit in a
 * scrolling list, so a company with many venues keeps the form a sensible height.
 */
export const CLASSROOM_CARD_LIMIT = 4

/**
 * A Google Maps link to the classroom, for directions: by name and address when it
 * has one (what a parent recognises), else by its point on the map, else none.
 */
export function directionsUrl(room: Classroom): string | null {
  let query: string
  if (room.address) query = `${room.name}, ${room.address}`
  else if (room.lat !== null && room.lng !== null) query = `${room.lat},${room.lng}`
  else return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

/** A point on the map, such as where the visitor is. */
export interface Point {
  lat: number
  lng: number
}

const EARTH_RADIUS_KM = 6371.0088
const KM_PER_MILE = 1.609344
const rad = (deg: number) => (deg * Math.PI) / 180

/** Straight-line distance between two points, in kilometres (the haversine formula). */
export function distanceKm(a: Point, b: Point): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Each classroom's distance from a point, in kilometres, by id: those on the map. */
export function distancesFrom(rooms: Classroom[], from: Point): Map<number, number> {
  const distances = new Map<number, number>()
  for (const room of rooms) {
    if (room.lat !== null && room.lng !== null) distances.set(room.id, distanceKm(from, { lat: room.lat, lng: room.lng }))
  }
  return distances
}

export interface RoomDistance {
  room: Classroom
  /** Null when unmeasured, or for a classroom not yet found on the map. */
  km: number | null
}

/**
 * The classrooms nearest first, by `distances` (kilometres, by id). One with no
 * distance can't be placed, so it goes last, in the order given. With no
 * distances, the order given, unmeasured.
 */
export function byDistance(rooms: Classroom[], distances: Map<number, number> | null): RoomDistance[] {
  const measured = rooms.map((room) => ({ room, km: distances?.get(room.id) ?? null }))
  if (!distances) return measured
  // Array.prototype.sort is stable, so ties and the unplaced keep their order.
  return measured.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))
}

/**
 * A classroom's distance in the branch's units, to a tenth under ten (a short walk
 * reads as "0.4 miles", not "1 mile") and whole beyond. A classroom is a public
 * place, so unlike a tutor's home its distance needn't be blurred.
 */
export function roomDistance(km: number, units: 'miles' | 'km'): number {
  const d = units === 'miles' ? km / KM_PER_MILE : km
  if (d >= 10) return Math.round(d)
  return Math.max(0.1, Math.round(d * 10) / 10)
}

/** The names of the lesson types, of those given, held in the classroom. */
export function lessonTypesAt(room: Classroom, services: Service[]): string[] {
  return services.filter((s) => s.classrooms.some((r) => r.id === room.id)).map((s) => s.name)
}
