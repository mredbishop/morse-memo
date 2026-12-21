// Runs before anything is drawn, so the page never flashes the wrong theme.
(function () {
  var theme = 'night';
  try {
    theme = JSON.parse(localStorage.getItem('morse-memo')).settings.theme;
  } catch (e) {
    // First visit or unreadable data: use the default.
  }
  if (theme === 'system') theme = matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night';
  document.documentElement.style.background = theme === 'day' ? '#FFF6E5' : '#0B1B2B';
})();
