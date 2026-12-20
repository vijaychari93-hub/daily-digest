/**
 * Conditional progressive-enhancement polyfills following Modern Web Guidance:
 * - Loads `input-switch-polyfill` ONLY when native `<input type="checkbox" switch>` is unsupported.
 * - Provides pointer-position light-dismiss fallback for `<dialog closedby="any">` when unsupported.
 */

let polyfillsInitialized = false;

export function initModernWebPolyfills(): void {
  if (polyfillsInitialized || typeof window === 'undefined') return;
  polyfillsInitialized = true;

  if (typeof HTMLInputElement !== 'undefined' && !('switch' in HTMLInputElement.prototype)) {
    void import('input-switch-polyfill');
  }
}

export function attachDialogLightDismissFallback(dialog: HTMLDialogElement): () => void {
  if (typeof HTMLDialogElement === 'undefined' || 'closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }

  const isOutside = (e: PointerEvent): boolean => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  let pressedOutside = false;
  const onPointerDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e) && dialog.open) {
      dialog.close('dismiss');
    }
    pressedOutside = false;
  };

  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('pointerup', onPointerUp);

  return () => {
    dialog.removeEventListener('pointerdown', onPointerDown);
    dialog.removeEventListener('pointerup', onPointerUp);
  };
}
