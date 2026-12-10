import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useConfig, useUrl } from '@/config/context'
import { useContractors, useSubjectCategories } from '@/api/queries'
import { parseContractorPath, slugify } from '@/lib/utils'
import type { SubjectCategory } from '@/api/types'
import { Grid, List, ViewToggle } from './ContractorCards'
import { useDisplayMode } from '@/lib/useDisplayMode'
import { CategorySelect, LocationInput, FilterChip } from './Filters'
import { Pagination } from './Pagination'
import { ContractorModal } from './ContractorModal'
import { ContractorSkeleton } from './ContractorSkeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { usePreviewScreen } from '@/lib/previewScreen'

const parseCategoryId = (path: string): number | null => {
  const m = path.match(/category\/(\d+)/)
  return m ? parseInt(m[1], 10) : null
}
const parsePage = (path: string): number => {
  const m = path.match(/page\/(\d+)/)
  return m ? parseInt(m[1], 10) : 1
}

/** Mode root for a contractors widget: the tutor list, its filters, and a profile modal. */
export function Contractors() {
  const config = useConfig()
  const url = useUrl()
  const navigate = useNavigate()
  const loc = useLocation()

  const { data: categories = [] } = useSubjectCategories(config.show_category_filter)
  // What the visitor is typing, and what they searched: a search costs a lookup.
  const [locationDraft, setLocationDraft] = useState('')
  const [locationStr, setLocationStr] = useState<string | null>(null)
  const [displayMode, setDisplayMode] = useDisplayMode()

  // Is a contractor modal open? (`/123-jane-s`, or `/123-jane-s/contact` straight on the contact form)
  const stripped = loc.pathname.replace(url(''), '').replace(/^\//, '')
  const openTutor = parseContractorPath(stripped)
  const contractorId = openTutor?.id ?? null
  const contactOpen = !!openTutor?.contact
  usePreviewScreen(contractorId === null ? null : contactOpen ? 'contact' : 'profile')

  // Freeze the list query args while a modal is open so the list behind it
  // doesn't refetch (the contractor URL no longer encodes category/page).
  const listArgsRef = useRef({ categoryId: parseCategoryId(loc.pathname), page: parsePage(loc.pathname) })
  const lastListUrlRef = useRef(url(''))
  if (contractorId === null) {
    listArgsRef.current = { categoryId: parseCategoryId(loc.pathname), page: parsePage(loc.pathname) }
    lastListUrlRef.current = loc.pathname + loc.search
  }
  const { categoryId, page } = listArgsRef.current
  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null

  const { data: response, isFetching, isError } = useContractors({
    category: config.show_category_filter ? categoryId : null,
    page,
    location: config.show_location_search ? locationStr : null,
  })

  const categoryUrl = (category: SubjectCategory | null) =>
    category ? url(`category/${category.id}-${slugify(category.name)}`) : url('')
  const pageUrl = (category: SubjectCategory | null, p: number) => {
    let u = categoryUrl(category)
    if (p > 1) u += `${u.endsWith('/') ? '' : '/'}page/${p}`
    return u
  }

  const searchLocation = (value: string | null) => {
    const text = value?.trim() || null
    setLocationDraft(text ?? '')
    setLocationStr(text)
    // A new search starts from the first page.
    if (page > 1) navigate(categoryUrl(selectedCategory))
  }

  const count = response?.count
  const searched = response?.location ?? null

  let errorMessage: string | null = null
  if (count === 0) {
    if (searched && !searched.found) {
      errorMessage = config.get_text('no_tutors_found_no_loc', { location: searched.text })
    } else if (searched) {
      errorMessage = config.get_text('no_tutors_found_far', { location: searched.text })
    } else {
      errorMessage = config.get_text('no_tutors_found')
    }
  }

  const Display = displayMode === 'list' ? List : Grid
  const hasMore = !!response && response.count > response.results.length + (page - 1) * config.pagination

  return (
    <div className="tcs-root tw:font-body tw:text-primary">
      {(config.show_category_filter || config.show_location_search) && (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mb-2">
          {config.show_category_filter && (
            <CategorySelect
              categories={categories}
              value={selectedCategory}
              onChange={(c) => navigate(categoryUrl(c))}
            />
          )}
          {config.show_location_search && (
            <LocationInput value={locationDraft} onChange={setLocationDraft} onSubmit={searchLocation} />
          )}
        </div>
      )}

      <div className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:mb-3">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:min-w-0">
          {typeof count === 'number' && count > 0 && (
            <span className="tw:text-sm tw:text-muted-dark tw:whitespace-nowrap">
              {config.get_text(`tutor_count_${count === 1 ? 'single' : 'plural'}`, { count })}
            </span>
          )}
          {selectedCategory && (
            <FilterChip label={selectedCategory.name} onRemove={() => navigate(categoryUrl(null))} />
          )}
          {searched?.found && <FilterChip label={searched.text} onRemove={() => searchLocation(null)} />}
        </div>
        <ViewToggle value={displayMode} onChange={setDisplayMode} />
      </div>

      {isError && <Alert variant="danger">Something went wrong loading tutors. Please try again.</Alert>}

      {!response && isFetching ? (
        <ContractorSkeleton mode={displayMode} count={config.pagination > 8 ? 8 : config.pagination} />
      ) : errorMessage ? (
        <EmptyState title={config.get_text('no_tutors_found')} description={errorMessage} />
      ) : (
        <div className={isFetching ? 'tw:opacity-60 tw:transition-opacity' : undefined}>
          <Display contractors={response?.results ?? []} />
        </div>
      )}

      <Pagination page={page} hasMore={hasMore} onChange={(p) => navigate(pageUrl(selectedCategory, p))} />

      {contractorId !== null && (
        <ContractorModal
          key={`${contractorId}${contactOpen ? '-contact' : ''}`}
          id={contractorId}
          contact={contactOpen}
          onClose={() => navigate(lastListUrlRef.current)}
        />
      )}
    </div>
  )
}
