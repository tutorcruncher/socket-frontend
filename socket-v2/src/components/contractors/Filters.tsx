import { useMemo } from 'react'
import { useConfig } from '@/config/context'
import type { SubjectCategory } from '@/api/types'
import { SearchIcon, CrossIcon } from '@/components/ui/Icons'
import { Combobox, type ComboboxItem } from '@/components/ui/Combobox'

/** The subject categories the widget's tutors teach: TutorCruncher filters by category, never by subject. */
export function CategorySelect({
  categories,
  value,
  onChange,
}: {
  categories: SubjectCategory[]
  value: SubjectCategory | null
  onChange: (c: SubjectCategory | null) => void
}) {
  const config = useConfig()
  const items = useMemo<ComboboxItem[]>(
    () => categories.map((c) => ({ id: c.id, label: c.name })),
    [categories],
  )
  // One category is no choice at all.
  if (categories.length < 2 && !value) return null
  const selected = value ? { id: value.id, label: value.name } : null
  return (
    <div className="tw:flex-1 tw:min-w-[180px] tw:max-w-[260px]">
      <Combobox
        items={items}
        value={selected}
        onChange={(item) => onChange(item ? (categories.find((c) => c.id === item.id) ?? null) : null)}
        placeholder={config.get_text('subject_filter_placeholder')}
      />
    </div>
  )
}

/**
 * A removable active-filter pill. Shows what is narrowing the results and gives a
 * one-click way out: otherwise a parent who filters to nothing has to work out
 * which control to reset.
 */
export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const config = useConfig()
  return (
    <span className="tw:inline-flex tw:items-center tw:gap-1 tw:pl-2 tw:pr-1 tw:py-0.5 tw:text-xs tw:bg-info tw:text-info tw:rounded-full tw:max-w-full">
      <span className="tw:truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={config.get_text('filter_remove', { label })}
        className="tw:flex tw:items-center tw:justify-center tw:w-4 tw:h-4 tw:rounded-full tw:shrink-0 tw:hover:bg-white/60 tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link"
      >
        <CrossIcon className="tw:w-2 tw:h-2" />
      </button>
    </span>
  )
}

/** A place to search near: tutors within 100 km, nearest first. Searched on Enter, as each search is a lookup. */
export function LocationInput({
  value,
  onChange,
  onSubmit,
}: {
  value: string
  onChange: (v: string) => void
  onSubmit: (v: string | null) => void
}) {
  const config = useConfig()
  return (
    <div className="tw:flex-1 tw:min-w-[180px] tw:max-w-[260px] tw:relative">
      <SearchIcon className="tw:w-4 tw:h-4 tw:text-muted tw:absolute tw:left-3 tw:top-1/2 tw:-translate-y-1/2 tw:pointer-events-none" />
      <input
        type="text"
        value={value}
        enterKeyHint="search"
        aria-label={config.get_text('location_input_placeholder')}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSubmit(value)}
        placeholder={config.get_text('location_input_placeholder')}
        className="tw:w-full tw:pl-9 tw:pr-9 tw:py-2 tw:text-sm tw:bg-white tw:border tw:border-default tw:rounded-lg tw:shadow-sm tw:placeholder:text-muted-dark tw:focus:outline-2 tw:focus:outline-link"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear location"
          onClick={() => onSubmit(null)}
          className="tw:absolute tw:right-1.5 tw:top-1/2 tw:-translate-y-1/2 tw:flex tw:items-center tw:justify-center tw:w-6 tw:h-6 tw:rounded tw:text-muted-dark tw:hover:bg-hover tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link"
        >
          <CrossIcon className="tw:w-3 tw:h-3" />
        </button>
      )}
    </div>
  )
}
