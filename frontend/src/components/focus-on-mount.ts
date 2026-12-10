// A ref callback runs when the element is attached to the DOM: moving the focus there
// needs no useEffect. It lives at module level so React gets the same function on every
// render and only calls it on mount, not on each re-render.
export function focusOnMount(element: HTMLElement | null) {
  element?.focus();
}
