// Lets a page finish saving before the bottom nav leaves it. The guard
// resolves to false to stay on the page.
type Guard = () => Promise<boolean>;

let guard: Guard | null = null;

export function setLeaveGuard(g: Guard | null) {
  guard = g;
}

export function getLeaveGuard(): Guard | null {
  return guard;
}
