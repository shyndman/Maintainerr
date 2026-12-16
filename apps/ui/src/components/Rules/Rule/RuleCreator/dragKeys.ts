/**
 * Guards keyboard events inside rule cards so interactive inputs and popups
 * do not trigger react-movable's drag-and-drop hotkeys.
 */
import type { KeyboardEvent } from 'react'

const DRAG_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'j', 'k', 'Escape'])

export const stopDragKeyPropagation =
  (inner?: (event: KeyboardEvent) => void) => (event: KeyboardEvent) => {
    inner?.(event)
    if (DRAG_KEYS.has(event.key)) {
      event.stopPropagation()
    }
  }
