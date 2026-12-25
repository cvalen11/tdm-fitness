import { useEffect, useRef } from "react";

// Open dialogs, topmost last: only that one reacts to the keyboard.
const openDialogs: symbol[] = [];

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]';

/**
 * Keyboard and screen reader behaviour for a dialog: moves focus in, keeps
 * Tab inside, closes on Escape, and puts focus back afterwards. Attach the
 * returned ref to the dialog element, along with role="dialog",
 * aria-modal="true" and tabIndex={-1}. The component must only be mounted
 * while the dialog is open.
 */
export function useDialog<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const token = Symbol();
    openDialogs.push(token);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });

    function onKey(e: KeyboardEvent) {
      if (openDialogs.at(-1) !== token) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
      } else if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        const outside = !ref.current.contains(active) || active === ref.current;
        if (e.shiftKey && (active === first || outside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !ref.current.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      openDialogs.splice(openDialogs.indexOf(token), 1);
      // Not back into a text field: that would reopen a phone's keyboard.
      if (previous && !previous.matches("input, textarea")) previous.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}
