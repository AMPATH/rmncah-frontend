// Whether the side menu was left open on a wide screen, kept in this browser between visits.
const MENU_KEY = 'mpdsr.menuOpen';

export function savedMenuOpen(): boolean {
  try {
    return localStorage.getItem(MENU_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveMenuOpen(open: boolean): void {
  try {
    localStorage.setItem(MENU_KEY, String(open));
  } catch {
    // Storage is blocked; the menu simply opens next time.
  }
}
