/* New Standard Studio agent websites: shared site behaviours. Designs own ALL markup and styling; this file only wires data-hooks.
 *
 *   [data-search]            property search app. Needs <script type="application/json" id="mf-listings"> (rows), a results
 *                            container [data-results], a <template data-card> using {{keys}} (see CARD KEYS), and optionally
 *                            filters (form [data-filters] with name=q|city|type|min|max|beds|baths|sort), [data-count],
 *                            view buttons [data-view=grid|list|map], [data-map] (map pane), [data-more] (load more),
 *                            [data-empty] (no results), [data-saved-only] (toggle). State lives in the URL (?city=…&view=map).
 *   [data-save="<id>"]       save-home heart (aria-pressed). Saved ids in localStorage; [data-saved-count] shows the total.
 *   [data-mfsearchmap]       stand-alone listings map (home page), same JSON.
 *   [data-mortgage]          calculator: inputs name=price|down|rate|years|tax|insurance|hoa ; outputs [data-out=total|pi|tax|ins|hoa|loan|downamt]
 *                            and sets --pi/--tax/--ins/--hoa (0..1 shares) on the element for charts.
 *   [data-faq]               a list of <details> (mf_faq): answers open and close by height, one at a time (.is-open).
 *   [data-roll]              a word in a headline that rolls to the next (market: the question); the first word repeated last.
 *   [data-tl]                a timeline (specialty and guide pages, _specialty.php sp_timeline): --tl 0..1 on the list as the
 *                            reader moves through it, .is-on on each [data-tl-step] reached; in its section the matching
 *                            [data-tl-img] gets .is-active, [data-tl-link] aria-current, [data-tl-n] the step number.
 *   [data-routemap]          route map: an SVG with path[data-route] drawn with scroll (--draw 0..1 on the element), stops
 *                            [data-stop] get .is-lit as the line reaches them (their [data-rmcount] numbers count up; not [data-count], which base.js animates).
 *   [data-hover-stop]        on a route map, hovering/focusing a link with data-hover-stop="<slug>" highlights that stop.
 *   [data-atlas]             atlas map (mf_atlas): one plain-SVG plan of the service area, drawn server-side from the
 *                            community coordinates. The roster beside it is the accessible layer; this only lights a
 *                            pin and its row together, opens the quick-facts card, filters by region and sweeps once.
 *   [data-terrainmap]        organic area map (mf_terrainmap): faint hillshade relief, main roads in grey, water, the agent's
 *                            communities as labelled links joined by a fine line. Colours from CSS vars on the element:
 *                            --tm-paper --tm-road --tm-water --tm-line --tm-ink. JSON areas in data-areas. Loads when near.
 *
 * CARD KEYS: id url addr city zip price price_short beds baths sqft facts type img img2 img3 n save_label photos photo_src
 *   [data-photos]            a listing card's photo element: in-card photo carousel (see "Listing card photos"; mf_card_photos()).
 *   #mf-places               place index for the search box (Listing::placeIndex): place matching + suggestions.
 */
(() => {
  const d = document;
  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, unit = '') => '$' + Number(n || 0).toLocaleString('en-US') + unit;
  const short = (n, unit = '') => (n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(n / 1e3) + 'K') + unit;
  const bath = (b) => String(Math.round(b * 10) / 10);

  /* ---------- Saved homes ---------- */
  const KEY = 'mf-saved-' + location.host;
  const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } })());
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify([...saved])); } catch (e) { /* private mode */ } };
  const paintSaves = (root = d) => {
    $$('[data-save]', root).forEach((b) => { const on = saved.has(b.dataset.save); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-saved', on); });
    $$('[data-saved-count]').forEach((el) => { el.textContent = saved.size; el.hidden = saved.size === 0 && el.hasAttribute('data-hide-zero'); });
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]');
    if (!b) return;
    e.preventDefault();
    const id = b.dataset.save;
    saved.has(id) ? saved.delete(id) : saved.add(id);
    persist();
    paintSaves();
    d.dispatchEvent(new CustomEvent('mf:saved', { detail: { id, on: saved.has(id), count: saved.size } }));
    const nudge = $('[data-save-nudge]');
    if (nudge && saved.has(id) && saved.size === 1) { nudge.hidden = false; setTimeout(() => nudge.classList.add('is-in'), 20); }
  });
  paintSaves();

  /* ---------- MapLibre loader (OpenFreeMap vector tiles, no key) ---------- */
  let mlPromise = null;
  const loadMapLibre = () => mlPromise || (mlPromise = new Promise((ok, fail) => {
    if (window.maplibregl) return ok(window.maplibregl);
    const css = d.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css';
    d.head.append(css);
    const s = d.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    s.onload = () => ok(window.maplibregl);
    s.onerror = fail;
    d.head.append(s);
  }));
  const styleUrl = (el) => 'https://tiles.openfreemap.org/styles/' + (el.dataset.mapStyle === 'dark' ? 'dark' : 'positron');
  // For design scripts that build their own maps (e.g. a service-area map): window.mfMaps.load() → maplibregl.
  window.mfMaps = { load: loadMapLibre, style: (dark) => 'https://tiles.openfreemap.org/styles/' + (dark ? 'dark' : 'positron'), money, short };
  const quietStyle = (map) => {
    map.getStyle().layers.forEach((l) => { if (/poi|housenumber/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none'); });
  };
  const pinsMap = async (el, rows, onPick) => {
    const ml = await loadMapLibre();
    const pts = rows.filter((r) => r.lat && r.lng);
    const map = new ml.Map({ container: el, style: styleUrl(el), attributionControl: { compact: true }, cooperativeGestures: !!el.dataset.cooperative });
    map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
    const markers = [];
    const draw = (list) => {
      markers.splice(0).forEach((m) => m.remove());
      const b = new ml.LngLatBounds();
      list.filter((r) => r.lat && r.lng).forEach((r) => {
        const pin = d.createElement('button');
        pin.type = 'button';
        pin.className = 'mf-pin';
        pin.textContent = short(r.price, r.unit === '/mo' ? '/mo' : '');
        pin.setAttribute('aria-label', `${r.addr}, ${money(r.price, r.unit)}`);
        pin.addEventListener('click', () => onPick && onPick(r, pin));
        markers.push(new ml.Marker({ element: pin }).setLngLat([r.lng, r.lat]).addTo(map));
        b.extend([r.lng, r.lat]);
      });
      if (!b.isEmpty()) map.fitBounds(b, { padding: 60, maxZoom: 14, duration: reduce ? 0 : 600 });
    };
    map.on('load', () => { quietStyle(map); draw(pts); });
    return { map, draw };
  };

  /* ---------- Listing card photos (any [data-photos]: a card's photo element) ----------
     data-photos = JSON list of the photos the row carries, data-photo-n = how many the MLS has, data-photo-src = where
     the rest come from (/_mf/photos/<id>, fetched once, on first use or after a short hover). Arrows and a count sit
     over the photo but outside the card's link, so paging never opens the listing; a swipe pages on touch screens and
     the click it ends with is swallowed. Only the shown photo and the next one are loaded. */
  const ARROW = (dir) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
  const ro = 'ResizeObserver' in window ? new ResizeObserver((es) => es.forEach((e) => e.target._mfPlace && e.target._mfPlace())) : null;
  const enhanceCard = (media) => {
    if (media.dataset.mfcar) return;
    let photos = [];
    try { photos = JSON.parse(media.dataset.photos || '[]').filter(Boolean); } catch (e) { photos = []; }
    let total = Math.max(photos.length, Number(media.dataset.photoN || 0));
    const src = media.dataset.photoSrc || '';
    const img = $('img', media);
    if (!img || total < 2 || (photos.length < 2 && !src)) return;
    if (!photos.length) photos = [img.currentSrc || img.src];
    if (!src) total = photos.length;
    media.dataset.mfcar = '1';
    const link = media.closest('a');
    const host = (link && link.parentElement) || media.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    media.classList.add('mfcar-on');
    host.classList.add('has-mfcar');
    const name = esc(((img.getAttribute('alt') || '').split(',')[0] || 'this home').trim());
    const ui = d.createElement('div');
    ui.className = 'mfcar';
    ui.innerHTML = `<button type="button" class="mfcar__b mfcar__prev" aria-label="Previous photo of ${name}">${ARROW(-1)}</button>`
      + `<button type="button" class="mfcar__b mfcar__next" aria-label="Next photo of ${name}">${ARROW(1)}</button>`
      + '<span class="mfcar__n" aria-hidden="true"><b>1</b><span> / </span><span class="mfcar__t"></span></span><span class="vh" aria-live="polite"></span>';
    host.append(ui);
    const count = $('.mfcar__n b', ui);
    const tot = $('.mfcar__t', ui);
    const live = $('.vh', ui);
    tot.textContent = total;
    media._mfPlace = () => {
      const h = host.getBoundingClientRect(), m = media.getBoundingClientRect();
      ui.style.cssText = `top:${m.top - h.top}px;left:${m.left - h.left}px;width:${m.width}px;height:${m.height}px`;
    };
    media._mfPlace();
    if (ro) ro.observe(media);
    let i = 0, loading = null, busy = false;
    const more = () => loading || (loading = src && photos.length < total
      ? fetch(src, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
        if (j && Array.isArray(j.photos) && j.photos.length > photos.length) photos = j.photos.filter(Boolean);
        total = photos.length;
        tot.textContent = total;
        if (total < 2) ui.hidden = true;
      })
      : Promise.resolve());
    const preload = (k) => { const u = photos[(k + photos.length) % photos.length]; if (u) { const p = new Image(); p.decoding = 'async'; p.src = u; } };
    const swap = () => {
      const url = photos[i];
      img.removeAttribute('srcset');
      img.removeAttribute('sizes');
      $$('source', media).forEach((s) => s.remove());
      if (!reduce) img.style.opacity = '0.4';
      const pre = new Image();
      pre.onload = () => { img.src = url; img.style.opacity = ''; };
      pre.onerror = () => {
        photos.splice(i, 1);
        total = Math.max(photos.length, 1);
        tot.textContent = total;
        i %= total;
        img.style.opacity = '';
        if (photos.length > 1) swap(); else ui.hidden = true;
      };
      pre.src = url;
      count.textContent = i + 1;
      live.textContent = `Photo ${i + 1} of ${total}`;
      preload(i + 1);
    };
    const go = async (dir) => {
      if (busy) return;
      busy = true;
      if (photos.length < total && ((dir > 0 && i + 1 >= photos.length) || (dir < 0 && i === 0))) await more();
      busy = false;
      if (photos.length < 2) return;
      i = (i + dir + photos.length) % photos.length;
      swap();
    };
    $('.mfcar__prev', ui).addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(-1); });
    $('.mfcar__next', ui).addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(1); });
    ui.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } });
    let hover = 0;
    host.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = setTimeout(() => { more(); preload(1); }, 180); });
    host.addEventListener('pointerleave', () => clearTimeout(hover));
    ui.addEventListener('focusin', () => { more(); preload(1); });
    let sx = null, sy = 0, swiped = 0;
    media.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; more(); }, { passive: true });
    media.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped = Date.now(); go(dx < 0 ? 1 : -1); }
    }, { passive: true });
    if (link) link.addEventListener('click', (e) => { if (Date.now() - swiped < 450) { e.preventDefault(); e.stopPropagation(); } }, true);
  };
  const initCards = (root = d) => $$('[data-photos]', root).forEach(enhanceCard);
  window.mfCards = initCards;
  initCards();

  /* ---------- Place search (mirrors MF\Integrations\IdxBroker\Listing::fold / member / place / search) ---------- */
  const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const STREET = { avenue: 'ave', street: 'st', boulevard: 'blvd', drive: 'dr', road: 'rd', place: 'pl', lane: 'ln', court: 'ct', terrace: 'ter', circle: 'cir', parkway: 'pkwy', highway: 'hwy', canyon: 'cyn', mount: 'mt' };
  const STOP = new Set(['ca', 'california', 'home', 'homes', 'house', 'houses', 'for', 'sale', 'in', 'near', 'the', 'usa', 'us']);
  const KIND = { area: 'Area', city: 'City', neighborhood: 'Neighborhood', zip: 'ZIP code', county: 'County' };
  const KORDER = { area: 0, city: 1, neighborhood: 2, zip: 3, county: 4 };
  const placeIndex = () => {
    let p = [];
    try { p = JSON.parse(($('#mf-places') || {}).textContent || '[]'); } catch (e) { p = []; }
    return p.map((x) => ({ l: x.l, k: x.k || 'city', n: x.n || 0, c: x.c || [], z: x.z || [], cz: x.cz || [], co: x.co || '', s: x.s || [], a: x.a || [], f: fold(x.l) }));
  };
  const member = (p, r) => {
    const cf = fold(r.city), zip = r.zip || '';
    return p.c.includes(cf) || (zip !== '' && p.z.includes(zip)) || (zip === '' && p.cz.includes(cf))
      || (p.co !== '' && fold(String(r.co || '').replace(/\s+county$/i, '')) === p.co) || (p.s.length > 0 && p.s.includes(fold(r.sub || '')));
  };
  const placeFor = (places, q) => {
    const qf = fold(q);
    const bare = qf.split(' ').filter((t) => !STOP.has(t)).join(' ');
    for (const k of [qf, bare]) {
      if (!k) continue;
      const hit = places.find((p) => p.f === k || p.a.includes(k));
      if (hit) return hit;
    }
    return null;
  };
  const haystack = (r, places) => {
    const addr = fold(r.addr);
    let sh = ` ${addr} `, lo = sh;
    Object.entries(STREET).forEach(([w, s]) => { sh = sh.split(` ${w} `).join(` ${s} `); lo = lo.split(` ${s} `).join(` ${w} `); });
    const parts = [addr, sh.trim(), lo.trim(), fold(r.city), r.zip || '', fold(r.id), fold(r.sub || ''), fold(r.co || '')];
    places.forEach((p) => { if (member(p, r)) parts.push(p.f, ...p.a); });
    return ' ' + parts.filter(Boolean).join(' ') + ' ';
  };

  /* ---------- Search app ---------- */
  $$('[data-search]').forEach((app) => {
    const src = $('#mf-listings');
    if (!src) return;
    const rows = JSON.parse(src.textContent || '[]');
    const places = placeIndex();
    const tpl = $('template[data-card]', app);
    const out = $('[data-results]', app);
    const form = $('[data-filters]', app);
    const countEl = $$('[data-count]', app);
    const more = $('[data-more]', app);
    const empty = $('[data-empty]', app);
    const mapEl = $('[data-map]', app);
    const PAGE = Number(app.dataset.page || 12);
    let shown = PAGE;
    let mapApi = null;
    const url = new URL(location.href);
    const state = Object.fromEntries(['q', 'city', 'type', 'min', 'max', 'beds', 'baths', 'sort', 'view', 'saved'].map((k) => [k, url.searchParams.get(k) || '']));
    // A search page may open on one property type (data-default-type: the commercial design opens on investment
    // property) when the address carries no search of its own; any filter the visitor sets replaces it.
    if (app.dataset.defaultType && !['q', 'city', 'type', 'min', 'max', 'beds', 'baths', 'saved'].some((k) => url.searchParams.has(k))) state.type = app.dataset.defaultType;
    if (form) Object.entries(state).forEach(([k, v]) => { if (form.elements[k] && v) form.elements[k].value = v; });
    let hay = null;
    const hayOf = (r) => { if (!hay) hay = new Map(rows.map((x) => [x, haystack(x, places)])); return hay.get(r); };
    const inPlace = (p) => { if (!p.m) p.m = new Set(rows.filter((r) => member(p, r))); return p.m; };
    // The search box: a place → every home in it; otherwise each word must start a word of the listing's haystack.
    const byQuery = (q) => {
      const qf = fold(q);
      if (!qf) return null;
      const p = placeFor(places, q);
      if (p) return inPlace(p);
      const words = qf.split(' ');
      const toks = words.filter((t) => !STOP.has(t));
      const use = toks.length ? toks : words;
      return new Set(rows.filter((r) => { const h = hayOf(r); return use.every((t) => h.includes(' ' + t + (t.length <= 2 ? ' ' : ''))); }));
    };
    // The Location filter: a place label (Listing::locationOptions), or a plain city name from an older link.
    const byCity = (c) => { if (!c) return null; const p = placeFor(places, c); return p ? inPlace(p) : new Set(rows.filter((r) => r.city === c)); };
    const filter = () => {
      const qs = byQuery(state.q), cs = byCity(state.city);
      let list = rows.filter((r) => (!qs || qs.has(r)) && (!cs || cs.has(r)) && (!state.type || r.ts === state.type)
        && (!state.min || r.price >= Number(state.min)) && (!state.max || r.price <= Number(state.max))
        && (!state.beds || r.beds >= Number(state.beds)) && (!state.baths || r.baths >= Number(state.baths))
        && (!state.saved || saved.has(r.id)));
      const s = state.sort || 'price-desc';
      list = list.slice().sort((a, b) => (s === 'price-asc' ? a.price - b.price : s === 'sqft' ? b.sqft - a.sqft : s === 'beds' ? b.beds - a.beds : b.price - a.price));
      return list;
    };
    const card = (r) => {
      const facts = [r.beds ? r.beds + ' bd' : '', r.baths ? bath(r.baths) + ' ba' : '', r.sqft ? r.sqft.toLocaleString('en-US') + ' sq ft' : ''].filter(Boolean).join(' · ');
      const imgs = r.img || [];
      const vals = { id: r.id, url: r.url, addr: r.addr, city: r.city, zip: r.zip, price: money(r.price, r.unit), price_short: short(r.price, r.unit === '/mo' ? '/mo' : ''),
        beds: r.beds, baths: bath(r.baths), sqft: r.sqft ? r.sqft.toLocaleString('en-US') : '', facts, type: r.type, img: imgs[0] || '', img2: imgs[1] || imgs[0] || '',
        img3: imgs[2] || imgs[0] || '', n: Math.max(r.n || 0, imgs.length), save_label: `Save ${r.addr}`, photos: JSON.stringify(imgs), photo_src: r.ps || '' };
      return tpl.innerHTML.replace(/\{\{(\w+)\}\}/g, (m, k) => esc(vals[k] ?? ''));
    };
    const render = () => {
      const list = filter();
      countEl.forEach((c) => { c.textContent = list.length.toLocaleString('en-US'); });
      out.innerHTML = list.slice(0, shown).map(card).join('');
      paintSaves(out);
      initCards(out);
      if (more) more.hidden = list.length <= shown;
      if (empty) {
        empty.hidden = list.length > 0;
        // A ZIP or place the feed has no homes in (Zach, 2026-10-24: "I typed in 90064 and nothing shows up"): say so
        // plainly instead of only "no homes match those filters".
        let note = $('[data-empty-note]', empty);
        const outside = !list.length && state.q && !placeFor(places, state.q) && !rows.some((r) => hayOf(r).includes(' ' + fold(state.q).split(' ')[0]));
        if (outside) {
          if (!note) { note = document.createElement('p'); note.setAttribute('data-empty-note', ''); empty.prepend(note); }
          note.textContent = `“${state.q}” is outside the areas this search covers right now. Ask to be told when homes there come up.`;
        } else if (note) note.remove();
      }
      if (mapApi) mapApi.draw(list);
      app.dataset.view = state.view || app.dataset.defaultView || 'grid';
      $$('[data-view]', app).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === app.dataset.view)));
      if (app.dataset.view === 'map' && mapEl && !mapApi) {
        pinsMap(mapEl, list, (r) => { const el = out.querySelector(`[data-id="${CSS.escape(r.id)}"]`); if (el) { el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); el.classList.add('is-hot'); setTimeout(() => el.classList.remove('is-hot'), 1600); } else location.href = r.url; })
          .then((api) => { mapApi = api; });
      }
    };
    const sync = () => {
      const u = new URL(location.href);
      Object.entries(state).forEach(([k, v]) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)));
      history.replaceState(null, '', u);
    };
    // The text box and the Location filter agree: typing a place the filter lists selects it there; picking a place
    // in the filter clears a different place typed in the box (an address or an MLS number stays).
    const citySel = form && form.elements.city && form.elements.city.tagName === 'SELECT' ? form.elements.city : null;
    const qIn = form ? form.elements.q : null;
    const hasOpt = (v) => !!citySel && [...citySel.options].some((o) => o.value === v);
    let autoCity = false;
    const agreeFromQ = () => {
      const p = state.q ? placeFor(places, state.q) : null;
      if (p && hasOpt(p.l)) { state.city = p.l; citySel.value = p.l; autoCity = true; } else if (autoCity) { state.city = ''; if (citySel) citySel.value = ''; autoCity = false; }
    };
    const agreeFromCity = () => {
      autoCity = false;
      const p = state.q ? placeFor(places, state.q) : null;
      if (p && fold(p.l) !== fold(state.city) && qIn) { state.q = ''; qIn.value = ''; }
    };
    if (state.q) agreeFromQ();
    form?.addEventListener('input', (e) => {
      if (!(e.target.name in state)) return;
      state[e.target.name] = e.target.value;
      if (e.target.name === 'q') agreeFromQ();
      if (e.target.name === 'city') agreeFromCity();
      shown = PAGE; sync(); render();
    });
    form?.addEventListener('submit', (e) => { e.preventDefault(); render(); out.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
    form?.addEventListener('reset', () => setTimeout(() => { Object.keys(state).forEach((k) => { if (k !== 'view') state[k] = ''; }); autoCity = false; sync(); render(); }, 0));
    $$('[data-view]', app).forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.view; sync(); render(); }));
    const sortEl = $('[data-sort]', app);
    if (sortEl) { if (state.sort) sortEl.value = state.sort; sortEl.addEventListener('change', () => { state.sort = sortEl.value; sync(); render(); }); }
    $('[data-saved-only]', app)?.addEventListener('click', (e) => { state.saved = state.saved ? '' : '1'; e.currentTarget.setAttribute('aria-pressed', String(!!state.saved)); sync(); render(); });
    more?.addEventListener('click', () => { shown += PAGE; render(); });
    d.addEventListener('mf:saved', () => { if (state.saved) render(); });

    /* Suggestions under the search box (ARIA 1.2 combobox): the places in the feed whose name starts with what is typed. */
    if (qIn && places.length) {
      const id = 'mfta-' + Math.random().toString(36).slice(2, 8);
      const lb = d.createElement('ul');
      lb.className = 'mfta';
      lb.id = id;
      lb.setAttribute('role', 'listbox');
      lb.setAttribute('aria-label', 'Places');
      lb.hidden = true;
      if (getComputedStyle(form).position === 'static') form.style.position = 'relative';
      form.append(lb);
      qIn.setAttribute('role', 'combobox');
      qIn.setAttribute('aria-autocomplete', 'list');
      qIn.setAttribute('aria-expanded', 'false');
      qIn.setAttribute('aria-controls', id);
      let opts = [], active = -1;
      const close = () => { lb.hidden = true; qIn.setAttribute('aria-expanded', 'false'); qIn.removeAttribute('aria-activedescendant'); active = -1; };
      const mark = (label, qf) => {
        const f = fold(label);
        const at = f.startsWith(qf) ? 0 : f.indexOf(' ' + qf) + 1;
        if (!qf || at < 0 || label.length !== f.length) return esc(label);
        return esc(label.slice(0, at)) + '<b>' + esc(label.slice(at, at + qf.length)) + '</b>' + esc(label.slice(at + qf.length));
      };
      const suggest = () => {
        const qf = fold(qIn.value);
        if (!qf) { close(); return; }
        opts = places.map((p) => {
          const names = [p.f, ...p.a];
          const s = names.some((n) => n.startsWith(qf)) ? 0 : names.some((n) => (' ' + n).includes(' ' + qf)) ? 1 : -1;
          return [s, p];
        }).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0] || KORDER[a[1].k] - KORDER[b[1].k] || b[1].n - a[1].n).slice(0, 8).map(([, p]) => p);
        if (!opts.length || (opts.length === 1 && opts[0].f === qf)) { close(); return; }
        active = -1;
        lb.innerHTML = opts.map((p, k) => `<li role="option" id="${id}-${k}" aria-selected="false" data-k="${k}"><span class="mfta__l">${mark(p.l, qf)}</span>`
          + `<span class="mfta__k">${KIND[p.k] || ''} · ${p.n.toLocaleString('en-US')} ${p.n === 1 ? 'home' : 'homes'}</span></li>`).join('');
        const fr = form.getBoundingClientRect(), ir = qIn.getBoundingClientRect();
        lb.style.left = Math.max(0, Math.min(ir.left - fr.left, fr.width - 280)) + 'px';
        lb.style.top = (ir.bottom - fr.top + 6) + 'px';
        lb.style.minWidth = Math.min(Math.max(ir.width, 260), fr.width) + 'px';
        lb.hidden = false;
        qIn.setAttribute('aria-expanded', 'true');
      };
      const setActive = (k) => {
        active = (k + opts.length) % opts.length;
        $$('[role=option]', lb).forEach((li, n) => li.setAttribute('aria-selected', String(n === active)));
        qIn.setAttribute('aria-activedescendant', `${id}-${active}`);
        const li = d.getElementById(`${id}-${active}`);
        if (li) li.scrollIntoView({ block: 'nearest' });
      };
      const choose = (p) => {
        qIn.value = p.l;
        state.q = p.l;
        agreeFromQ();
        close();
        shown = PAGE; sync(); render();
      };
      qIn.addEventListener('input', suggest);
      qIn.addEventListener('focus', () => { if (qIn.value) suggest(); });
      qIn.addEventListener('blur', () => setTimeout(close, 150));
      qIn.addEventListener('keydown', (e) => {
        if (lb.hidden) { if (e.key === 'ArrowDown' && qIn.value) { suggest(); if (!lb.hidden) { e.preventDefault(); setActive(0); } } return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
        else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(opts[active]); }
        else if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'Tab') close();
      });
      lb.addEventListener('mousedown', (e) => e.preventDefault());
      lb.addEventListener('click', (e) => { const li = e.target.closest('[data-k]'); if (li) choose(opts[Number(li.dataset.k)]); });
    }
    render();
  });

  /* ---------- Stand-alone listings map ---------- */
  $$('[data-mfsearchmap]').forEach((el) => {
    const src = $('#mf-listings');
    if (!src) return;
    const go = () => pinsMap(el, JSON.parse(src.textContent || '[]'), (r) => { location.href = r.url; });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '300px' });
      io.observe(el);
    } else go();
  });

  /* ---------- Formatted number fields: [data-fmt="money"] reads $1,795,000, [data-fmt="pct"] reads 6.5% ----------
     The value is reformatted as the visitor types and the caret stays beside the digit it was next to; whoever reads the
     field strips everything but digits and the point (the calculator's val() does). Zach, 2026-10-24. */
  const fmtField = (el) => {
    const pct = el.dataset.fmt === 'pct';
    const keep = pct ? /[0-9.]/ : /[0-9]/;
    const shape = (raw) => {
      if (pct) {
        let s = raw.replace(/[^0-9.]/g, '');
        const dot = s.indexOf('.');
        if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, 3);
        return s === '' ? '' : s + '%';
      }
      const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
      return digits === '' ? '' : '$' + Number(digits).toLocaleString('en-US');
    };
    const apply = () => {
      const v = el.value;
      const at = el.selectionStart ?? v.length;
      const n = [...v.slice(0, at)].filter((ch) => keep.test(ch)).length; // significant characters left of the caret
      const out = shape(v);
      if (out === v) return;
      el.value = out;
      let i = 0;
      for (let seen = 0; i < out.length && seen < n; i++) if (keep.test(out[i])) seen++;
      if (n === 0) i = pct ? 0 : Math.min(1, out.length); // before the first digit (after the $)
      if (pct && out.endsWith('%')) i = Math.min(i, out.length - 1); // never after the % sign
      if (d.activeElement === el) el.setSelectionRange(i, i);
    };
    el.addEventListener('input', apply);
    // Backspace at the very end of "6.5%" deletes the 5, not the % sign the field would only put back.
    el.addEventListener('keydown', (e) => {
      if (pct && e.key === 'Backspace' && el.selectionStart === el.selectionEnd && el.selectionStart === el.value.length && el.value.endsWith('%')) {
        el.setSelectionRange(el.value.length - 1, el.value.length - 1);
      }
    });
    // Clicking or tabbing into the field leaves the caret before the % sign, where typing belongs.
    el.addEventListener('focus', () => requestAnimationFrame(() => {
      if (pct && el.value.endsWith('%') && el.selectionStart === el.selectionEnd && el.selectionStart === el.value.length) el.setSelectionRange(el.value.length - 1, el.value.length - 1);
    }));
    el.addEventListener('blur', () => { if (pct && /\.%$/.test(el.value)) el.value = el.value.replace('.%', '%'); });
    el.value = shape(el.value);
  };
  $$('input[data-fmt]').forEach(fmtField);

  /* ---------- Mortgage calculator ---------- */
  $$('[data-mortgage]').forEach((c) => {
    const val = (n) => Number(String(c.querySelector(`[name="${n}"]`)?.value || 0).replace(/[^0-9.]/g, '')) || 0;
    const set = (k, v) => $$(`[data-out="${k}"]`, c).forEach((el) => { el.textContent = money(Math.round(v)); });
    const calc = () => {
      const price = val('price');
      const downPct = val('down');
      const loan = price * (1 - downPct / 100);
      const r = val('rate') / 100 / 12;
      const n = (val('years') || 30) * 12;
      const pi = r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n;
      const tax = price * val('tax') / 100 / 12;
      const ins = price * val('insurance') / 100 / 12;
      const hoa = val('hoa');
      const total = pi + tax + ins + hoa;
      set('total', total); set('pi', pi); set('tax', tax); set('ins', ins); set('hoa', hoa); set('loan', loan); set('downamt', price - loan);
      ['pi', 'tax', 'ins', 'hoa'].forEach((k, i) => c.style.setProperty('--' + k, total ? ([pi, tax, ins, hoa][i] / total).toFixed(4) : 0));
      $$('[data-down-label]', c).forEach((el) => { el.textContent = `${downPct}% · ${money(Math.round(price - loan))}`; });
    };
    c.addEventListener('input', calc);
    calc();
  });

  /* ---------- Route map: draw with scroll, light stops, count up ---------- */
  $$('[data-routemap]').forEach((rm) => {
    const path = $('path[data-route]', rm);
    const stops = $$('[data-stop]', rm);
    if (!path) return;
    const len = path.getTotalLength();
    path.style.strokeDasharray = len;
    const lit = new Set();
    const countUp = (el) => {
      const target = Number(el.dataset.rmcount || el.dataset.count || 0);
      if (reduce || !target) { el.textContent = target.toLocaleString('en-US'); return; }
      const t0 = performance.now();
      const tick = (t) => { const k = Math.min(1, (t - t0) / 1100); el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    };
    const light = (p) => {
      rm.style.setProperty('--draw', p.toFixed(3));
      path.style.strokeDashoffset = String(len * (1 - p));
      stops.forEach((s) => {
        const at = Number(s.dataset.at || 0);
        if (p >= at - 0.001 && !lit.has(s)) { lit.add(s); s.classList.add('is-lit'); $$('[data-rmcount]', s).forEach(countUp); }
      });
    };
    if (reduce) { light(1); return; }
    const onScroll = () => {
      const r = rm.getBoundingClientRect();
      const vh = innerHeight;
      light(Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height * 0.9 + vh * 0.25))));
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    $$('[data-hover-stop]', d).forEach((a) => {
      const on = (v) => stops.forEach((s) => s.classList.toggle('is-hot', v && s.dataset.stop === a.dataset.hoverStop));
      ['mouseenter', 'focus'].forEach((ev) => a.addEventListener(ev, () => on(true)));
      ['mouseleave', 'blur'].forEach((ev) => a.addEventListener(ev, () => on(false)));
    });
  });

  /* ---------- Client words, one at a time (mf_testimonials): [data-tslider] > .ts__track, [data-ts-prev/next/now] ----------
     Scroll snapping does the moving, so without script it is still a swipeable row; this only drives the buttons, the
     counter and the arrow keys. A swipe by hand updates the counter once the track settles. */
  $$('[data-tslider]').forEach((box) => {
    const track = $('.ts__track', box);
    const slides = $$('.ts__slide', track);
    const now = $('[data-ts-now]', box);
    if (!track || slides.length < 2) return;
    const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    let cur = 0, settle = 0;
    const show = (i) => { if (now) now.textContent = String(i + 1).padStart(2, '0'); };
    const go = (i) => { cur = (i + slides.length) % slides.length; show(cur); track.scrollTo({ left: cur * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' }); };
    $('[data-ts-prev]', box)?.addEventListener('click', () => go(cur - 1));
    $('[data-ts-next]', box)?.addEventListener('click', () => go(cur + 1));
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); } });
    track.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => { cur = at(); show(cur); }, 140); }, { passive: true });
  });

  /* ---------- IDX handoff (7d): the full-MLS link follows the on-site filters held in the URL ---------- */
  $$('[data-idx-handoff]').forEach((el) => {
    let cfg;
    try { cfg = JSON.parse(el.dataset.idxHandoff); } catch (e) { return; }
    const build = () => {
      const u = new URL(location.href);
      const p = new URLSearchParams();
      const c = (cfg.cities || {})[u.searchParams.get('city') || ''];
      if (c) { p.set('idxID', c.idx); p.set('ccz', 'city'); p.append('city[]', c.city); }
      [['min', 'lp'], ['max', 'hp'], ['beds', 'bd'], ['baths', 'tb']].forEach(([k, q]) => { const x = u.searchParams.get(k); if (x) p.set(q, x); });
      const s = p.toString();
      return cfg.base + (s ? '?' + s : '');
    };
    $$('a[data-handoff-link]', el).forEach((a) => {
      const upd = () => { a.href = build(); };
      upd();
      ['mouseenter', 'focus', 'click', 'touchstart'].forEach((ev) => a.addEventListener(ev, upd, { passive: true }));
    });
  });
  /* ---------- Terrain map (mf_terrainmap): relief + main streets + the agent's communities, no box ---------- */
  const terrainStyle = (el) => {
    const cs = getComputedStyle(el);
    const v = (n, f) => (cs.getPropertyValue(n).trim() || f);
    const paper = v('--tm-paper', '#f7f4ee'), road = v('--tm-road', '#9a9690'), water = v('--tm-water', '#dfe7ec');
    return {
      version: 8,
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        hill: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 15, attribution: 'Relief © Esri' },
        omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      },
      layers: [
        { id: 'paper', type: 'background', paint: { 'background-color': paper } },
        { id: 'relief', type: 'raster', source: 'hill', paint: { 'raster-opacity': Number(v('--tm-relief', '0.26')), 'raster-saturation': -1, 'raster-contrast': 0.15 } },
        { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': water, 'fill-opacity': 0.85 } },
        { id: 'roads-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 11,
          filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]], paint: { 'line-color': road, 'line-opacity': 0.28, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.4, 15, 1.2] } },
        { id: 'roads-major', type: 'line', source: 'omt', 'source-layer': 'transportation',
          filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]], paint: { 'line-color': road, 'line-opacity': 0.62, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2] } },
      ],
    };
  };
  $$('[data-terrainmap]').forEach((el) => {
    let areas;
    try { areas = JSON.parse(el.dataset.areas || '[]'); } catch (e) { return; }
    if (!areas.length) return;
    const start = async () => {
      let ml;
      try { ml = await loadMapLibre(); } catch (e) { return; }
      const canvas = el.querySelector('[data-terrainmap-canvas]') || el;
      const map = new ml.Map({ container: canvas, style: terrainStyle(el), attributionControl: { compact: true }, cooperativeGestures: true,
        dragRotate: false, pitchWithRotate: false, interactive: el.dataset.static !== '1' });
      const b = new ml.LngLatBounds();
      areas.forEach((a) => b.extend([a.lng, a.lat]));
      map.fitBounds(b, { padding: { top: 90, bottom: 90, left: 120, right: 120 }, maxZoom: 12.5, duration: 0 });
      map.on('load', () => {
        el.classList.add('is-ready');
        // The canvas is aria-hidden (the hidden list carries the links): keep the map and its controls out of the tab order.
        canvas.querySelectorAll('a,button,summary,canvas,[tabindex]').forEach((n) => n.setAttribute('tabindex', '-1'));
        if (areas.length > 1 && el.dataset.line !== '0') {
          map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: areas.map((a) => [a.lng, a.lat]) } } });
          map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': getComputedStyle(el).getPropertyValue('--tm-line').trim() || getComputedStyle(d.documentElement).getPropertyValue('--mf-brand').trim() || '#1d1d1b', 'line-width': 1.6, 'line-dasharray': [1, 2.2], 'line-opacity': 0.9 } });
        }
      });
      areas.forEach((a, i) => {
        const m = d.createElement('a');
        m.className = 'tm__stop';
        m.href = a.url;
        m.tabIndex = -1; // keyboard and screen readers use the hidden list (the canvas is aria-hidden)
        m.innerHTML = `<span class="tm__dot" aria-hidden="true"></span><span class="tm__name">${esc(a.name)}</span>${a.sub ? `<span class="tm__sub">${esc(a.sub)}</span>` : ''}`;
        m.style.setProperty('--i', i);
        new ml.Marker({ element: m, anchor: 'left' }).setLngLat([a.lng, a.lat]).addTo(map);
      });
    };
    if (!('IntersectionObserver' in window)) { start(); return; }
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '400px 0px' });
    io.observe(el);
  });
  /* ---------- Drawn E: keep the outline about --edraw-px (default 1px) wide at any size ----------
     (a non-scaling stroke + pathLength breaks the dash maths in Chrome, so the stroke scales with the SVG and is
     sized here from the rendered width instead) */
  const edraws = $$('svg.edraw');
  const sizeE = (svg) => {
    const vb = svg.viewBox.baseVal;
    const w = svg.getBoundingClientRect().width;
    if (!vb || !vb.width || !w) return;
    const px = parseFloat(getComputedStyle(svg).getPropertyValue('--edraw-px')) || 1;
    svg.querySelectorAll('path').forEach((p) => p.setAttribute('stroke-width', String(px * vb.width / w)));
  };
  if (edraws.length) {
    edraws.forEach(sizeE);
    if ('ResizeObserver' in window) { const ro = new ResizeObserver((es) => es.forEach((e) => sizeE(e.target))); edraws.forEach((s) => ro.observe(s)); }
  }

  /* ---------- Atlas map (mf_atlas): one plain-SVG plan of the service area, no tiles and no map library ----------
     Everything is already drawn server-side; this only adds the behaviour. The roster beside the map is the
     accessible layer (the SVG is aria-hidden, its pins are tabindex="-1"), so a pin and its row are kept in step and
     the card is a preview of the row, never a control. */
  $$('[data-atlas]').forEach((el) => {
    const stage = $('[data-atlas-stage]', el);
    const card = $('[data-atlas-card]', el);
    const note = $('[data-atlas-note]', el);
    const pins = $$('.atl__pin', el);
    const links = $$('.atl__link', el);
    const rows = $$('.atl__row', el);
    if (!pins.length) return;
    const rowOf = (slug) => rows.find((r) => $('[data-atlas-link]', r)?.dataset.atlasLink === slug);
    const pinOf = (slug) => pins.find((p) => p.dataset.slug === slug);

    // Which web lines touch a pin: matched once, by the endpoint coordinates the server wrote.
    const at = (p) => {
      const c = $('.atl__dot', p);
      return [Math.round(+c.getAttribute('cx')), Math.round(+c.getAttribute('cy'))];
    };
    const touching = new Map();
    pins.forEach((p) => {
      const [x, y] = at(p);
      touching.set(p.dataset.slug, links.filter((l) => (Math.round(+l.getAttribute('x1')) === x && Math.round(+l.getAttribute('y1')) === y)
        || (Math.round(+l.getAttribute('x2')) === x && Math.round(+l.getAttribute('y2')) === y)));
    });

    const showCard = (slug) => {
      const row = rowOf(slug), pin = pinOf(slug);
      if (!card || !row || !pin || innerWidth < 700) return;
      const a = $('[data-atlas-link]', row);
      const facts = [a.dataset.atlasCount > 0 ? a.dataset.atlasCount + ' for sale' : '', a.dataset.place].filter(Boolean);
      card.innerHTML = '<b>' + esc(a.dataset.name) + '</b>' + (facts.length ? '<span>' + esc(facts.join(' · ')) + '</span>' : '');
      card.hidden = false;
      // Placed from the dot's own rect, flipped and clamped so it never leaves the stage.
      const s = stage.getBoundingClientRect(), dot = $('.atl__dot', pin).getBoundingClientRect();
      card.classList.add('is-on');
      const w = card.offsetWidth, h = card.offsetHeight;
      let x = dot.right - s.left + 16;
      if (x + w > s.width) x = dot.left - s.left - w - 16;
      card.style.left = Math.max(0, x) + 'px';
      card.style.top = Math.max(0, Math.min(dot.top - s.top + dot.height / 2 - h / 2, s.height - h)) + 'px';
    };
    const hideCard = () => { if (card) { card.classList.remove('is-on'); card.hidden = true; } };

    let hot = null;
    const light = (slug) => {
      if (hot === slug) return;
      hot = slug;
      pins.forEach((p) => p.classList.toggle('is-hot', !!slug && p.dataset.slug === slug));
      rows.forEach((r) => r.classList.toggle('is-hot', !!slug && $('[data-atlas-link]', r)?.dataset.atlasLink === slug));
      links.forEach((l) => l.classList.remove('is-hot'));
      if (slug) { (touching.get(slug) || []).forEach((l) => l.classList.add('is-hot')); showCard(slug); } else hideCard();
    };

    pins.forEach((p) => {
      ['mouseenter', 'focus'].forEach((ev) => p.addEventListener(ev, () => light(p.dataset.slug), { passive: true }));
      ['mouseleave', 'blur'].forEach((ev) => p.addEventListener(ev, () => light(null), { passive: true }));
    });
    rows.forEach((r) => {
      const a = $('[data-atlas-link]', r);
      if (!a) return;
      ['mouseenter', 'focus'].forEach((ev) => a.addEventListener(ev, () => light(a.dataset.atlasLink), { passive: true }));
      ['mouseleave', 'blur'].forEach((ev) => a.addEventListener(ev, () => light(null), { passive: true }));
    });

    // Region filter: narrows the plan and the roster together, and says how many are left (a polite live region).
    const chips = $$('.atl__chip', el);
    chips.forEach((b) => b.addEventListener('click', () => {
      const want = b.dataset.atlasRegion || '';
      chips.forEach((c) => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
      light(null);
      let n = 0;
      pins.forEach((p) => { const on = !want || p.dataset.region === want; p.classList.toggle('is-dim', !on); if (on) n++; });
      rows.forEach((r) => r.classList.toggle('is-off', !!want && r.dataset.region !== want));
      if (note) note.textContent = n + (n === 1 ? ' community' : ' communities') + (want ? ' in ' + want : '');
    }));

    // The sweep west to east, once, when the plan comes into view. Reduced motion (or no observer) shows it at once.
    if (reduce || !('IntersectionObserver' in window)) return; // the plan is already complete; nothing to reveal
    el.classList.add('is-anim'); // only now, so a script that never ran leaves a finished map rather than a blank one
    const io = new IntersectionObserver((es) => {
      if (es.some((x) => x.isIntersecting)) { io.disconnect(); el.classList.add('is-ready'); }
    }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(el);
  });


  /* ---------- Route map ---------- */
  $$('[data-lroute]').forEach((rm) => {
    const lines = $$('[data-lr-line]', rm);
    const stops = $$('[data-lr-stop]', rm);
    if (!lines.length) return;
    const len = lines[0].getTotalLength();
    const lit = new Set();
    let best = 0;
    const count = (el) => {
      const n = Number(el.dataset.lrCount || 0);
      if (reduce || !n) { el.textContent = n.toLocaleString('en-US'); return; }
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1400);
        el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US');
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const set = (p) => {
      best = Math.max(best, p);
      lines.forEach((l) => { l.style.strokeDashoffset = String(len * (1 - best)); });
      stops.forEach((s) => {
        if (best >= Number(s.dataset.at || 0) - 0.002 && !lit.has(s)) { lit.add(s); s.classList.add('is-lit'); $$('[data-lr-count]', s).forEach(count); }
      });
    };
    if (reduce) { stops.forEach((s) => s.classList.add('is-lit')); }
    else {
      lines.forEach((l) => { l.style.strokeDasharray = `${len} ${len}`; l.style.strokeDashoffset = String(len); });
      $$('[data-lr-count]', rm).forEach((b) => { b.textContent = '0'; });
      let raf = 0;
      const on = () => {
        raf = 0;
        const r = rm.getBoundingClientRect();
        const vh = innerHeight;
        set(Math.max(0, Math.min(1, (vh * 0.8 - r.top) / (r.height * 0.75 + vh * 0.15))));
      };
      addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(on); }, { passive: true });
      on();
    }

    const hot = (s, on) => stops.forEach((x) => x.classList.toggle('is-hot', on && x === s));
    const card = rm.querySelector('[data-lr-card]');
    const stage = rm.querySelector('.rt__stage');
    const show = (s) => {
      hot(s, true);
      if (!card || !s.dataset.img) return;
      card.querySelector('[data-lr-cimg]').src = s.dataset.img;
      card.querySelector('[data-lr-cname]').textContent = s.dataset.name || '';
      card.querySelector('[data-lr-cmeta]').textContent = s.dataset.meta || '';
      const W = stage.clientWidth, H = stage.clientHeight, cw = card.offsetWidth || 230, ch = card.offsetHeight || 220;
      const x = (parseFloat(s.style.getPropertyValue('--x')) / 100) * W;
      const y = (parseFloat(s.style.getPropertyValue('--y')) / 100) * H;
      const left = s.classList.contains('rt__stop--l') ? x + 34 : x - 34 - cw;
      card.style.left = `${Math.max(0, Math.min(W - cw, left))}px`;
      card.style.top = `${Math.max(0, Math.min(H - ch, y - ch / 2))}px`;
      card.classList.add('is-on');
    };
    const hide = () => { hot(null, false); card?.classList.remove('is-on'); };
    stops.forEach((s) => {
      s.addEventListener('mouseenter', () => show(s));
      s.addEventListener('focusin', () => show(s));
      s.addEventListener('mouseleave', hide);
      s.addEventListener('focusout', hide);
    });
    $$('[data-hover-stop]').forEach((a) => {
      const s = stops.find((x) => x.dataset.lrStop === a.dataset.hoverStop);
      if (!s) return;
      ['mouseenter', 'focus'].forEach((ev) => a.addEventListener(ev, () => hot(s, true)));
      ['mouseleave', 'blur'].forEach((ev) => a.addEventListener(ev, () => hot(s, false)));
    });
  });

  /* Narrow screens: a route map wider than its scroller starts centred on its stops. */
  $$('[data-lroute]').forEach((rm) => {
    const sc = rm.parentElement;
    if (!sc || sc.scrollWidth <= sc.clientWidth + 4) return;
    const xs = $$('[data-lr-stop]', rm).map((s) => parseFloat(s.style.getPropertyValue('--x')) / 100);
    const mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0.5;
    sc.scrollLeft = Math.max(0, rm.scrollWidth * mid - sc.clientWidth / 2);
  });

  /* Community guide "Around" (mf_guide_around): one place category at a time, six places until "Show all". Each panel
     keeps its category id, so a link to #eat or #schools (a guide's contents, an old bookmark) opens that tab. */
  $$('[data-gx]').forEach((gx) => {
    const tabs = $$('[role="tab"]', gx);
    const panels = $$('[data-gx-panel]', gx);
    if (!tabs.length) return;
    const show = (i, focus) => {
      tabs.forEach((t, k) => {
        const on = k === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
      });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i, false));
      t.addEventListener('keydown', (e) => {
        const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        show((n + tabs.length) % tabs.length, true);
      });
    });
    $$('[data-gx-all]', gx).forEach((b) => {
      const label = b.textContent;
      b.addEventListener('click', () => {
        const on = b.closest('[data-gx-panel]').classList.toggle('is-all');
        b.setAttribute('aria-expanded', on ? 'true' : 'false');
        b.textContent = on ? 'Show fewer' : label;
      });
    });
    const fromHash = () => {
      const k = panels.findIndex((p) => '#' + p.id === location.hash);
      if (k < 0) return false;
      show(k, false);
      gx.scrollIntoView({ block: 'start' });
      return true;
    };
    if (!fromHash()) show(0, false);
    addEventListener('hashchange', fromHash);
    d.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (a && panels.some((p) => '#' + p.id === a.getAttribute('href'))) {
        e.preventDefault();
        history.replaceState(null, '', a.getAttribute('href'));
        fromHash();
      }
    });
  });

  /* ---------- Section catalog module variants (templates/agent/modules/sec/) ----------
     [data-sv-deck]   one item at a time: [data-sv-item] (the stacked deck sets --p, its place in the stack; the split
                      stage shows one and hides the rest), [data-sv-prev/next], [data-sv-go="i"] (chart bars, thumbnails),
                      [data-sv-now] the counter. Without script the first item simply stands alone.
     [data-sv-ledger] the photograph beside the sold ledger follows the row under the pointer or keyboard focus. */
  $$('[data-sv-deck]').forEach((box) => {
    const items = $$('[data-sv-item]', box);
    const n = items.length;
    if (n < 2) return;
    const now = $('[data-sv-now]', box);
    let cur = 0;
    const show = (i) => {
      cur = (i + n) % n;
      items.forEach((el, k) => {
        const p = (k - cur + n) % n;
        el.style.setProperty('--p', String(p));
        el.classList.toggle('is-on', p === 0);
        if (el.tagName === 'ARTICLE') el.hidden = p !== 0; else el.setAttribute('aria-hidden', String(p !== 0));
        $$('a', el).forEach((a) => { if (p === 0) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
      });
      $$('[data-sv-go]', box).forEach((b) => b.classList.toggle('is-on', +b.dataset.svGo === cur));
      if (now) now.textContent = String(cur + 1).padStart(2, '0');
    };
    $('[data-sv-prev]', box)?.addEventListener('click', () => show(cur - 1));
    $('[data-sv-next]', box)?.addEventListener('click', () => show(cur + 1));
    $$('[data-sv-go]', box).forEach((b) => b.addEventListener('click', () => show(+b.dataset.svGo)));
    box.addEventListener('keydown', (e) => {
      if (e.target.closest('input,textarea,select')) return;
      if (e.key === 'ArrowRight' && box.contains(d.activeElement)) { e.preventDefault(); show(cur + 1); }
      if (e.key === 'ArrowLeft' && box.contains(d.activeElement)) { e.preventDefault(); show(cur - 1); }
    });
  });
  $$('[data-sv-ledger]').forEach((box) => {
    const pics = $$('[data-sv-pic]', box);
    const rows = $$('[data-sv-row]', box);
    const on = (i) => {
      rows.forEach((r) => r.classList.toggle('is-on', r.dataset.svRow === i));
      pics.forEach((p) => p.classList.toggle('is-on', p.dataset.svPic === i));
    };
    rows.forEach((r) => {
      r.addEventListener('pointerenter', () => on(r.dataset.svRow));
      r.addEventListener('focusin', () => on(r.dataset.svRow));
    });
  });

  /* ---------- A word that rolls (Sections 'market', the question): one name slides up into the next every few
   * seconds, the box taking the new name's width; the copy of the first name at the end lets the loop close unseen. */
  $$('[data-roll]').forEach((box) => {
    const track = box.firstElementChild;
    const words = track ? [...track.children] : [];
    if (words.length < 3) return;
    const fit = (i) => { box.style.width = words[i].getBoundingClientRect().width + 'px'; };
    let i = 0;
    fit(0);
    document.fonts?.ready.then(() => fit(i)); // measured again in the real face once it has loaded
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(() => {
      i++;
      track.style.transform = 'translateY(' + (-i * 1.04) + 'em)';
      fit(i);
      if (i === words.length - 1) {
        setTimeout(() => { track.style.transition = 'none'; i = 0; track.style.transform = 'none'; fit(0); requestAnimationFrame(() => requestAnimationFrame(() => { track.style.transition = ''; })); }, 1050);
      }
    }, 2600);
  });

  /* ---------- Timelines (sp_timeline, specialty.css): the spine fills and each step lights as the reader reaches it ----------
   * Down the page, a step is reached when its top passes 62% of the screen; across the page (the 'line' layout on a
   * wide screen) the steps light in turn as the list rises through the lower half. Reduced motion: everything on. */
  $$('[data-tl]').forEach((list) => {
    const steps = $$('[data-tl-step]', list);
    const sec = list.closest('section') || list;
    const imgs = $$('[data-tl-img]', sec);
    const links = $$('[data-tl-link]', sec);
    const num = sec.querySelector('[data-tl-n]');
    const across = () => sec.classList.contains('sp-tl--line') && innerWidth > 960;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !steps.length) {
      list.style.setProperty('--tl', '1');
      steps.forEach((s) => s.classList.add('is-on'));
      return;
    }
    list.classList.add('is-ready');
    let last = -2;
    const tick = () => {
      const r = list.getBoundingClientRect();
      const vh = innerHeight;
      let p;
      let reached = -1;
      if (across()) {
        p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.5)));
        reached = p <= 0 ? -1 : Math.min(steps.length - 1, Math.floor(p * (steps.length - 1) + 0.02));
      } else {
        p = Math.min(1, Math.max(0, (vh * 0.62 - r.top) / Math.max(1, r.height)));
        steps.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * 0.62) reached = i; });
      }
      list.style.setProperty('--tl', p.toFixed(4));
      if (reached === last) return;
      last = reached;
      steps.forEach((s, i) => s.classList.toggle('is-on', i <= reached));
      const cur = Math.max(0, reached);
      imgs.forEach((im) => im.classList.toggle('is-active', Number(im.dataset.tlImg) === cur));
      links.forEach((a) => { if (Number(a.dataset.tlLink) === reached) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
      if (num) num.textContent = String(cur + 1).padStart(2, '0');
    };
    let raf = 0;
    const kick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tick(); }); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    tick();
  });

  /* ---------- Questions (mf_faq, faq.css): an answer opens and closes by its height, one at a time ----------
   * The <details> still work on their own without this; .is-open lets the words rise in after the height opens. */
  $$('[data-faq]').forEach((list) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = $$('details', list);
    list.classList.add('is-ready'); // faq.css hides an answer's words for the rise only once this runs (a cached older script left them hidden)
    items.forEach((el) => { if (el.open) el.classList.add('is-open'); });
    const set = (el, open) => {
      const a = el.querySelector('.mf-faq__a');
      if (el._anim) { el._anim.cancel(); el._anim = null; }
      if (!a || still) { el.open = open; el.classList.toggle('is-open', open); return; }
      if (open) {
        el.open = true;
        const h = a.scrollHeight;
        requestAnimationFrame(() => el.classList.add('is-open'));
        el._anim = a.animate([{ height: '0px' }, { height: h + 'px' }], { duration: 560, easing: 'cubic-bezier(.19,1,.22,1)' });
        el._anim.onfinish = () => { el._anim = null; };
      } else {
        el.classList.remove('is-open');
        el._anim = a.animate([{ height: a.offsetHeight + 'px' }, { height: '0px' }], { duration: 380, easing: 'cubic-bezier(.4,0,.2,1)' });
        el._anim.onfinish = () => { el.open = false; el._anim = null; };
      }
    };
    items.forEach((el) => el.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault();
      const opening = !el.classList.contains('is-open');
      if (opening) items.forEach((o) => { if (o !== el && o.classList.contains('is-open')) set(o, false); });
      set(el, opening);
    }));
  });

})();
