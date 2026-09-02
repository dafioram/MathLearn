// Loads every script listed in window.MATH_SITE_MODULE_FILES (see
// js/modules/manifest.js), then hands control to the page. Plain <script>
// tags — not ES modules — so the site also works opened straight from disk,
// with no local server required.
(function () {
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }

  async function loadModules(onReady) {
    for (const src of window.MATH_SITE_MODULE_FILES || []) {
      await loadScript(src);
    }
    onReady();
  }

  window.MathSiteLoader = { loadModules };
})();
