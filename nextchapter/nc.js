/*! Next Chapter Real Estate on BoldTrail (nextchapter.equityunion.com): the team's IQ website (Residential Horizon)
   drawn over BoldTrail's IDX. Every page is read live from IQ (/_mf/site-feed), so edits either partner makes in their
   IQ profile (bio, communities, events, reviews, sales, photos) show here. If IQ does not answer in time, BoldTrail's
   own page is left as it is. */
(function () {
  'use strict';
  if (window.__ncLoaded) return;
  window.__ncLoaded = true;

  var me = document.currentScript || (function () { var s = document.querySelectorAll('script[src*="nc.js"]'); return s[s.length - 1]; })();
  var CDN = me.src.split('?')[0].replace(/\/[^\/]*$/, '');
  var ROOT_CDN = CDN.replace(/\/nextchapter$/, '');
  var html = document.documentElement;
  var TEMPLATE = 'residential-03';
  var FEED = 'https://iq.equityunion.com/_mf/site-feed?template=' + TEMPLATE + '&host=' + encodeURIComponent(location.hostname) + '&path=';
  var FEED_WAIT = 4500;
  // Property search opens on every Equity Union listing (BoldTrail's "Our Listings"), not just the team's own
  var SEARCH = '/index.php?rtype=map&showagency=1';
  var GRID = '/index.php?rtype=grid&showagency=1';  // advanced=1 would drop showagency
  var TEAM = 'Next Chapter Real Estate';
  var NAMES = 'Shannon Brandon and Leila Drewes';     // how the team is named everywhere (Zach, 2026-12-20)
  var BT_NAMES = [/Shannon Brandon\s*&(amp;)?\s*Leila Torres Drewes/g, /Leila Torres Drewes/g]; // BoldTrail's account name for the team
  var PHONE = '818.588.0823';
  var TEAM_PHOTO = '';                                  // the team's shared photo (IQ), shown on property pages

  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('nc-iq:' + k) || 'null'); localStorage.setItem('nc-iq:' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function remove(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }

  /* ------------------------------------------------------------ routing */
  var raw = decodeURIComponent(location.pathname).replace(/\/+$/, '').toLowerCase() || '/';
  var bodyId = document.body ? document.body.id : '';
  var qs = location.search;

  // BoldTrail's own "Search" opens the team's listings only; open every Equity Union listing instead
  if (raw === '/index.php' && /^\?showagent=1&rtype=map$|^\?rtype=map&showagent=1$/.test(qs)) { location.replace(SEARCH); return; }
  if (window.top !== window.self && /^\/contact\.php/.test(location.pathname)) { embedMode(); return; }

  var PAGES = {
    '/': '/', '/index.php': '/', '/about': '/about/', '/buying': '/buying/', '/selling': '/selling/', '/contact': '/contact/',
    '/communities': '/communities/', '/events': '/events/', '/team': '/team/', '/sold': '/sold/', '/testimonials': '/testimonials/',
    '/home-value': '/home-valuation/', '/listing-alerts': '/listing-alerts/', '/open-houses': '/open-houses/',
    '/mortgage-calculator': '/mortgage-calculator/', '/market-insights': '/market-report/'
  };
  var REDIRECTS = { '/properties': SEARCH, '/search': SEARCH, '/account': '/login.php', '/privacy-policy': '/privacy.php', '/terms': '/terms.php' };
  var path = raw.replace(/^\/resources(?=\/)/, '');
  if (REDIRECTS[path]) { location.replace(REDIRECTS[path]); return; }
  function iqPathFor(p) {
    if (p === '/index.php' && (bodyId !== 'home-bodycontent' || qs)) return null;
    if (PAGES[p]) return PAGES[p];
    var m = p.match(/^\/(?:team\/)?([a-z0-9-]{2,60})$/);
    if (m && /^\/resources\//.test(raw)) return '/' + (p.indexOf('/team/') === 0 ? 'team/' : 'communities/') + m[1] + '/';
    return null;
  }
  var IQ_PATH = iqPathFor(path);

  // hide the page only while we are about to replace it
  if (IQ_PATH) html.classList.add('zp-loading');
  var FAILSAFE = setTimeout(function () { html.classList.add('zp-failsafe'); }, 6000);
  function done() { clearTimeout(FAILSAFE); html.classList.remove('zp-loading'); html.classList.add('nc-ready'); }

  /* ------------------------------------------------------------ assets */
  function loadCSS(href) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
    document.head.appendChild(l);
    return new Promise(function (res) { l.onload = res; l.onerror = res; });
  }
  var scripts = {};
  function loadJS(src) {
    if (!scripts[src]) scripts[src] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    return scripts[src];
  }
  var cssReady = Promise.all([loadCSS(CDN + '/nc.css'), loadCSS(CDN + '/site.css'), loadCSS(ROOT_CDN + '/shared/bt-pages.css')]);
  loadCSS('https://use.typekit.net/nbp2ypd.css');
  loadCSS('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..600;1,6..96,400..600&display=swap');

  /* ------------------------------------------------------------ keep BoldTrail's theme CSS out of the design */
  var NOT = ':not(:where(.ss-root,.ss-root *))';
  var PSEUDO = /(::?(before|after|placeholder|selection|first-line|first-letter|marker|-webkit-[a-z-]+|-moz-[a-z-]+|-ms-[a-z-]+))+\s*$/i;
  function splitSel(sel) {
    var parts = [], depth = 0, cur = '';
    for (var i = 0; i < sel.length; i++) {
      var ch = sel[i];
      if (ch === '(' || ch === '[') depth++; else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && !depth) { parts.push(cur); cur = ''; } else cur += ch;
    }
    parts.push(cur);
    return parts.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function scopePart(p) {
    if (/^(html|body|:root)$/i.test(p) || p.indexOf('.ss-root') > -1 || p.indexOf('.zp-root') > -1) return p;
    var m = p.match(PSEUDO);
    return m ? p.slice(0, m.index) + NOT + p.slice(m.index) : p + NOT;
  }
  function scopeRules(rules) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.selectorText) {
        if (r.selectorText.indexOf(NOT) > -1) continue;
        try { r.selectorText = splitSel(r.selectorText).map(scopePart).join(','); } catch (e) {}
      } else if (r.cssRules && (r.media || r.conditionText !== undefined)) scopeRules(r.cssRules);
    }
  }
  var BT_SHEETS = /hero-libraries\.css|kv-custom-colors\.css|kunversion-frontend-custom\.s3\.amazonaws\.com\/.*\.css|animate\.min\.css/;
  var preSheets = null;
  function isolate() {
    if (!preSheets) { preSheets = []; Array.prototype.forEach.call(document.styleSheets, function (ss) { if (ss.ownerNode) preSheets.push(ss.ownerNode); }); }
    Array.prototype.forEach.call(document.styleSheets, function (ss) {
      var node = ss.ownerNode, href = ss.href || '';
      if (node && preSheets.indexOf(node) < 0 && !/eu-luxury|--eu-/.test(node.textContent || '')) return;
      if (!node || node.__zpDone || href.indexOf(ROOT_CDN) === 0 || /fonts\.googleapis|typekit|maplibre|font-awesome/.test(href)) return;
      if (node.closest && node.closest('.zp-root')) return;
      var rules; try { rules = ss.cssRules; } catch (e) { return; }
      node.__zpDone = true;
      scopeRules(rules);
    });
  }
  function swapThemeSheets() {
    var links = $$('link[rel="stylesheet"]').filter(function (l) { return BT_SHEETS.test(l.href); });
    if (!links.length) return Promise.resolve();
    return new Promise(function (res) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = ROOT_CDN + '/bt-scoped.css';
      l.onload = function () { links.forEach(function (x) { if (!/animate\.min/.test(x.href)) { x.disabled = true; x.media = 'not all'; } }); res(); };
      l.onerror = res;
      links[0].parentNode.insertBefore(l, links[0]);
    });
  }
  function guard() {
    // EU master scripts tag headings with auto-contrast classes and inline !important colors; keep them off the design
    var strip = function (el) {
      if (!el.classList || !el.closest || !el.closest('.zp-root')) return;
      if (el.style && (el.style.getPropertyPriority('color') === 'important' || el.style.getPropertyPriority('font-family') === 'important')) {
        el.style.removeProperty('font-family'); el.style.removeProperty('color');
      }
      Array.prototype.slice.call(el.classList).forEach(function (c) { if (/^eu-luxury-auto-contrast/.test(c)) el.classList.remove(c); });
    };
    var sweep = function () { $$('.zp-root [class*="eu-luxury-auto-contrast"], .zp-root [style*="!important"]').forEach(strip); };
    new MutationObserver(function (muts) {
      var restyle = false;
      muts.forEach(function (m) {
        if (m.type === 'attributes') strip(m.target);
        if (m.addedNodes) Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.tagName === 'STYLE' || n.tagName === 'LINK') restyle = true; });
      });
      if (restyle) setTimeout(isolate, 50);
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    sweep(); setTimeout(sweep, 1000); setTimeout(sweep, 3000);
  }

  /* ------------------------------------------------------------ the IQ page, made ready for BoldTrail */
  var COMMS = store('comms') || [];
  function communities(doc) {
    var out = [], seen = {};
    $$('a[href^="/communities/"]', doc).forEach(function (a) {
      var m = (a.getAttribute('href') || '').match(/^\/communities\/([a-z0-9-]+)\/?$/);
      var name = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (m && name && !seen[m[1]]) { seen[m[1]] = 1; out.push({ slug: m[1], name: name }); }
    });
    return out;
  }
  function cityQS(c) { return 'areas[]=city:' + encodeURIComponent(c).replace(/%20/g, '+'); }
  var BT_PAGES = { '/': '/', '/home-valuation/': '/resources/home-value', '/market-report/': '/resources/market-insights', '/account/': '/login.php',
    '/account/#create': '/login.php', '/privacy-policy/': '/privacy.php', '/terms/': '/terms.php', '/cookie-policy/': '/privacy.php' };
  function link(h) {
    if (!h) return h;
    h = h.replace(/&amp;/g, '&');
    if (BT_PAGES[h]) return BT_PAGES[h];
    var u = h.match(/^\/properties\/?(\?[^#]*)?$/);
    if (u) {
      var p = new URLSearchParams(u[1] || '');
      if (p.get('saved')) return '/login.php';
      var out = '/index.php?advanced=1&rtype=' + (p.get('view') === 'map' || !p.toString() ? 'map' : 'grid');
      var filt = '';
      if (p.get('city')) filt += '&' + cityQS(p.get('city'));
      if (p.get('min')) filt += '&min=' + encodeURIComponent(p.get('min'));
      if (p.get('max')) filt += '&max=' + encodeURIComponent(p.get('max'));
      if (p.get('type') === 'single-family') filt += '&types[]=1';
      return filt ? out + filt : SEARCH;
    }
    if (/^\/property\//.test(h)) return h;
    var m = h.match(/^\/(communities|team)\/([a-z0-9-]+)\/?$/);
    if (m) return '/resources/' + (m[1] === 'team' ? 'team/' : '') + m[2];
    var pg = h.match(/^\/([a-z0-9-]+)\/?$/);
    if (pg) return '/resources/' + (pg[1] === 'home-valuation' ? 'home-value' : pg[1] === 'market-report' ? 'market-insights' : pg[1]);
    return h;
  }
  function fixLinks(scope) {
    $$('a[href]', scope).forEach(function (a) { var h = a.getAttribute('href'), n = link(h); if (n !== h) a.setAttribute('href', n); });
    $$('form', scope).forEach(function (f) {
      if (f.hasAttribute('data-inquiry')) {
        var kind = $('input[name="kind"]', f);
        f.setAttribute('data-zp-form', kind && kind.value ? kind.value : 'inquiry');
        f.removeAttribute('data-inquiry');
        f.setAttribute('action', '/contact.php');
        $$('input[type="hidden"]', f).forEach(function (x) { if ((x.getAttribute('name') || '').indexOf('detail[') !== 0) remove(x); });
      } else if (f.classList.contains('hzs') || f.classList.contains('hzp__search') || f.classList.contains('hzd__search')) {
        f.setAttribute('data-zp-search', '');
      } else if (f.classList.contains('hzinline')) {
        f.setAttribute('action', '/resources/home-value');
      }
      f.removeAttribute('data-account-preview');
    });
    // the type list: every kind of home the MLS search answers (IQ lists only the types in its sample feed)
    $$('select[name="type"]', scope).forEach(function (sel) {
      sel.innerHTML = '<option value="">Any type</option><option value="single-family">Single family home</option>' +
        '<option value="condo-townhome">Condo / townhome</option><option value="multi-family">Multi-family</option><option value="land">Land</option>';
    });
    // the hero's place list: the team's own communities only (IQ's defaults fill it when none are set)
    $$('select[name="city"]', scope).forEach(function (sel) {
      $$('option', sel).forEach(function (o) { var v = o.value || ''; if (v && !COMMS.some(function (c) { return c.name === v; })) remove(o); });
      var first = $$('option', sel).length;
      if (first <= 1) { var lab = sel.closest('label, .hzs__f, div'); if (lab && lab !== sel.form) lab.setAttribute('data-nc-nocities', ''); }
    });
  }
  function stripSamples(scope) {
    // IQ fills the search menu with sample places until the team adds communities: keep only the team's own
    $$('a[href*="/properties/?city="], a[href*="/properties?city="]', scope).forEach(function (a) {
      var m = (a.getAttribute('href') || '').match(/city=([^&#]+)/);
      var c = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
      if (c && !COMMS.some(function (x) { return x.name === c; })) remove(a.closest('li') || a);
    });
    $$('[data-id^="SMP"]', scope).forEach(remove);
    $$('a[href*="/property/SMP"]', scope).forEach(function (a) { remove(a.closest('li') || a); });
    $$('.sample-note', scope).forEach(remove);
  }
  function prepare(doc) {
    var comms = communities(doc);
    COMMS = comms; store('comms', comms);
    var main = $('main#main', doc) || $('main', doc);
    if (!main) return null;
    var featured = $('#featured', main);
    if (featured) { var g = $('.hzgrid', featured); if (g) { g.innerHTML = ''; g.setAttribute('data-nc-listings', ''); } }
    stripSamples(main);
    fixLinks(main);
    var parts = ['header.hzh', '#site-menu', 'footer.hzf'].map(function (s) {
      var el = $(s, doc);
      if (!el) return '';
      $$('section.mfc, script', el).forEach(remove);
      stripSamples(el); fixLinks(el);
      return el.outerHTML;
    });
    var tpls = $$('template#hz-mark, template#mf-emark', doc).map(function (t) { return t.outerHTML; }).join('');
    var shell = parts[0] && parts[2] ? parts[0] + parts[1] + '<!--MAIN-->' + parts[2] + tpls : null;
    var t = $('title', doc);
    var d = $('meta[name="description"]', doc);
    return { main: main.innerHTML, shell: shell, title: t ? t.textContent : '', desc: d ? d.getAttribute('content') : '' };
  }
  function iqPage(p) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, FEED_WAIT);
    return fetch(FEED + encodeURIComponent(p), { credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('feed ' + r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        var out = prepare(new DOMParser().parseFromString(j.html, 'text/html'));
        if (out && out.shell) store('shell', { t: Date.now(), html: out.shell });
        return out;
      }).catch(function (e) { clearTimeout(timer); console.warn('[nc] IQ', e && e.message); return null; });
  }

  /* ------------------------------------------------------------ paint */
  function makeRoot(extra) {
    var root = document.createElement('div');
    root.className = 'zp-root ss-root' + (extra ? ' ' + extra : '');
    return root;
  }
  function siteClasses() {
    ['t-' + TEMPLATE, 'theme-light', 'js'].forEach(function (c) { html.classList.add(c); });
    ['site', 'site--agent', 'site--tpl-' + TEMPLATE].forEach(function (c) { document.body.classList.add(c); });
    new MutationObserver(function () { html.classList.toggle('zp-menu-open', document.body.classList.contains('menu-open')); })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  function runScripts() {
    return ['base.js', 'agent.js', 'res02.js', 'res03.js'].reduce(function (p, f) { return p.then(function () { return loadJS(CDN + '/js/' + f); }); }, Promise.resolve())
      .catch(function (e) { console.warn('[nc] scripts', e); });
  }
  function paint(iq) {
    siteClasses();
    document.body.classList.add('zp-page');
    var root = makeRoot();
    root.id = 'zp-root';
    root.innerHTML = iq.shell.replace('<!--MAIN-->', '<main id="main" tabindex="-1">' + iq.main + '</main>');
    var wrap = $('.page-wrapper') || document.body;
    var foot = $('#footer');
    if (foot && foot.parentNode === wrap) wrap.insertBefore(root, foot); else wrap.appendChild(root);
    if (iq.title) document.title = iq.title;
    if (iq.desc) { var m = $('meta[name="description"]'); if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); } m.setAttribute('content', iq.desc); }
    wire();
    listings(root);
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView(); }, 400); } else window.scrollTo(0, 0);
    return runScripts().then(function () { if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); } });
  }
  function chromeOnly() {
    var kept = store('shell');
    var fresh = !kept || Date.now() - kept.t > 10 * 60 * 1000;
    var shellP = kept && kept.html ? Promise.resolve(kept.html) : iqPage('/').then(function (x) { return x && x.shell; });
    if (fresh && kept) setTimeout(function () { iqPage('/'); }, 2500);
    return Promise.all([shellP, loadJS(ROOT_CDN + '/shared/bt-pages.js').catch(function () {})]).then(function (x) {
      var shell = x[0];
      if (!shell) return;
      siteClasses();
      document.body.classList.add('zp-chrome');
      var parts = shell.split('<!--MAIN-->');
      var wrap = $('.page-wrapper') || document.body;
      var head = makeRoot('zp-head-only zp-fixed');
      head.innerHTML = parts[0];
      wrap.insertBefore(head, wrap.firstChild);
      var fit = function () { html.style.setProperty('--zp-head', head.offsetHeight + 'px'); };
      fit(); setTimeout(fit, 1500); window.addEventListener('resize', fit);
      fixNames();
      var kind = '';
      try {
        if (window.BTPages) kind = window.BTPages.enhance({
          block: function (cls, inner) { var el = makeRoot(cls); el.innerHTML = inner; return el; },
          card: card, gridClass: 'hzgrid',
          pageHead: function (eye, title, sub) {
            return '<section class="pagehead ph2"><div class="wrap ph2__in"><p class="eyebrow">' + eye + '</p><h1 class="pagehead__title">' + title + '</h1>' +
              (sub ? '<p class="pagehead__sub">' + sub + '</p>' : '') + '<div class="btp-band__slot"></div></div></section>';
          },
          phone: PHONE, agentLabel: 'Your agents', agentName: NAMES, agentPhoto: TEAM_PHOTO
        });
      } catch (e) { console.warn('[nc] pages', e); }
      if (kind === 'mapsearch') setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 300);
      else {
        // pages without a page head of their own start under the fixed header
        if (kind !== 'results' && kind !== 'login' && kind !== 'detail') { var sp = document.createElement('div'); sp.className = 'zp-spacer'; head.parentNode.insertBefore(sp, head.nextSibling); }
        var foot = makeRoot('zp-foot-only');
        foot.innerHTML = parts[1];
        var f = $('#footer');
        if (f && f.parentNode === wrap) wrap.insertBefore(foot, f); else wrap.appendChild(foot);
      }
      // BoldTrail's own links to the team-only search
      $$('a[href*="showagent=1"]').forEach(function (a) { if (/rtype=map/.test(a.href) && !/areas|keyword/.test(a.href)) a.setAttribute('href', SEARCH); });
      wire();
      return runScripts();
    });
  }
  // BoldTrail's account name for the team ("Shannon Brandon & Leila Torres Drewes") as the team is really named
  function fixNames() {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, hits = [];
    while ((n = w.nextNode())) if (/Torres Drewes/.test(n.nodeValue)) hits.push(n);
    hits.forEach(function (t) { t.nodeValue = t.nodeValue.replace(BT_NAMES[0], NAMES).replace(BT_NAMES[1], 'Leila Drewes'); });
    if (/Torres Drewes/.test(document.title)) document.title = document.title.replace(BT_NAMES[0], NAMES).replace(BT_NAMES[1], 'Leila Drewes');
  }

  /* ------------------------------------------------------------ live Equity Union listings from BoldTrail's IDX */
  function parseResults(text) {
    var d = new DOMParser().parseFromString(text, 'text/html'), out = [], seen = {};
    $$('.listing-box', d).forEach(function (b) {
      var a = $('a[href*="/property/"]', b);
      if (!a) return;
      var href = a.getAttribute('href');
      if (seen[href]) return; seen[href] = 1;
      var im = $('.listing-box-image', b);
      var img = im ? (im.getAttribute('data-src') || ((im.getAttribute('style') || '').match(/url\(['"]?([^'")]+)/) || [])[1] || '') : '';
      var mob = $('.mobile-listing-address', b), street = '', city = '';
      if (mob) { var parts = mob.textContent.trim().split(','); street = parts.shift().trim(); city = parts.join(',').replace(/\s+/g, ' ').trim(); }
      if (!street) { var ad = $('.address-line', b) || $('.listing-box-address', b); street = ad ? ad.textContent.trim() : ''; }
      var spec = { type: '', size: '', beds: '', baths: '' };
      $$('dt', b).forEach(function (dt) {
        var k = dt.textContent.trim().toLowerCase(), dd = dt.nextElementSibling;
        if (!dd) return;
        var sp = $$('span', dd).map(function (s) { return s.textContent.trim(); });
        var tx = dd.textContent.replace(/\s+/g, ' ').trim();
        if (k === 'type') spec.type = tx;
        if (k === 'size') spec.size = (sp[0] || tx).replace(/[^0-9,]/g, '');
        if (k === 'rooms') { var bb = tx.match(/([\d.]+)\s*Beds?/i), ba = tx.match(/([\d.]+)\s*Baths?/i); spec.beds = bb ? bb[1] : (sp[0] || ''); spec.baths = ba ? ba[1] : (sp[1] || ''); }
      });
      var label = $('.listing-box-image-label', b);
      out.push({ href: href, img: img.replace('/thumbnails/', '/'), thumb: img, price: (($('.listing-box-title h3', b) || {}).textContent || '').replace(/\s+/g, '').trim(),
        street: street, city: city.replace(/,\s*CA.*$/, ''), type: spec.type, sqft: spec.size, beds: spec.beds, baths: spec.baths,
        label: label ? label.textContent.replace(/\s+/g, ' ').trim() : '' });
    });
    return out;
  }
  function card(l) {
    var facts = [l.beds ? l.beds + ' bd' : '', l.baths ? l.baths + ' ba' : '', l.sqft ? l.sqft + ' sq ft' : ''].filter(Boolean).join(' · ');
    return '<li class="lc"><a class="lc__link" href="' + esc(l.href) + '"><span class="lc__img">' +
      (l.img ? '<img src="' + esc(l.img) + '" alt="' + esc(l.street + ', ' + l.city) + '" width="720" height="480" loading="lazy" decoding="async"' +
        (l.thumb && l.thumb !== l.img ? ' data-fallback="' + esc(l.thumb) + '" onerror="this.onerror=null;this.src=this.dataset.fallback"' : '') + '>' : '') +
      '<span class="lc__tag">' + esc(/pending|contingent/i.test(l.label) ? l.label : 'For sale') + '</span></span><span class="lc__body"><span class="lc__price">' + esc(l.price) +
      '</span><span class="lc__addr">' + esc(l.street) + '</span><span class="lc__city">' + esc(l.city + (l.type ? ' · ' + l.type : '')) +
      '</span>' + (facts ? '<span class="lc__facts">' + esc(facts) + '</span>' : '') + '</span></a></li>';
  }
  function listings(root) {
    var grid = $('[data-nc-listings]', root);
    if (!grid) return;
    var sec = grid.closest('section');
    var lede = sec && $('.hz-lede', sec);
    if (lede) lede.textContent = 'Homes for sale from Equity Union, the brokerage behind ' + TEAM + ', straight from the MLS.';
    fetch(GRID, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(parseResults).then(function (list) {
      if (!list.length) { if (sec) sec.hidden = true; return; }
      grid.innerHTML = list.slice(0, 6).map(card).join('');
      grid.classList.add('is-in');
      $$('.lc', grid).forEach(function (li) { li.classList.add('is-in'); });
    }).catch(function () { if (sec) sec.hidden = true; });
  }

  /* ------------------------------------------------------------ forms: searches go to BoldTrail, every inquiry and RSVP lands in the CRM */
  var wired = false;
  function wire() {
    if (wired) return; wired = true;
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f || !f.matches) return;
      if (f.matches('form[data-zp-form]')) { e.preventDefault(); e.stopImmediatePropagation(); lead(f); }
      else if (f.matches('form[data-zp-search]')) { e.preventDefault(); e.stopImmediatePropagation(); location.href = searchURL(f); }
    }, true);
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.zp !== 'h') return;
      $$('.zp-form-frame').forEach(function (fr) { if (fr.contentWindow === e.source) fr.style.height = Math.max(440, e.data.h + 10) + 'px'; });
    });
  }
  function searchURL(f) {
    var v = function (n) { return f.elements[n] ? (f.elements[n].value || '').trim() : ''; };
    if (v('q')) return '/index.php?advanced=1&rtype=map&area_keyword=' + encodeURIComponent(v('q'));
    var u = '';
    if (v('city')) u += '&' + cityQS(v('city'));
    if (v('type') === 'single-family') u += '&types[]=1';
    else if (v('type') === 'condo-townhome') u += '&types[]=2&types[]=31';
    else if (v('type') === 'multi-family') u += '&types[]=3';
    else if (v('type') === 'land') u += '&types[]=5';
    if (v('max')) u += '&max=' + encodeURIComponent(v('max'));
    if (v('beds')) u += '&beds=' + encodeURIComponent(v('beds'));
    return u ? '/index.php?advanced=1&rtype=map' + u : SEARCH;
  }
  var KINDS = { contact: 'Website inquiry', valuation: 'Home valuation request', alerts: 'Listing alert request', guide: 'Guide request', community: 'Community question' };
  function lead(f) {
    if (f.checkValidity && !f.checkValidity()) { if (f.reportValidity) f.reportValidity(); return; }
    var v = {}, notes = [];
    $$('input,select,textarea', f).forEach(function (el) {
      if (!el.name || el.name === 'website' || ((el.type === 'radio' || el.type === 'checkbox') && !el.checked)) return;
      var val = (el.value || '').trim();
      if (!val) return;
      var m = el.name.match(/^detail\[(.+)\]$/);
      if (m) notes.push(m[1] + ': ' + val); else v[el.name] = val;
    });
    var isRsvp = !!$('[name="detail[Event]"]', f);
    var head = (isRsvp ? 'Event RSVP' : (KINDS[f.getAttribute('data-zp-form')] || 'Website inquiry')) + ' (from ' + location.pathname + ')';
    openLeadDialog({
      rsvp: isRsvp, name: v.name || '', email: v.email || '', phone: v.phone || '',
      comments: [head, v.name ? 'Name: ' + v.name : ''].concat(notes).concat(v.message ? ['', v.message] : []).filter(function (x, i) { return x || i > 1; }).join('\n')
    });
  }
  function openLeadDialog(d) {
    var ov = document.createElement('div');
    ov.className = 'zp-dialog';
    ov.innerHTML = '<div class="zp-dialog__box" role="dialog" aria-modal="true" aria-label="Send your message"><button class="zp-dialog__x" aria-label="Close">&times;</button>' +
      '<h3 class="zp-dialog__t">' + (d.rsvp ? 'Confirm your RSVP' : 'Almost done') + '</h3><p class="zp-dialog__p">Check your details below and press the button to send them to Shannon and Leila.</p>' +
      '<iframe class="zp-form-frame" title="Contact form" src="/contact.php"></iframe></div>';
    document.body.appendChild(ov);
    html.classList.add('zp-noscroll');
    function close() { ov.remove(); html.classList.remove('zp-noscroll'); }
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.classList.contains('zp-dialog__x')) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    var fr = $('iframe', ov);
    fr.addEventListener('load', function () {
      try {
        var doc = fr.contentDocument; if (!doc) return;
        var set = function (sels, val) {
          if (!val) return false;
          for (var i = 0; i < sels.length; i++) {
            var el = doc.querySelector(sels[i]);
            if (el) { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
          }
          return false;
        };
        var parts = d.name.split(' ');
        var hasFirst = set(['input[name*="first" i]', 'input[id*="first" i]'], parts[0]);
        if (hasFirst) set(['input[name*="last" i]', 'input[id*="last" i]'], parts.slice(1).join(' '));
        else set(['input[name="name"]', 'input[name*="name" i]:not([name*="last" i])'], d.name);
        set(['input[type="email"]', 'input[name*="email" i]'], d.email);
        set(['input[type="tel"]', 'input[name*="phone" i]'], d.phone);
        set(['textarea'], d.comments);
      } catch (err) { console.warn('[nc] prefill', err); }
    });
  }
  function embedMode() {
    html.classList.add('zp-embed');
    function run() {
      var form = $$('form').filter(function (f) { return $('input[type="email"],input[name*="email"]', f) && f.offsetParent !== null; })[0] || $$('form').filter(function (f) { return $('textarea', f); })[0];
      if (!form) return;
      var el = form;
      while (el && el !== document.body) {
        Array.prototype.forEach.call(el.parentNode.children, function (sib) { if (sib !== el && !/^(SCRIPT|STYLE|LINK)$/.test(sib.tagName)) sib.classList.add('zp-embed-hide'); });
        el = el.parentNode;
      }
      var st = document.createElement('style');
      st.textContent = 'html.zp-embed .zp-embed-hide{display:none!important}html.zp-embed body{padding:0!important;margin:0!important;background:#fff!important}' +
        'html.zp-embed .container,html.zp-embed .main-wrapper{max-width:100%!important;width:100%!important;padding:0 6px!important;margin:0!important}';
      document.head.appendChild(st);
      var post = function () { parent.postMessage({ zp: 'h', h: form.getBoundingClientRect().height + form.getBoundingClientRect().top + window.scrollY }, location.origin); };
      post(); setInterval(post, 800);
      form.setAttribute('target', '_self');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }

  /* ------------------------------------------------------------ start */
  function start() {
    guard();
    isolate();
    setTimeout(isolate, 1500); window.addEventListener('load', function () { isolate(); setTimeout(isolate, 2500); });
    var fromIQ = IQ_PATH ? iqPage(IQ_PATH) : null;
    Promise.all([swapThemeSheets(), cssReady, fromIQ]).then(function (x) {
      var iq = x[2];
      if (iq && iq.shell) return paint(iq);
      return chromeOnly();
    }).catch(function (e) { console.error('[nc]', e); }).then(done, done);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
