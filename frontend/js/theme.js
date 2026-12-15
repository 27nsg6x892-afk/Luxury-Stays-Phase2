const themeStorageKey = 'luxury-stays.theme';

function readSavedTheme(fallback) {
  try {
    if (localStorage.getItem(themeStorageKey) === 'dark') return 'dark';
    return 'light';
  } catch {
    return fallback;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Theme switching still works for this visit.
  }
}

// This small script runs before paint so the saved theme is visible immediately.
document.documentElement.dataset.theme = readSavedTheme(document.documentElement.dataset.theme);
