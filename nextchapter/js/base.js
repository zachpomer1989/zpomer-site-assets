/* New Standard Studio site runtime: reveals, header state, chapter nav, lightbox, click-to-load embeds, inquiry form.
   ~5 KB, no dependencies. Everything works without it (content is never hidden unless JS is running). */
(() => {
  const d = document;
  const root = d.documentElement;
  root.classList.add('js');
  window.mfReady = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  /* A header video (property websites): reduced motion = the photograph only, nothing plays or downloads further. */
  if (reduce) $$('[data-hero-video]').forEach((v) => { v.removeAttribute('autoplay'); v.pause(); v.hidden = true; });
  /* A YouTube or Vimeo film as the header: the player stays invisible over the photograph until it reports playing,
     so a film that cannot play as a background (Vimeo's background mode needs a paid plan) leaves the photo showing. */
  $$('[data-hero-embed]').forEach((box) => {
    const f = box.querySelector('iframe');
    if (!f) return;
    if (reduce) { f.remove(); return; }
    const yt = box.dataset.heroEmbed === 'youtube';
    let on = false;
    const show = () => { on = true; box.classList.add('is-playing'); };
    const post = (msg) => { try { f.contentWindow.postMessage(JSON.stringify(msg), yt ? 'https://www.youtube-nocookie.com' : 'https://player.vimeo.com'); } catch (e) { /* the photo stays */ } };
    const hello = () => (yt ? post({ event: 'listening', id: 1, channel: 'widget' }) : ['play', 'timeupdate'].forEach((value) => post({ method: 'addEventListener', value })));
    addEventListener('message', (e) => {
      if (e.source !== f.contentWindow) return;
      let m = e.data;
      try { if (typeof m === 'string') m = JSON.parse(m); } catch (err) { return; }
      if (!m || typeof m !== 'object') return;
      if (yt) { if ((m.info && m.info.playerState === 1) || (m.event === 'onStateChange' && m.info === 1)) show(); return; }
      if (m.event === 'ready') hello();
      if (m.event === 'play' || m.event === 'timeupdate' || m.event === 'playProgress') show();
    });
    f.addEventListener('load', hello);
    let n = 0; // the player may have loaded before this ran: say hello a few times
    const t = setInterval(() => { if (on || ++n > 12) clearInterval(t); else hello(); }, 1000);
  });

  /* First-party, cookieless analytics (only on public pages; the server marks them with data-track). */
  const q = new URLSearchParams(location.search);
  const mark = q.get('src') || q.get('utm_source') || '';
  const consent = () => { try { return JSON.parse(localStorage.getItem('mf-consent') || 'null') || {}; } catch (e) { return {}; } };
  window.mfTrack = (t) => {
    if (!root.hasAttribute('data-track') || consent().stats === false) return; // cookieless, but a Deny is honoured
    try {
      const body = JSON.stringify({ t, s: mark, r: d.referrer ? new URL(d.referrer).origin : '', w: innerWidth, ab: root.dataset.ab || undefined });
      const to = root.dataset.beacon || '/_mf/e'; // a campaign page counts to its own campaign
      if (!(navigator.sendBeacon && navigator.sendBeacon(to, new Blob([body], { type: 'text/plain' })))) fetch(to, { method: 'POST', body, keepalive: true });
    } catch (e) { /* analytics must never break the page */ }
  };
  mfTrack('view');
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const h = a.getAttribute('href');
    if (h.startsWith('tel:')) mfTrack('phone');
    else if (h.startsWith('mailto:')) mfTrack('email');
    else if (h.includes('.ics')) mfTrack('calendar');
  });

  /* Reveals with stagger inside [data-stagger] */
  $$('[data-stagger]').forEach((g) => $$('[data-reveal]', g).forEach((el, i) => el.style.setProperty('--d', (i * 0.08).toFixed(2) + 's')));
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    $$('[data-reveal]').forEach((el) => io.observe(el));
  } else {
    $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
  }

  /* Header state */
  const onScroll = () => { d.body.classList.toggle('is-scrolled', scrollY > 60); d.body.classList.toggle('is-deep', scrollY > innerHeight * 0.85); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Chapter navigation: mark the section in view */
  const chapters = $$('[data-chapter-link]');
  if (chapters.length && 'IntersectionObserver' in window) {
    const map = new Map(chapters.map((a) => [a.getAttribute('href').slice(1), a]));
    const cio = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { chapters.forEach((a) => a.removeAttribute('aria-current')); map.get(e.target.id)?.setAttribute('aria-current', 'true'); }
    }), { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((a, id) => { const s = d.getElementById(id); if (s) cio.observe(s); });
  }
  const progress = d.querySelector('[data-progress]');
  if (progress) {
    const upd = () => { const h = d.documentElement.scrollHeight - innerHeight; progress.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
    addEventListener('scroll', upd, { passive: true });
    upd();
  }

  /* Click-to-load embeds (video, drone, 3D tour, map) */
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-embed]');
    if (!b) return;
    const f = d.createElement('iframe');
    f.src = b.dataset.embed;
    mfTrack(/matterport/.test(f.src) ? 'tour_open' : /openstreetmap|google\.com\/maps/.test(f.src) ? 'map_open' : 'media_play');
    f.title = b.dataset.title || 'Embedded media';
    f.allow = 'autoplay; fullscreen; picture-in-picture; xr-spatial-tracking';
    f.allowFullscreen = true;
    f.loading = 'eager';
    b.replaceWith(f);
    f.focus();
  });

  /* Lightbox: any [data-lb] inside a [data-gallery] */
  let lb, items = [], idx = 0, opener = null, tx = null;
  const show = (i) => {
    idx = (i + items.length) % items.length;
    const it = items[idx];
    const img = lb.querySelector('img');
    img.classList.remove('is-loaded');
    img.onload = () => img.classList.add('is-loaded');
    img.src = it.dataset.full;
    img.alt = it.dataset.alt || '';
    lb.querySelector('.lb-count').textContent = `${idx + 1} / ${items.length}`;
    lb.querySelector('.lb-cap').textContent = it.dataset.caption || '';
    const nx = items[(idx + 1) % items.length];
    if (nx) { const p = new Image(); p.src = nx.dataset.full; }
    // The thumbnail strip follows: the current photo marked and scrolled into view.
    $$('.lb-thumbs button', lb).forEach((b, n) => { const on = n === idx; b.setAttribute('aria-current', on ? 'true' : 'false'); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' }); });
  };
  // A strip of every photo under the stage (Zach, 2026-10-24: a gallery that is "really well designed"). Thumbnails
  // load lazily as the strip scrolls; one photo, no strip.
  const thumbs = () => {
    const strip = lb.querySelector('.lb-thumbs');
    lb.classList.toggle('lb--thumbs', items.length > 1);
    strip.hidden = items.length < 2;
    strip.innerHTML = items.length < 2 ? '' : items.map((x, n) => `<button type="button" aria-label="Photo ${n + 1} of ${items.length}"><img src="${(x.dataset.thumb || x.dataset.full).replace(/"/g, '&quot;')}" alt="" loading="lazy" decoding="async"></button>`).join('');
  };
  const build = () => {
    lb = d.createElement('dialog');
    lb.className = 'lb';
    lb.setAttribute('aria-label', 'Photo gallery');
    lb.innerHTML = '<div class="lb-bar"><span class="lb-count" aria-live="polite"></span><button class="lb-close" type="button" aria-label="Close gallery"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<div class="lb-stage"><img alt=""></div>'
      + '<button class="lb-prev" type="button" aria-label="Previous photo"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M15 5l-7 7 7 7"/></svg></button>'
      + '<button class="lb-next" type="button" aria-label="Next photo"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 5l7 7-7 7"/></svg></button><p class="lb-cap"></p>'
      + '<div class="lb-thumbs" role="group" aria-label="All photos" hidden></div>';
    d.body.append(lb);
    lb.querySelector('.lb-thumbs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show($$('.lb-thumbs button', lb).indexOf(b)); });
    lb.querySelector('.lb-close').onclick = () => lb.close();
    lb.querySelector('.lb-prev').onclick = () => show(idx - 1);
    lb.querySelector('.lb-next').onclick = () => show(idx + 1);
    lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(idx + 1); if (e.key === 'ArrowLeft') show(idx - 1); });
    lb.addEventListener('close', () => { d.body.style.overflow = ''; opener?.focus(); });
    const st = lb.querySelector('.lb-stage');
    st.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
    st.addEventListener('touchend', (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); tx = null; });
    st.addEventListener('click', (e) => { if (e.target === st) lb.close(); });
  };
  d.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lb]');
    if (!t) return;
    e.preventDefault();
    if (!lb) build();
    const g = (t.dataset.lbScope && d.querySelector(t.dataset.lbScope)) || t.closest('[data-gallery]') || d;
    // Photos are the <a data-lb> links (buttons like "All photos" only open the lightbox), de-duplicated by URL.
    const seen = new Set();
    items = $$('a[data-lb]', g).filter((x) => x.dataset.full && !seen.has(x.dataset.full) && seen.add(x.dataset.full));
    if (!items.length) items = [t];
    opener = t;
    thumbs();
    lb.showModal();
    d.body.style.overflow = 'hidden';
    show(Math.max(0, items.findIndex((x) => x.dataset.full === t.dataset.full)));
    window.mfTrack && mfTrack('gallery_open');
  });

  /* ---------- Scroll-linked motion (one rAF loop; transform/opacity only; nothing runs with reduced motion) ---------- */
  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const loops = [];
  let ticking = false;
  const frame = () => { ticking = false; loops.forEach((f) => f()); };
  const kick = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  if (!reduce) { addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); }

  // Parallax: [data-parallax="0.12"] drifts at that fraction of the scroll, relative to the viewport centre.
  if (!reduce) {
    const par = $$('[data-parallax]').map((el) => ({ el, k: parseFloat(el.dataset.parallax) || 0 }));
    loops.push(() => par.forEach(({ el, k }) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      el.style.transform = `translate3d(0, ${((r.top + r.height / 2 - innerHeight / 2) * k).toFixed(1)}px, 0)`;
    }));
  }

  // Scroll-scrubbed scenes: [data-scrub] gets --p from 0 to 1 as it scrolls through its own (tall, sticky) box.
  // Templates drive clip-path/scale/opacity from --p in CSS. Reduced motion: the end state (--p: 1), no scrubbing.
  const scrubs = $$('[data-scrub]');
  if (reduce) scrubs.forEach((el) => el.style.setProperty('--p', '1'));
  else loops.push(() => scrubs.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    el.style.setProperty('--p', clamp(-r.top / Math.max(1, r.height - innerHeight)).toFixed(4));
  }));

  // Words brighten as they rise into the screen: a word is lit once its own line is above the lower fifth of the
  // viewport, so every line a reader can comfortably see is fully legible (a long statement on a phone used to stay
  // mostly dimmed while it was on screen, because the old reveal ran on the paragraph's progress, not the word's).
  $$('[data-words]').forEach((p) => {
    const ws = $$('.w', p);
    if (reduce) { ws.forEach((w) => w.classList.add('is-lit')); return; }
    p.classList.add('is-scrubbed');
    let offs = [];
    let size = '';
    loops.push(() => {
      const r = p.getBoundingClientRect();
      if (`${r.width}x${r.height}` !== size) { size = `${r.width}x${r.height}`; offs = ws.map((w) => w.getBoundingClientRect().top - r.top); } // re-measure after a reflow (fonts, resize)
      const line = innerHeight * 0.8 - r.top;
      ws.forEach((w, i) => w.classList.toggle('is-lit', offs[i] < line));
    });
  });

  // Count-up numbers ("6,399", "0.1", "12+") when they come into view. An agent may ask for figures that stand still
  // instead (the section catalog's "counters" choice, Site\Sections); the markup already holds the final number.
  const counters = $$('[data-count]');
  const countUp = d.body.dataset.secCounters !== 'plain';
  if (counters.length && countUp && 'IntersectionObserver' in window && !reduce) {
    const run = (el) => {
      const raw = el.dataset.count;
      const m = raw.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
      if (!m) return;
      const target = parseFloat(m[2].replace(/,/g, ''));
      const dec = (m[2].split('.')[1] || '').length;
      const comma = m[2].includes(',');
      const t0 = performance.now();
      const step = (now) => {
        const k = clamp((now - t0) / 1400);
        const v = target * (1 - Math.pow(1 - k, 3));
        const s = dec ? v.toFixed(dec) : Math.round(v).toString();
        el.textContent = m[1] + (comma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s) + m[3];
        if (k < 1) requestAnimationFrame(step); else el.textContent = raw;
      };
      requestAnimationFrame(step);
    };
    window.mfCount = run;
    const cio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); cio.unobserve(e.target); } }), { threshold: 0.6 });
    counters.forEach((el) => cio.observe(el));
  }

  // Story: the pinned photograph follows the chapter being read.
  const chs = $$('[data-story-ch]');
  if (chs.length && 'IntersectionObserver' in window) {
    const imgs = $$('[data-story-img]');
    const num = d.querySelector('[data-story-n]');
    const sio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = e.target.dataset.storyCh;
      const has = imgs.some((im) => im.dataset.storyImg === i);
      if (has) imgs.forEach((im) => im.classList.toggle('is-active', im.dataset.storyImg === i));
      if (num) num.textContent = String(Number(i) + 1).padStart(2, '0');
    }), { rootMargin: '-40% 0px -55% 0px' });
    chs.forEach((c) => sio.observe(c));
  }

  // Horizontal gallery: pinned and driven by vertical scroll on wide pointer screens; a native swipe strip otherwise.
  $$('[data-hscroll]').forEach((wrap) => {
    const track = wrap.querySelector('[data-hscroll-track]');
    const bar = wrap.querySelector('[data-hscroll-bar]');
    if (!track) return;
    const pinned = () => !reduce && fine && innerWidth >= 900;
    let dist = 0;
    const measure = () => {
      if (!pinned()) { wrap.classList.remove('is-pinned'); wrap.style.height = ''; track.style.transform = ''; return; }
      wrap.classList.add('is-pinned');
      dist = Math.max(0, track.scrollWidth - innerWidth);
      wrap.style.height = `${dist + innerHeight}px`;
    };
    measure();
    addEventListener('resize', measure);
    $$('img', track).forEach((im) => im.complete || im.addEventListener('load', measure, { once: true }));
    loops.push(() => {
      if (!wrap.classList.contains('is-pinned')) return;
      const r = wrap.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
      track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px, 0, 0)`;
      if (bar) bar.style.transform = `scaleX(${p.toFixed(3)})`;
    });
    if (!pinned() && bar) track.addEventListener('scroll', () => { bar.style.transform = `scaleX(${(track.scrollLeft / Math.max(1, track.scrollWidth - track.clientWidth)).toFixed(3)})`; }, { passive: true });
  });

  // A quiet "View" cursor over photographs (mouse only).
  if (fine && !reduce && $$('[data-cursor]').length) {
    const cur = d.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    d.body.append(cur);
    let cx = 0, cy = 0, x = 0, y = 0, on = false;
    d.addEventListener('pointermove', (e) => {
      cx = e.clientX; cy = e.clientY;
      const t = e.target.closest('[data-cursor]');
      if (!!t !== on) { on = !!t; cur.classList.toggle('is-on', on); if (t) cur.textContent = t.dataset.cursor; }
    }, { passive: true });
    const follow = () => { x += (cx - x) * 0.22; y += (cy - y) * 0.22; cur.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; requestAnimationFrame(follow); };
    requestAnimationFrame(follow);
  }

  // Accessible tabs ([data-tabs] > role=tab + role=tabpanel); the neighborhood map highlights the active category.
  $$('[data-tabs]').forEach((box) => {
    const tabs = $$('[role="tab"]', box);
    const map = box.querySelector('[data-nbmap]');
    const select = (tab, focus) => {
      tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; box.querySelector(`[data-panel="${t.dataset.tab}"]`).hidden = !on; });
      if (map) map.dataset.active = tab.dataset.tab;
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
        if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
        if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
    if (map) {
      const hot = (ref, on) => { const dot = map.querySelector(`[data-dot="${ref}"]`); if (dot) dot.classList.toggle('is-hot', on); };
      $$('[data-dot-ref]', box).forEach((li) => {
        li.addEventListener('pointerenter', () => hot(li.dataset.dotRef, true));
        li.addEventListener('pointerleave', () => hot(li.dataset.dotRef, false));
        li.addEventListener('focusin', () => hot(li.dataset.dotRef, true));
        li.addEventListener('focusout', () => hot(li.dataset.dotRef, false));
      });
    }
  });

  /* Street map: MapLibre + OpenFreeMap vector tiles, loaded only on request. Minimal style (points of interest,
     house numbers and transit hidden), the home as a round E mark, nearby places as small category dots. */
  const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl';
  let mlReady = null;
  const loadMapLib = () => mlReady || (mlReady = new Promise((res, rej) => {
    const css = d.createElement('link'); css.rel = 'stylesheet'; css.href = MAPLIBRE + '.css'; d.head.append(css);
    const s = d.createElement('script'); s.src = MAPLIBRE + '.js'; s.onload = () => res(window.maplibregl); s.onerror = rej; d.head.append(s);
  }));
  const buildMap = async (box) => {
    if (box.dataset.ready) return;
    box.dataset.ready = '1';
    box.classList.add('is-loading');
    let ml;
    try { ml = await loadMapLib(); } catch (e) { box.classList.remove('is-loading'); box.dataset.ready = ''; return; }
    box.innerHTML = '';
    const lat = parseFloat(box.dataset.lat), lng = parseFloat(box.dataset.lng);
    const points = box.dataset.points ? JSON.parse(box.dataset.points) : [];
    const map = new ml.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/' + (box.dataset.style || 'positron'),
      center: [lng, lat], zoom: points.length ? 13.6 : 14.6, attributionControl: { compact: true }, cooperativeGestures: true, pitchWithRotate: false, dragRotate: false });
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      box.classList.remove('is-loading');
      map.getStyle().layers.forEach((l) => {
        if (/poi|housenum|aeroway|transit|rail|building-3d|mountain_peak/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
        // Dark maps sit on the page's own colour (EU gunmetal) instead of the style's near-black.
        if (box.dataset.style === 'dark' && l.type === 'background') map.setPaintProperty(l.id, 'background-color', getComputedStyle(box).getPropertyValue('--map-bg').trim() || '#262b33');
      });
    });
    const home = d.createElement('div');
    home.className = 'emark emark--pin';
    const realE = d.getElementById('mf-emark'); // the brokerage mark's real E (Renderer), never a typed letter
    home.innerHTML = (realE ? realE.innerHTML : '<span>E</span>') + '<i></i>';
    home.setAttribute('role', 'img');
    home.setAttribute('aria-label', box.dataset.label || 'The home');
    new ml.Marker({ element: home }).setLngLat([lng, lat]).addTo(map);
    points.forEach((p) => {
      const dot = d.createElement('button');
      dot.type = 'button';
      dot.className = 'mfmap__pt mfmap__pt--' + p.c;
      dot.setAttribute('aria-label', p.n);
      const pop = new ml.Popup({ offset: 10, closeButton: false }).setHTML('<strong></strong><span></span>');
      pop.on('open', () => { const el = pop.getElement(); el.querySelector('strong').textContent = p.n; el.querySelector('span').textContent = p.s || ''; });
      new ml.Marker({ element: dot }).setLngLat([p.lng, p.lat]).setPopup(pop).addTo(map);
    });
  };
  d.addEventListener('click', (e) => {
    const load = e.target.closest('[data-mfmap-load]');
    if (load) { buildMap(load.closest('[data-mfmap]')); return; }
    const tog = e.target.closest('[data-mfmap-toggle]');
    if (!tog) return;
    const box = d.querySelector(tog.dataset.mfmapToggle);
    const diagram = tog.closest('.nbhd__map')?.querySelector('[data-nbmap]');
    const cap = tog.parentElement.querySelector('[data-nb-caption]');
    const open = box.hidden;
    box.hidden = !open;
    if (diagram) diagram.hidden = open;
    tog.setAttribute('aria-expanded', String(open));
    tog.textContent = open ? 'Back to the diagram' : 'View the street map';
    if (cap) cap.hidden = open;
    if (open) buildMap(box);
  });

  // Maps load themselves as they come near the viewport (Zach, 2026-09-19: no "Show the map" click). Hidden maps
  // (behind a toggle) still wait for their toggle.
  if ('IntersectionObserver' in window) {
    const mio = new IntersectionObserver((es) => es.forEach((en) => {
      if (!en.isIntersecting) return;
      mio.unobserve(en.target);
      if (!en.target.hidden) buildMap(en.target);
    }), { rootMargin: '400px 0px' });
    $$('[data-mfmap]').forEach((b) => { if (b.querySelector('[data-mfmap-load]')) mio.observe(b); });
  }

  /* Property sites: the drawn E (templates/property/modules/_p.php). The outline stays about --edraw-px (default 1px)
     wide at any size (sized from the rendered width: a non-scaling stroke breaks the dash maths in Chrome), and
     [data-edraw] ones draw when they scroll into view. Agent sites do the same in agent.js. */
  if (d.body.classList.contains('site--property')) {
    const es = $$('svg.edraw');
    const sizeE = (svg) => {
      const vb = svg.viewBox.baseVal, w = svg.getBoundingClientRect().width;
      if (!vb || !vb.width || !w) return;
      const px = parseFloat(getComputedStyle(svg).getPropertyValue('--edraw-px')) || 1;
      svg.querySelectorAll('path').forEach((p) => p.setAttribute('stroke-width', String(px * vb.width / w)));
    };
    es.forEach(sizeE);
    if ('ResizeObserver' in window) { const ro = new ResizeObserver((en) => en.forEach((x) => sizeE(x.target))); es.forEach((s) => ro.observe(s)); }
    const lazy = es.filter((s) => s.hasAttribute('data-edraw'));
    if (reduce || !('IntersectionObserver' in window)) lazy.forEach((s) => s.classList.add('is-drawn'));
    else {
      const eio = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('is-drawn'); eio.unobserve(x.target); } }), { threshold: 0.3 });
      lazy.forEach((s) => eio.observe(s));
    }
  }
  kick();

  /* /account/ sign-in: there is no account to sign into until the agent's MLS account is connected, so the form says
     so rather than handing the visitor to another company's hosted page. */
  $$('form[data-account-preview]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = form.querySelector('[data-account-note]');
      if (note) { note.hidden = false; note.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
  });

  /* Inquiry forms: progressive enhancement over a normal POST */
  const params = new URLSearchParams(location.search);
  $$('form[data-inquiry]').forEach((form) => {
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src'].forEach((k) => { if (params.get(k) && form.elements[k]) form.elements[k].value = params.get(k); });
    if (form.elements.ref) form.elements.ref.value = d.referrer || '';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const btn = form.querySelector('[type=submit]');
      $$('[data-error]', form).forEach((f) => { f.removeAttribute('data-error'); f.querySelector('.err')?.remove(); });
      btn.disabled = true;
      status.textContent = 'Sending…';
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, credentials: 'same-origin' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          form.classList.add('is-sent');
          form.querySelector('.form-done')?.focus();
          status.textContent = '';
          return;
        }
        const errs = data.errors || { form: 'Something went wrong. Please call or email instead.' };
        Object.entries(errs).forEach(([k, msg]) => {
          const f = form.elements[k]?.closest('.field');
          if (f) { f.setAttribute('data-error', ''); f.insertAdjacentHTML('beforeend', '<span class="err"></span>'); f.querySelector('.err').textContent = msg; }
        });
        status.textContent = errs.form || 'Please check the highlighted fields.';
        form.querySelector('[data-error] input, [data-error] textarea')?.focus();
      } catch (err) {
        status.textContent = 'Connection problem. Please try again.';
      }
      btn.disabled = false;
    });
  });

  /* Site menu (agent sites): full-screen or half-screen panel; Esc, scrim and links close it; focus stays inside. */
  const menu = d.querySelector('[data-menu]');
  const menuBtn = d.querySelector('[data-menu-btn]');
  if (menu && menuBtn) {
    let lastFocus = null;
    const open = () => {
      lastFocus = d.activeElement;
      menu.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
      menuBtn.setAttribute('aria-expanded', 'true');
      d.body.classList.add('menu-open');
      setTimeout(() => menu.querySelector('.menu__pages a')?.focus(), reduce ? 0 : 250);
    };
    const close = () => {
      menu.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
      d.body.classList.remove('menu-open');
      setTimeout(() => { menu.hidden = true; }, reduce ? 0 : 600);
      (lastFocus || menuBtn).focus?.();
    };
    menuBtn.addEventListener('click', () => (menu.classList.contains('is-open') ? close() : open()));
    $$('[data-menu-close]', menu).forEach((b) => b.addEventListener('click', close));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => { if (a.getAttribute('href').includes('#')) close(); }));
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const f = $$('a,button', menu).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }

  /* Sliders: native scroll-snap strip + prev/next + progress; mouse users can drag it. */
  $$('[data-slider]').forEach((s) => {
    const track = s.querySelector('[data-slider-track]');
    const bar = s.querySelector('[data-slider-bar]');
    if (!track) return;
    const step = () => (track.firstElementChild?.getBoundingClientRect().width || track.clientWidth * 0.8) + 24;
    s.querySelector('[data-slider-prev]')?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    s.querySelector('[data-slider-next]')?.addEventListener('click', () => track.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    const upd = () => { if (bar) bar.style.transform = `scaleX(${Math.max(0.08, track.scrollLeft / Math.max(1, track.scrollWidth - track.clientWidth)).toFixed(3)})`; };
    track.addEventListener('scroll', upd, { passive: true });
    upd();
    let down = null;
    // is-drag (links off, grabbing cursor) only once the mouse has really moved: set on press, a plain click never reached the link
    track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { down = { x: e.clientX, l: track.scrollLeft, moved: false }; } });
    addEventListener('pointermove', (e) => { if (down) { const dx = e.clientX - down.x; if (Math.abs(dx) > 4 && !down.moved) { down.moved = true; track.classList.add('is-drag'); } if (down.moved) track.scrollLeft = down.l - dx; } });
    addEventListener('pointerup', () => { if (down) { track.classList.remove('is-drag'); setTimeout(() => { down = null; }, 0); } });
    track.addEventListener('click', (e) => { if (down && down.moved) e.preventDefault(); }, true);
  });

  /* Archive filters (chips with aria-pressed; cards carry data-city). */
  $$('[data-filterable]').forEach((box) => {
    const chips = $$('[data-filter]', box);
    chips.forEach((c) => c.addEventListener('click', () => {
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
      $$('[data-city]', box).forEach((card) => { card.hidden = !!c.dataset.filter && card.dataset.city !== c.dataset.filter; });
    }));
  });

  /* Stacked carousel: the front card moves to the back (buttons, or arrow keys when focused). */
  $$('[data-stack]').forEach((st) => {
    const cards = $$('[data-stack-card]', st);
    const count = st.querySelector('[data-stack-n]');
    let i = 0;
    const set = () => {
      cards.forEach((c, k) => { const pos = (k - i + cards.length) % cards.length; c.style.setProperty('--pos', pos); c.toggleAttribute('inert', pos !== 0); c.setAttribute('aria-hidden', String(pos !== 0)); });
      if (count) count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    };
    const go = (dir) => { i = (i + dir + cards.length) % cards.length; set(); };
    st.querySelector('[data-stack-next]')?.addEventListener('click', () => go(1));
    st.querySelector('[data-stack-prev]')?.addEventListener('click', () => go(-1));
    st.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
    set();
  });

  /* Featured sale switcher (Luxury 02): picking a thumbnail swaps the split-screen panel; the price counts up again. */
  $$('[data-feature]').forEach((f) => {
    const panels = $$('[data-feature-panel]', f);
    const picks = $$('[data-feature-pick]', f);
    picks.forEach((p) => p.addEventListener('click', () => {
      const id = p.dataset.featurePick;
      picks.forEach((x) => x.setAttribute('aria-pressed', String(x === p)));
      panels.forEach((pn) => { const on = pn.dataset.featurePanel === id; pn.hidden = !on; if (on) { const n = pn.querySelector('[data-count]'); if (n && window.mfCount) window.mfCount(n); } });
    }));
  });

  /* Intent buttons prefill the inquiry form (e.g. "Request a showing") */
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-intent]');
    if (!b) return;
    const f = d.querySelector('form[data-inquiry]');
    if (f && f.elements.kind) f.elements.kind.value = b.dataset.intent;
    if (f && f.elements.message && b.dataset.message && !f.elements.message.value) f.elements.message.value = b.dataset.message;
  });
})();

/* Cookie consent (every agent and property site): shown until the visitor chooses; the choice lives in localStorage
   'mf-consent' {stats, marketing, at}. Any [data-consent-open] link (footer "Cookie preferences") reopens it. */
(() => {
  const d = document;
  const box = d.querySelector('[data-consent]');
  if (!box) return;
  const KEY = 'mf-consent';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  const prefs = box.querySelector('[data-consent-prefs]');
  const btn = (a) => box.querySelector(`[data-consent-act="${a}"]`);
  const msg = box.querySelector('.mfc__m');
  const more = btn('more');
  const store = (stats, marketing) => {
    try { localStorage.setItem(KEY, JSON.stringify({ stats, marketing, at: Date.now() })); } catch (e) { /* private mode: ask again next time */ }
    box.hidden = true;
    d.dispatchEvent(new CustomEvent('mf:consent', { detail: { stats, marketing } }));
  };
  /* The bar clamps the notice to two lines; offer "More" only when that actually hides words. */
  const fit = () => {
    if (!more || !msg || box.hidden || box.classList.contains('mfc--prefs') || msg.classList.contains('is-open')) return;
    more.hidden = msg.scrollHeight <= msg.clientHeight + 1;
  };
  const open = (withPrefs) => {
    box.hidden = false;
    box.classList.toggle('mfc--prefs', !!withPrefs);
    prefs.hidden = !withPrefs;
    btn('prefs').hidden = !!withPrefs;
    btn('save').hidden = !withPrefs;
    const cur = saved || {};
    box.querySelectorAll('[data-consent-cat]').forEach((c) => { c.checked = !!cur[c.dataset.consentCat]; });
    fit();
  };
  if (more && msg) {
    more.addEventListener('click', () => {
      const on = msg.classList.toggle('is-open');
      more.setAttribute('aria-expanded', on ? 'true' : 'false');
      more.textContent = on ? 'Less' : 'More';
    });
    addEventListener('resize', fit, { passive: true });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fit);
  }
  btn('accept').addEventListener('click', () => store(true, true));
  btn('deny').addEventListener('click', () => store(false, false));
  btn('prefs').addEventListener('click', () => open(true));
  btn('save').addEventListener('click', () => {
    const v = (k) => !!box.querySelector(`[data-consent-cat="${k}"]`).checked;
    store(v('stats'), v('marketing'));
  });
  d.addEventListener('click', (e) => { const a = e.target.closest('[data-consent-open]'); if (a) { e.preventDefault(); open(true); } });
  if (!saved) open(false);
})();