(() => {
  if (/^\/admin(?:\/|$)/.test(location.pathname)) return;
  let saved;
  try {
    saved = localStorage.getItem("portfolio-theme");
  } catch {
    // Use the system preference if browser storage is unavailable.
  }
  document.documentElement.dataset.portfolioTheme =
    saved === "light" || saved === "dark"
      ? saved
      : matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
})();
