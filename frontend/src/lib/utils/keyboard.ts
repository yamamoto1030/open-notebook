import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

/**
 * True when a key event belongs to an IME (Japanese, Chinese, Korean) that is
 * composing text. The Enter that confirms a conversion and the Escape that
 * cancels one arrive as ordinary key events, so handlers that submit on Enter or
 * cancel on Escape must ignore them. Safari can report isComposing as false on
 * the confirming Enter, so keyCode 229 is checked as well.
 */
export function isImeComposing(e: ReactKeyboardEvent | KeyboardEvent): boolean {
  const native = 'nativeEvent' in e ? e.nativeEvent : e
  return native.isComposing || e.keyCode === 229
}
