/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** TutorCruncher's widget API, e.g. http://localhost:8000/widgets. Defaults to production. */
  readonly VITE_WIDGETS_API_ROOT?: string
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_RELEASE?: string
  /** preview.html: editor origins to trust beside TutorCruncher's own, comma-separated. */
  readonly VITE_PREVIEW_PARENT_ORIGINS?: string
  // Dev-only (demo harness), never read by the shipped bundle: one widget key per demo tab.
  readonly VITE_DEMO_KEY_TUTORS?: string
  readonly VITE_DEMO_KEY_LESSONS?: string
  readonly VITE_DEMO_KEY_ENQUIRY?: string
  readonly VITE_DEMO_KEY_ENQUIRY_MODAL?: string
  readonly VITE_DEMO_KEY_SUBJECT_ENQUIRY?: string
  readonly VITE_DEMO_KEY_PACKAGES?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
