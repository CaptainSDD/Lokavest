/**
 * A step form that cannot move on yet answers with a quick side-to-side "no" on the button that was pressed (the main one by default) and goes to the field
 * that needs attention, instead of the browser's own validation bubble. The shake is skipped for reduced motion.
 */
export function shake(button: Element | null) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  button?.animate?.([0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 420, easing: 'ease-out' });
}

export function refuse(form: HTMLFormElement, field: HTMLElement | null, pressed?: HTMLElement | null) {
  shake(pressed ?? form.querySelector('.fh-primary') ?? document.querySelector(`.fh-primary[form="${form.id}"]`));
  field?.focus({ preventScroll: true });
  field?.scrollIntoView?.({ block: 'center' });
}
