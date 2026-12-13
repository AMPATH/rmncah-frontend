// Whether the administration side menu is open or closed to icons, remembered in this browser.
const KEY = 'admin.menuOpen';

export function savedAdminMenuOpen(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveAdminMenuOpen(open: boolean) {
  try {
    localStorage.setItem(KEY, String(open));
  } catch {
    // Storage blocked: the menu just opens next time.
  }
}
