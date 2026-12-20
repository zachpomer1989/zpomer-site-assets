/* Residential 02 · Classic: design-only behaviour. */
(() => {
  // Hero search: drop empty fields so the search page URL stays clean.
  const f = document.querySelector('[data-hs]');
  if (f) {
    f.addEventListener('submit', () => [...f.elements].forEach((el) => { if (el.name && !el.value && el.type !== 'hidden') el.disabled = true; }));
    addEventListener('pageshow', () => [...f.elements].forEach((el) => { el.disabled = false; }));
  }
  // Hero video: reduced motion = the poster photograph only, no playback.
  const vid = document.querySelector('[data-hero-video]');
  if (vid && matchMedia('(prefers-reduced-motion: reduce)').matches) { vid.removeAttribute('autoplay'); vid.pause(); vid.hidden = true; }
})();
(() => {
  // Property page: the price head shows the live payment estimate from the calculator below.
  const est = document.querySelector('[data-est]');
  const box = document.querySelector('.pay[data-mortgage]');
  if (!est || !box) return;
  const tot = box.querySelector('[data-out="total"]');
  const sync = () => { if (tot.textContent) est.textContent = tot.textContent + '/mo'; };
  box.addEventListener('input', () => setTimeout(sync, 0));
  sync();
})();
(() => {
  // Terrain maps: the canvas sits inside aria-hidden (the hidden list carries the links), so keep MapLibre's canvas and
  // controls out of the tab order (axe aria-hidden-focus). Workaround until agent.js does this itself.
  const fix = (box) => box.querySelectorAll('canvas, a, button, summary, [tabindex]').forEach((el) => el.setAttribute('tabindex', '-1'));
  document.querySelectorAll('[data-terrainmap-canvas]').forEach((box) => new MutationObserver(() => fix(box)).observe(box, { childList: true, subtree: true }));
})();
(() => {
  // Header fit (2026-10-23b): when the bar does not fit beside the brand (which never shrinks and keeps 32px clear),
  // the blog and Contact step out first, then Featured, then links from the end; with fewer than three left the bar
  // shows none and the menu button carries the site. Re-measured on resize and when the header changes size.
  const nav = document.querySelector('.site-head .site-nav');
  if (!nav || !('ResizeObserver' in window)) return;
  const head = nav.closest('.site-head');
  const items = [...nav.querySelectorAll(':scope > ul > li')];
  const fit = () => {
    head.classList.remove('site-head--nonav');
    items.forEach((li) => li.classList.remove('is-out'));
    if (getComputedStyle(nav).display === 'none') return;
    // The last shown link against the bar's edge (scrollWidth would count the dropdowns hanging off the links).
    const over = () => { const s = shown(); return s.length > 0 && s[s.length - 1].getBoundingClientRect().right > nav.getBoundingClientRect().right + 1; };
    const shown = () => items.filter((li) => !li.classList.contains('is-out') && getComputedStyle(li).display !== 'none');
    for (const li of [...items.filter((x) => x.matches('.site-nav__x')), ...items.filter((x) => x.matches('.site-nav__fl'))]) {
      if (!over()) break;
      li.classList.add('is-out');
    }
    let s = shown();
    while (s.length && over()) { s[s.length - 1].classList.add('is-out'); s = shown(); }
    if (s.length < 3) head.classList.add('site-head--nonav');
  };
  let raf = 0;
  const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
  const ro = new ResizeObserver(later);
  [head, head.querySelector('.brand'), head.querySelector('.head__right')].forEach((el) => el && ro.observe(el));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  fit();
})();
