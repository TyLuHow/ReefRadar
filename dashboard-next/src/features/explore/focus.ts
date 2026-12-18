import { useCallback, useLayoutEffect, useRef, type FocusEvent } from 'react';

/** True when nothing on the page has focus: where a browser leaves it after the focused control was removed. */
export function focusIsLost(): boolean {
  return document.activeElement === null || document.activeElement === document.body;
}

/**
 * Whether a mark that takes focus shows its label chip. A touch never does. Focus that the layer gives back after the
 * focused mark was removed (`restoring`) shows it only for the keyboard: after a pointer press the visitor did not point
 * at the mark that receives focus, so a chip over it would label a site they never chose.
 */
export function showsChipOnFocus(lastInput: string, restoring: boolean): boolean {
  if (lastInput === 'touch') return false;
  return !restoring || lastInput === 'keyboard';
}

/** Focus a heading (or any element that is not a control) without scrolling to it. */
export function focusElement(element: HTMLElement | null): void {
  if (element === null) return;
  if (element.tabIndex < 0) element.tabIndex = -1;
  element.focus({ preventScroll: true });
}

/**
 * Keeps a keyboard user's place when a control inside a container removes itself (WR-07, WR-08). Spread the two
 * handlers on the container. After a commit that removed the focused control, `restore` runs and picks the next
 * place. React sends no blur for an element it removes, so "focus was inside" outlives the removal, while a real
 * blur clears it: a selection made elsewhere, with nothing focused in here, never moves focus.
 */
export function useFocusKeeper(restore: () => void) {
  const inside = useRef(false);
  // Runs after every commit on purpose: any commit of the owner can be the one that removed the control.
  useLayoutEffect(() => {
    if (!inside.current || !focusIsLost()) return;
    inside.current = false;
    restore();
  });
  const onFocus = useCallback(() => {
    inside.current = true;
  }, []);
  const onBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) inside.current = false;
  }, []);
  return { onFocus, onBlur };
}
