import type { SsoSession } from './types'

/**
 * Who "signs in" on TutorCruncher's widget editor preview: a test client, so an
 * admin can click through booking and payment as a parent would. Nothing leaves
 * the page: the preview answers from example data (`example.ts`).
 */
export const PREVIEW_SESSION: SsoSession = {
  sso_data: 'preview',
  signature: 'preview',
  client: {
    name: 'Test Client',
    students: [
      { id: 1, name: 'Ava Test' },
      { id: 2, name: 'Leo Test' },
    ],
  },
}
