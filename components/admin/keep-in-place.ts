/**
 * A moved item takes its buttons along. The page scrolls by as much, so that the pressed one stays under the finger:
 * without that the moved item can be out of sight, and a second press moves whatever stands there now.
 */
export function keepInPlace(pressed: Element) {
  const before = pressed.getBoundingClientRect().top;
  requestAnimationFrame(() => {
    if (pressed.isConnected) scrollBy({ top: pressed.getBoundingClientRect().top - before, behavior: "instant" });
  });
}
