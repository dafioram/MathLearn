// Registers the service worker on HTTP(S) origins so the installed PWA works
// offline. Direct file:// opens skip registration cleanly without errors.
(function () {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return;

  function register() {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Offline caching is a progressive enhancement; never block practice.
    });
  }

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
})();
