import { useMemo, useState } from 'react'
import { useConfig } from '@/config/context'
import { Alert } from '@/components/ui/Alert'
import type { Classroom, DeliveryMode, Service } from '@/api/types'
import { Combobox, type ComboboxItem } from '@/components/ui/Combobox'
import { Button } from '@/components/ui/Button'
import { cx } from '@/lib/utils'
import { DELIVERY_MODES, deliveryHelpKey, deliveryLabelKey } from '@/lib/delivery'
import { DeliveryToggle, MODE_ICONS } from '@/components/shared/DeliveryToggle'
import { FIELD_BASE, FIELD_BORDER, FIELD_LABEL } from '@/components/ui/fieldStyles'

export interface AppointmentSearch {
  /** A Job; null for every lesson the widget offers. */
  serviceId: number | null
  delivery: DeliveryMode | null
  /** A classroom, when the visitor wants lessons in that one. */
  classroom: number | null
}

/** Sentinel for the explicit "all lesson types" choice. */
const ALL = '__all__'

/** The classrooms the given Jobs' lessons are in, each once, by name. */
export function classroomsOf(services: Service[]): Classroom[] {
  const rooms = new Map<number, Classroom>()
  for (const s of services) for (const room of s.classrooms) rooms.set(room.id, room)
  return [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Step 1: "what are you looking for?" A parent picks the lesson type, and whether
 * they want it online or in one of the company's classrooms. TutorCruncher lists
 * Jobs only while they have a lesson to book, with where those lessons are held.
 */
export function SearchForm({
  services,
  loading,
  initial,
  onSearch,
  onRequest,
}: {
  services: Service[]
  loading: boolean
  initial: AppointmentSearch | null
  onSearch: (search: AppointmentSearch) => void
  /** Offered when there is nothing to book: ask for a lesson instead. */
  onRequest?: () => void
}) {
  const config = useConfig()
  const uid = config.random_id
  const [choice, setChoice] = useState<string | null>(
    initial ? (initial.serviceId === null ? ALL : String(initial.serviceId)) : null,
  )
  const [delivery, setDelivery] = useState<DeliveryMode | null>(initial?.delivery ?? null)
  const [classroom, setClassroom] = useState<number | null>(initial?.classroom ?? null)

  const serviceId = choice && choice !== ALL ? Number(choice) : null
  const chosen = serviceId === null ? services : services.filter((s) => s.id === serviceId)
  const noLessons = !loading && services.length === 0

  const items = useMemo<ComboboxItem[]>(
    () => [
      { id: ALL, label: config.get_text('apt_service_placeholder') },
      ...services.map((s) => ({ id: String(s.id), label: s.name })),
    ],
    [services, config],
  )
  const selected = items.find((i) => i.id === choice) ?? null

  // What the chosen lessons offer: online, and the classrooms they're held in.
  const rooms = classroomsOf(chosen)
  const available = DELIVERY_MODES.filter((m) => (m === 'online' ? chosen.some((s) => s.online) : rooms.length > 0))
  // With a single option there is no choice to make: select it for the parent.
  const onlyMode = available.length === 1 ? available[0] : null
  const effectiveDelivery = onlyMode ?? (delivery && available.includes(delivery) ? delivery : null)
  const effectiveClassroom =
    effectiveDelivery === 'in_person' && rooms.some((r) => r.id === classroom) ? classroom : null

  return (
    <div className="tcs-card tw:max-w-lg tw:mx-auto tw:bg-white tw:border tw:border-default tw:rounded-lg tw:shadow-sm tw:p-6">
      <h2 className="tw:text-xl tw:font-medium tw:font-heading tw:mb-1">
        {config.name || config.get_text('apt_search_title')}
      </h2>
      <p className="tw:text-sm tw:text-muted-dark tw:mb-5">{config.get_text('apt_search_intro')}</p>

      <form
        className="tw:flex tw:flex-col tw:gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (noLessons) return
          onSearch({ serviceId, delivery: effectiveDelivery, classroom: effectiveClassroom })
        }}
      >
        {noLessons ? (
          <Alert variant="warning">
            {config.get_text('apt_no_lessons_any')}
            {onRequest && (
              <>
                {' '}
                <button type="button" onClick={onRequest} className="tw:underline tw:font-medium tw:cursor-pointer">
                  {config.get_text('req_request_instead')}
                </button>
              </>
            )}
          </Alert>
        ) : (
          <>
            <div className="tw:flex tw:flex-col tw:gap-1">
              <label className="tw:text-sm tw:font-medium">{config.get_text('apt_service_label')}</label>
              <Combobox
                items={items}
                value={selected}
                onChange={(item) => setChoice(item ? String(item.id) : null)}
                placeholder={config.get_text('apt_lesson_type_choose')}
              />
            </div>

            {onlyMode ? (
              // Single option: state it rather than offering a choice of one.
              <div className="tw:flex tw:items-center tw:gap-2 tw:px-3 tw:py-2.5 tw:bg-info tw:border tw:border-info tw:rounded-lg">
                {(() => {
                  const Icon = MODE_ICONS[onlyMode]
                  return <Icon className="tw:w-4 tw:h-4 tw:text-info tw:shrink-0" />
                })()}
                <span className="tw:text-sm tw:text-info">
                  <span className="tw:font-medium">{config.get_text(deliveryLabelKey(onlyMode))}</span>
                  {' · '}
                  {onlyMode === 'in_person' && rooms.length === 1
                    ? rooms[0].name
                    : config.get_text(deliveryHelpKey(onlyMode))}
                </span>
              </div>
            ) : (
              available.length > 1 && (
                <fieldset className="tw:flex tw:flex-col tw:gap-2">
                  <legend className="tw:text-sm tw:font-medium tw:mb-2">{config.get_text('delivery_label')}</legend>
                  <DeliveryToggle modes={DELIVERY_MODES} value={effectiveDelivery} onChange={setDelivery} />
                </fieldset>
              )
            )}

            {effectiveDelivery === 'in_person' && rooms.length > 1 && (
              <div className="tw:flex tw:flex-col tw:gap-1">
                <label htmlFor={`tcs-${uid}-apt-room`} className={FIELD_LABEL}>
                  {config.get_text('apt_classroom_label')}
                </label>
                <select
                  id={`tcs-${uid}-apt-room`}
                  value={effectiveClassroom ?? ''}
                  onChange={(e) => setClassroom(e.target.value ? Number(e.target.value) : null)}
                  className={cx(FIELD_BASE, FIELD_BORDER, 'tw:w-full')}
                >
                  <option value="">{config.get_text('apt_classroom_any')}</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.address ? `${room.name}, ${room.address}` : room.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        <Button type="submit" className="tw:w-full" disabled={noLessons || loading}>
          {config.get_text('apt_search_button')}
        </Button>
      </form>
    </div>
  )
}
