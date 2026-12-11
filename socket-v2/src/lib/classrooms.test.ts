import { describe, expect, it } from 'vitest'
import type { Classroom, Service } from '@/api/types'
import { byDistance, directionsUrl, distanceKm, distancesFrom, lessonTypesAt, roomDistance } from './classrooms'

const room = (id: number, name: string, address: string | null, lat: number | null = null, lng: number | null = null) =>
  ({ id, name, address, lat, lng }) satisfies Classroom

const abbey = room(3, 'Abbey Hall', '1 Abbey Road, London NW8 9AY', 51.532, -0.178)
const latimer = room(1, 'Latimer Room [Downstairs]', null)
const rex = room(4, 'Rex Road rooms', '12 Rex Road, London NW1 4RY', 51.528, -0.1416)
const rooms = [abbey, latimer, rex]

describe('directionsUrl', () => {
  it('searches by name and address when there is an address', () => {
    expect(directionsUrl(abbey)).toBe(
      'https://www.google.com/maps/search/?api=1&query=Abbey%20Hall%2C%201%20Abbey%20Road%2C%20London%20NW8%209AY',
    )
  })

  it('falls back to the point on the map', () => {
    expect(directionsUrl(room(9, 'Shed', null, 51.5, -0.1))).toBe(
      'https://www.google.com/maps/search/?api=1&query=51.5%2C-0.1',
    )
  })

  it('has no link with neither', () => {
    expect(directionsUrl(latimer)).toBeNull()
  })
})

describe('distanceKm', () => {
  it('is zero to the same point', () => {
    expect(distanceKm({ lat: 51.5, lng: -0.1 }, { lat: 51.5, lng: -0.1 })).toBe(0)
  })

  it('measures London to Paris at about 344 km', () => {
    expect(distanceKm({ lat: 51.5074, lng: -0.1278 }, { lat: 48.8566, lng: 2.3522 })).toBeCloseTo(343.6, 0)
  })
})

describe('distancesFrom', () => {
  it('measures the classrooms on the map, by id', () => {
    // King's Cross: Rex Road is about 1.3 km away, Abbey Hall about 3.8.
    const distances = distancesFrom(rooms, { lat: 51.5308, lng: -0.1238 })
    expect([...distances.keys()]).toEqual([abbey.id, rex.id])
    expect(distances.get(rex.id)).toBeCloseTo(1.3, 1)
    expect(distances.get(abbey.id)).toBeCloseTo(3.8, 1)
  })
})

describe('byDistance', () => {
  it('keeps the order given, unmeasured, with no distances', () => {
    expect(byDistance(rooms, null)).toEqual(rooms.map((room) => ({ room, km: null })))
  })

  it('puts the nearest first and the unmeasured last', () => {
    const sorted = byDistance(rooms, new Map([[abbey.id, 3.8], [rex.id, 1.3]]))
    expect(sorted).toEqual([
      { room: rex, km: 1.3 },
      { room: abbey, km: 3.8 },
      { room: latimer, km: null },
    ])
  })
})

describe('roomDistance', () => {
  it('gives tenths under ten and whole numbers beyond', () => {
    expect(roomDistance(1.34, 'km')).toBe(1.3)
    expect(roomDistance(12.6, 'km')).toBe(13)
  })

  it('converts to miles', () => {
    expect(roomDistance(1.609344, 'miles')).toBe(1)
    expect(roomDistance(32.2, 'miles')).toBe(20)
  })

  it('never says zero', () => {
    expect(roomDistance(0.01, 'km')).toBe(0.1)
  })
})

describe('lessonTypesAt', () => {
  const service = (id: number, name: string, classrooms: Classroom[]) => ({ id, name, classrooms }) as Service

  it('names the lesson types held in the classroom', () => {
    const services = [service(1, 'Maths', [abbey, rex]), service(2, 'English', [rex]), service(3, 'Art', [])]
    expect(lessonTypesAt(rex, services)).toEqual(['Maths', 'English'])
    expect(lessonTypesAt(abbey, services)).toEqual(['Maths'])
    expect(lessonTypesAt(latimer, services)).toEqual([])
  })
})
