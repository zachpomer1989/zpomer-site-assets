/* Residential 03 · Horizon: header directory panels and the circle mark on Classic's page heads.
   Everything else (menu drawer, reveals, sliders, the client-story slider [data-tslider], saves, search) is the shared
   agent.js / base.js. */
(() => {
  const d = document;
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];

  /* Directory panels: the chevron button opens its panel (hover opens it too, on devices that hover). One at a time;
     Escape, a click outside or focus leaving the header closes it. */
  const items = $$('.hzn__item.has-panel');
  const closeAll = (except) => items.forEach((li) => {
    if (li === except) return;
    li.classList.remove('is-open');
    li.querySelector('[data-hzp]')?.setAttribute('aria-expanded', 'false');
  });
  items.forEach((li) => {
    const btn = li.querySelector('[data-hzp]');
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !li.classList.contains('is-open');
      closeAll(li);
      li.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) li.querySelector('.hzp a, .hzp input')?.focus({ preventScroll: true });
    });
  });
  d.addEventListener('click', (e) => { if (!e.target.closest('.hzn__item')) closeAll(); });
  d.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = items.find((li) => li.classList.contains('is-open'));
    if (open) { closeAll(); open.querySelector('[data-hzp]')?.focus(); }
  });
  d.querySelector('[data-hzh]')?.addEventListener('focusout', (e) => { if (!e.currentTarget.contains(e.relatedTarget)) closeAll(); });

  /* Classic's photographic page heads get the same right-aligned circle mark as the hero and the footer. */
  const tpl = d.getElementById('hz-mark');
  if (tpl) $$('.pagehead').forEach((ph) => ph.append(tpl.content.cloneNode(true)));
})();
