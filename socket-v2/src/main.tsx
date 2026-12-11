/**
 * Dev entry: used by `npm run dev` only (NOT part of the shipped bundle).
 * Imports the embed module (which registers window.socket) and lazily mounts ONE
 * widget per tab, each with its own TutorCruncher widget key (`.env.local`), the
 * way a company's page holds one snippet per widget.
 *
 * The surrounding page (index.html + demo/host.css) is a fictional tutoring agency
 * called "Bramble & Finch", so the widget can be demoed in a realistic host context.
 * The tab switcher is the only demo-only furniture.
 */
import './embed'
import type { UserConfig } from './config/types'

const env = import.meta.env

// TutorCruncher treats http://localhost:5173 as its widget editor's preview page
// (WIDGETS_PREVIEW_URL), which may read but never send: no captcha, no sign-in, no
// enquiry. The demo plays a company's website, so it runs on 127.0.0.1 instead,
// which TutorCruncher allows as localhost when "Allow localhost" is ticked.
if (window.location.hostname === 'localhost') {
  window.location.replace(window.location.href.replace('//localhost', '//127.0.0.1'))
}

const KEYS: Record<string, string | undefined> = {
  tutors: env.VITE_DEMO_KEY_TUTORS,
  enquiry: env.VITE_DEMO_KEY_ENQUIRY,
  'enquiry-modal': env.VITE_DEMO_KEY_ENQUIRY_MODAL,
  'subject-enquiry': env.VITE_DEMO_KEY_SUBJECT_ENQUIRY,
  appointments: env.VITE_DEMO_KEY_LESSONS,
  packages: env.VITE_DEMO_KEY_PACKAGES,
}

const TABS: Record<string, UserConfig> = {
  tutors: { pagination: 8, event_callback: (n, v) => console.log('[event]', n, v) },
  enquiry: {},
  'enquiry-modal': {},
  'subject-enquiry': {},
  appointments: { event_callback: (n, v) => console.log('[event]', n, v) },
  packages: {
    // "Book a lesson" after a purchase: a real host would link to its booking page.
    event_callback: (name) => {
      if (name === 'package_book_lesson') showTab('appointments')
    },
  },
}

const initialised = new Set<string>()
let currentTab = 'tutors'

function showTab(id: string) {
  currentTab = id
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#tabs button')) {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === id))
  }
  for (const panel of document.querySelectorAll<HTMLDivElement>('.panel')) {
    panel.hidden = panel.id !== `panel-${id}`
  }
  if (initialised.has(id)) return
  initialised.add(id)
  const panel = document.getElementById(`panel-${id}`)!
  const key = KEYS[id]
  if (!key) {
    panel.innerHTML = `<p class="hp-missing">No widget key for this tab. Set <code>VITE_DEMO_KEY_${id
      .replace('appointments', 'lessons')
      .replace(/-/g, '_')
      .toUpperCase()}</code> in <code>socket-v2/.env.local</code>.</p>`
    return
  }
  void window.socket(key, { ...TABS[id], element: panel })
}

document.querySelectorAll<HTMLButtonElement>('#tabs button').forEach((btn) => {
  btn.addEventListener('click', () => showTab(btn.dataset.tab!))
})

if (window.location.hostname !== 'localhost') showTab(currentTab)
