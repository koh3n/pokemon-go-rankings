import type { MouseEvent } from 'react'

/** Handle a plain click in the app; let the browser open new tabs and windows itself. */
export const inApp = (go: () => void) => (e: MouseEvent) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  go()
}
