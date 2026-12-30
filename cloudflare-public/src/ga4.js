// First-party GA4 loader (public pages only; never loaded in /editor/* or /workbench/*).
(() => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.location.hostname !== 'gemini-veo-watermark-remover.pages.dev') return;
  const MEASUREMENT_ID = 'G-V10G7EVWPL';
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = window.gtag || gtag;
  window.gtag('js', new Date());
  window.gtag('config', MEASUREMENT_ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.appendChild(s);
})();
