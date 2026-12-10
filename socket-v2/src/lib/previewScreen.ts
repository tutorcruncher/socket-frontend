import { useEffect } from 'react'
import { useConfig } from '@/config/context'

/**
 * The screens TutorCruncher's widget editor ties its steps to: the lessons calendar, a lesson request, and a tutor's
 * profile and contact form. Null is the widget as a visitor first sees it.
 */
export type PreviewScreen = 'lessons' | 'request' | 'profile' | 'contact' | null

/** The window event the widget names its screen with on the editor's preview page, which passes it to the editor. */
export const PREVIEW_SCREEN_EVENT = 'tc-preview-screen'

/**
 * On the editor's preview page, says which screen the widget shows, so the editor can show the step about it.
 * `enabled` false says nothing, for a part drawn over a screen that stays the one shown.
 */
export function usePreviewScreen(screen: PreviewScreen, enabled = true): void {
  const { preview } = useConfig()
  useEffect(() => {
    if (preview && enabled) {
      window.dispatchEvent(new CustomEvent<PreviewScreen>(PREVIEW_SCREEN_EVENT, { detail: screen }))
    }
  }, [preview, enabled, screen])
}
