import { useConfig } from '@/config/context'
import type { DeliveryMode } from '@/api/types'
import { deliveryHelpKey, deliveryLabelKey } from '@/lib/delivery'
import { LocationIcon, VideoIcon } from '@/components/ui/Icons'
import { cx } from '@/lib/utils'

export const MODE_ICONS = { online: VideoIcon, in_person: LocationIcon }

/** The "No preference" card's pair of icons: online or in person, either will do. */
function EitherIcon() {
  return (
    <span className="tw:flex tw:items-center tw:gap-1">
      <VideoIcon className="tw:w-4 tw:h-4" />
      <LocationIcon className="tw:w-4 tw:h-4" />
    </span>
  )
}

/**
 * Online / in person choice as a row of toggle cards, ending with "No preference"
 * (`null`), which is chosen until the visitor picks a mode. `unavailable` modes
 * are shown but cannot be picked.
 */
export function DeliveryToggle({
  modes,
  value,
  onChange,
  unavailable = [],
}: {
  modes: DeliveryMode[]
  value: DeliveryMode | null
  onChange: (mode: DeliveryMode | null) => void
  unavailable?: DeliveryMode[]
}) {
  const config = useConfig()
  return (
    <>
      {/* The modes, then No preference. */}
      <div className={cx('tw:grid tw:gap-2', modes.length === 1 ? 'tw:grid-cols-2' : 'tw:grid-cols-3')}>
        {[...modes, null].map((mode) => {
          const active = value === mode
          const off = mode !== null && unavailable.includes(mode)
          return (
            <button
              key={mode ?? 'any'}
              type="button"
              aria-pressed={active}
              disabled={off}
              onClick={() => onChange(mode)}
              className={cx(
                'tw:flex tw:flex-col tw:items-center tw:gap-1.5 tw:px-2 tw:py-3 tw:rounded-lg tw:border tw:text-center tw:transition-colors tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-link',
                off
                  ? 'tw:border-default tw:bg-content tw:text-muted-dark tw:cursor-not-allowed'
                  : active
                    ? 'tw:border-link tw:bg-info tw:text-link tw:cursor-pointer'
                    : 'tw:border-default tw:bg-white tw:hover:bg-hover tw:cursor-pointer',
              )}
            >
              {mode === null ? (
                <EitherIcon />
              ) : (
                (() => {
                  const Icon = MODE_ICONS[mode]
                  return <Icon className="tw:w-4 tw:h-4" />
                })()
              )}
              <span className="tw:text-xs tw:font-medium tw:leading-tight">
                {config.get_text(mode === null ? 'delivery_any' : deliveryLabelKey(mode))}
              </span>
              {off && (
                <span className="tw:text-xs tw:leading-tight">
                  {config.get_text('apt_mode_unavailable')}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <p className="tw:text-xs tw:text-muted-dark">
        {config.get_text(value === null ? 'delivery_any_help' : deliveryHelpKey(value))}
      </p>
    </>
  )
}
