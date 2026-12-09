/**
 * Which pages may drive the editor's preview page (preview.html) with their messages: TutorCruncher's own origins,
 * and any a build adds for an editor elsewhere (e.g. a staging server, or TutorCruncher2 run locally in development).
 */

// Origins besides TutorCruncher's own an editor may run on.
const EXTRA_ORIGINS = [
  ...(import.meta.env.VITE_PREVIEW_PARENT_ORIGINS ?? '').split(','),
  ...(import.meta.env.DEV ? ['http://localhost:8000', 'http://127.0.0.1:8000'] : []),
]
  .map((o: string) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)

/** TutorCruncher's own origins (app., secure. and any other subdomain, over https), and those configured. */
export function isEditorOrigin(origin: string, extraOrigins: string[] = EXTRA_ORIGINS): boolean {
  if (extraOrigins.includes(origin)) return true
  try {
    const { protocol, hostname, port } = new URL(origin)
    return protocol === 'https:' && !port && (hostname === 'tutorcruncher.com' || hostname.endsWith('.tutorcruncher.com'))
  } catch {
    return false
  }
}
