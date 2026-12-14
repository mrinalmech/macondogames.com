// Whether the visitor's main pointer is a finger: a phone or a tablet, whose
// keyboard opens on the screen when a field takes focus.
export function isTouchScreen() {
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}
