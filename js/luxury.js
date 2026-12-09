/* Luxury 01 · Editorial: design-only behaviour.
 *   menu origin      the full-screen menu opens as a circle from the menu button (sets --mx/--my on .mn)
 *   menu photos      hovering / focusing a page name swaps the full-bleed photograph ([data-mn] → [data-mn-ph])
 *   [data-lroute]    the luminous route map: the line draws with scroll (never un-draws), stops light in order,
 *                    counts count up; hover/focus shows a photo card; [data-hover-stop] links light their stop
 *   svg.lxe--draw    the drawn E keeps a ~1px hairline at any size (sets --esw)
 *   [data-hx-video]  hero video: fades in once playing; reduced motion = the poster image only (video stopped, removed)
 */
(() => {
  const d = document;
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero video ---------- */
  $$('[data-hx-video]').forEach((vid) => {
    if (reduce) { vid.pause(); vid.removeAttribute('autoplay'); vid.remove(); return; }
    vid.addEventListener('playing', () => vid.classList.add('is-on'), { once: true });
    if (!vid.paused && vid.currentTime > 0) vid.classList.add('is-on');
    const p = vid.play?.();
    if (p && p.catch) p.catch(() => {});
  });

  /* ---------- The drawn E: a hairline at any size (its stroke scales with the SVG so the dash draws one line) ---------- */
  const eds = $$('svg.lxe--draw');
  const hair = () => eds.forEach((s) => {
    const vb = s.viewBox.baseVal;
    const h = s.getBoundingClientRect().height;
    if (vb && vb.height && h) s.style.setProperty('--esw', String((vb.height / h) * 1.1));
  });
  if (eds.length) { hair(); addEventListener('resize', hair); }

  /* ---------- Menu ---------- */
  const menu = d.querySelector('.mn');
  const btn = d.querySelector('[data-menu-btn]');
  if (menu && btn) {
    btn.addEventListener('click', () => {
      const r = btn.getBoundingClientRect();
      menu.style.setProperty('--mx', `${Math.round(r.left + 17)}px`);
      menu.style.setProperty('--my', `${Math.round(r.top + r.height / 2)}px`);
    }, true);
    const phs = $$('[data-mn-ph]', menu);
    const pick = (i) => phs.forEach((p) => p.classList.toggle('is-on', p.dataset.mnPh === i));
    $$('[data-mn]', menu).forEach((a) => {
      a.addEventListener('mouseenter', () => pick(a.dataset.mn));
      a.addEventListener('focus', () => pick(a.dataset.mn));
    });
  }


})();
