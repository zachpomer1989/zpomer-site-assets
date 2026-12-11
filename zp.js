/*! Zach Pomer site runtime for BoldTrail (zpomer.equityunion.com): the Luxury Editorial design over BoldTrail's IDX */
(function () {
  'use strict';
  if (window.__zpLoaded) return;
  window.__zpLoaded = true;

  var me = document.currentScript || (function () { var s = document.querySelectorAll('script[src*="zp.js"]'); return s[s.length - 1]; })();
  var CDN = me.src.split('?')[0].replace(/\/[^\/]*$/, '');
  var html = document.documentElement;
  var AGENT = 'Zach';                 // first name, as the design uses it
  var BROKERAGE = 'Equity Union';     // shown when the agent has no listings of their own
  var PHONE = '818.380.5208';         // the agent's number, shown in place of the one on their BoldTrail profile
  var OLD_PHONES = ['7608237388'];    // BoldTrail profile numbers to replace on BoldTrail's own pages
  var FULL_NAME = 'Zach Pomer';
  var REGION = 'San Fernando Valley';
  // The agent's IQ website (Equity Union IQ / New Standard Studio): every page is read from it, so profile changes
  // (communities, awards, biography, headline, sections, pages) show here. The bundled pages are the fallback.
  var FEED = 'https://iq.equityunion.com/_mf/site-feed?template=luxury-01&host=' + encodeURIComponent(location.hostname) + '&path=';
  var FEED_WAIT = 4000;
  // The agent's communities: as last read from IQ (kept in this browser), else as built.
  var COMMS = [['westlake-village', 'Westlake Village'], ['calabasas', 'Calabasas'], ['woodland-hills', 'Woodland Hills'], ['tarzana', 'Tarzana'], ['encino', 'Encino'], ['sherman-oaks', 'Sherman Oaks']]
    .map(function (c) { return { slug: c[0], name: c[1] }; });
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('zp-iq:' + k) || 'null'); localStorage.setItem('zp-iq:' + k, JSON.stringify(v)); } catch (e) { return null; } }
  var AREAS, AREA_KEYS, SEARCH, GRID, COMMUNITY_SLUGS;
  function areaQS(keys) { return keys.map(function (k) { return 'areas[]=' + encodeURIComponent(k).replace(/%20/g, '+'); }).join('&'); }
  function setAreas(list) {
    if (list && list.length) COMMS = list;
    AREAS = COMMS.map(function (c) { return c.name; });
    AREA_KEYS = AREAS.map(function (a) { return 'city:' + a; });
    SEARCH = '/index.php?advanced=1&rtype=map&' + areaQS(AREA_KEYS);
    GRID = SEARCH.replace('rtype=map', 'rtype=grid');
    COMMUNITY_SLUGS = {};
    COMMS.forEach(function (c) { COMMUNITY_SLUGS[c.slug] = c.name; });
  }
  setAreas(store('areas'));
  var FAILSAFE = setTimeout(function () { html.classList.add('zp-failsafe'); }, 6000);

  /* ------------------------------------------------------------ routing */
  var PAGES = {
    '/': 'home', '/about': 'about', '/buying': 'buying', '/selling': 'selling', '/contact': 'contact', '/communities': 'communities',
    '/home-value': 'home-valuation', '/open-houses': 'open-houses', '/listing-alerts': 'listing-alerts', '/market-insights': 'market-report',
    '/mortgage-calculator': 'mortgage-calculator', '/55-plus': '55-plus', '/featured-listings': 'featured-listings'
  };
  var TITLES = {
    home: 'Zach Pomer | San Fernando Valley Real Estate', about: 'About Zach', buying: 'Buying a home', selling: 'Selling your home',
    contact: 'Contact', communities: 'Communities', 'home-valuation': 'What is your home worth?', 'open-houses': 'Open houses',
    'listing-alerts': 'Listing alerts', 'market-report': 'Market report', 'mortgage-calculator': 'Mortgage calculator',
    '55-plus': 'Selling a longtime home', 'featured-listings': 'Featured residences'
  };
  var REDIRECTS = {
    '/properties': SEARCH, '/search': SEARCH, '/account': '/login.php', '/privacy-policy': '/privacy.php', '/terms': '/terms.php',
    '/cookie-policy': '/privacy.php', '/about-us': '/resources/about', '/contact-us': '/resources/contact'
  };

  var path = decodeURIComponent(location.pathname).replace(/\/+$/, '').toLowerCase() || '/';
  // BoldTrail serves custom pages at /resources/<slug> (200); a bare /<slug> is its 404 page, so send it on
  var oldGuide = path.match(/^\/communities\/([a-z0-9-]+)$/);
  if (oldGuide) { location.replace('/resources/' + oldGuide[1] + location.hash); return; }
  if ((PAGES[path] || COMMUNITY_SLUGS[path.slice(1)]) && path !== '/' && !/^\/resources\//.test(path)) { location.replace('/resources' + path + location.search + location.hash); return; }
  var IN_RESOURCES = /^\/resources\//.test(path);
  path = path.replace(/^\/resources(?=\/)/, '');
  var bodyId = document.body ? document.body.id : '';
  if (path === '/index.php' && bodyId === 'home-bodycontent' && !location.search) path = '/';
  if (window.top !== window.self && /^\/(contact\.php)/.test(location.pathname)) { embedMode(); return; }
  if (REDIRECTS[path]) { location.replace(REDIRECTS[path]); return; }
  var NOT_FOUND = bodyId === 'not-found-bodycontent';

  /* ------------------------------------------------------------ utils */
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(u, type) {
    return fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return type === 'json' ? r.json() : r.text(); });
  }
  var tplCache = {};
  function tpl(name) {
    if (!tplCache[name]) tplCache[name] = get(CDN + '/pages/' + name + '.html').then(function (t) { return t.split('{{CDN}}').join(CDN); });
    return tplCache[name];
  }
  function loadCSS(href, before) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
    document.head.appendChild(l);
    return new Promise(function (res) { l.onload = res; l.onerror = res; });
  }
  var scripts = {};
  function loadJS(src) {
    if (!scripts[src]) scripts[src] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    return scripts[src];
  }
  function done() { clearTimeout(FAILSAFE); html.classList.remove('zp-loading'); }
  function titleCase(slug) { return slug.split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '); }
  function onView(els, fn) {
    if (!('IntersectionObserver' in window)) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }); }, { rootMargin: '300px 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ------------------------------------------------------------ assets */
  var cssReady = Promise.all([loadCSS(CDN + '/zp.css'), loadCSS(CDN + '/site.css')]);
  loadCSS('https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Jost:wght@300;400;500&display=swap');
  loadCSS('https://use.typekit.net/nbp2ypd.css');

  /* ------------------------------------------------------------ keep BoldTrail's theme CSS out of the design
     Readable sheets are rewritten in place; the cross-origin theme sheets are swapped for a pre-scoped copy. */
  var NOT = ':not(:where(.ss-root,.ss-root *))';
  var PSEUDO = /(::?(before|after|placeholder|selection|first-line|first-letter|marker|-webkit-[a-z-]+|-moz-[a-z-]+|-ms-[a-z-]+))+\s*$/i;
  function splitSel(sel) {
    var parts = [], depth = 0, cur = '';
    for (var i = 0; i < sel.length; i++) {
      var ch = sel[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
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
      } else if (r.cssRules && (r.media || r.conditionText !== undefined)) {
        scopeRules(r.cssRules);
      }
    }
  }
  var BT_SHEETS = /hero-libraries\.css|kv-custom-colors\.css|kunversion-frontend-custom\.s3\.amazonaws\.com\/.*\.css/;
  var preSheets = null;
  function isolate() {
    if (!preSheets) { preSheets = []; Array.prototype.forEach.call(document.styleSheets, function (ss) { if (ss.ownerNode) preSheets.push(ss.ownerNode); }); }
    Array.prototype.forEach.call(document.styleSheets, function (ss) {
      var node = ss.ownerNode, href = ss.href || '';
      if (node && preSheets.indexOf(node) < 0 && !/eu-luxury|--eu-/.test(node.textContent || '')) return;
      if (!node || node.__zpDone || href.indexOf(CDN) === 0 || /fonts\.googleapis|typekit|maplibre|font-awesome/.test(href)) return;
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
      l.rel = 'stylesheet'; l.href = CDN + '/bt-scoped.css';
      l.onload = function () { links.forEach(function (x) { x.disabled = true; x.media = 'not all'; }); res(); };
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
        m.addedNodes && Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.tagName === 'STYLE' || n.tagName === 'LINK') restyle = true; });
      });
      if (restyle) setTimeout(isolate, 50);
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    sweep(); setTimeout(sweep, 1000); setTimeout(sweep, 3000);
  }

  /* ------------------------------------------------------------ main */
  function resolvePage() {
    if (PAGES[path]) return { key: PAGES[path] };
    var slug = path.slice(1);
    if (COMMUNITY_SLUGS[slug]) return { key: 'communities__' + slug, community: COMMUNITY_SLUGS[slug] };
    // a community added in IQ since this browser last looked: IQ decides whether it exists
    if (IN_RESOURCES && /^[a-z0-9-]{2,60}$/.test(slug)) return { key: 'communities__' + slug, community: titleCase(slug), maybe: true };
    return null;
  }

  function start() {
    guard();
    isolate();
    setTimeout(isolate, 1500); window.addEventListener('load', function () { isolate(); setTimeout(isolate, 2500); });
    var pg = resolvePage();
    var fromIQ = pg ? iqPage(pg.key) : null;
    Promise.all([swapThemeSheets(), cssReady]).then(function () {
      return pg ? render(pg, fromIQ) : chromeOnly();
    }).catch(function (e) { console.error('[zp]', e); done(); });
  }

  function makeRoot(extra) {
    var root = document.createElement('div');
    root.id = 'zp-root';
    root.className = 'zp-root ss-root' + (extra ? ' ' + extra : '');
    return root;
  }
  function siteClasses() {
    ['t-luxury-01', 'theme-dark', 'js'].forEach(function (c) { html.classList.add(c); });
    ['site', 'site--agent', 'site--tpl-luxury-01'].forEach(function (c) { document.body.classList.add(c); });
    // the menu locks page scroll through body.menu-open; mirror it on <html> for BoldTrail's layout
    new MutationObserver(function () { html.classList.toggle('zp-menu-open', document.body.classList.contains('menu-open')); })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  function runScripts() {
    return loadJS(CDN + '/js/base.js').then(function () { return loadJS(CDN + '/js/agent.js'); }).then(function () { return loadJS(CDN + '/js/luxury.js'); })
      .catch(function (e) { console.warn('[zp] scripts', e); });
  }

  /* ------------------------------------------------------------ the page from IQ
     Resolves to {main, shell, communities, title} or null (no answer in FEED_WAIT, or no such page). */
  function iqPath(key) { return key === 'home' ? '/' : key.indexOf('communities__') === 0 ? '/communities/' + key.slice(13) + '/' : '/' + key + '/'; }
  function iqPage(key) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, FEED_WAIT);
    var lib = loadJS(CDN + '/iq.js');
    var tplKey = key.indexOf('communities__') === 0 ? 'communities__encino' : key === 'home' ? 'home' : null;
    var tplRe = key === 'home' ? /<section[^>]*class="ox[\s"][\s\S]*?<\/section>/ : /<section[^>]*gd__mk[\s\S]*?<\/section>/;
    var mk = tplKey ? tpl(tplKey).then(function (t) { var m = t.match(tplRe); return m ? m[0] : ''; }).catch(function () { return ''; }) : Promise.resolve('');
    var res = fetch(FEED + encodeURIComponent(iqPath(key)), { credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('feed ' + r.status); return r.json(); });
    return Promise.all([res, lib, mk]).then(function (x) {
      clearTimeout(timer);
      var doc = new DOMParser().parseFromString(x[0].html, 'text/html');
      var out = window.ZPIQ.prepare(doc, { key: key, name: FULL_NAME, first: AGENT, region: REGION, mkTemplate: key === 'home' ? '' : x[2], mkTemplateName: 'Encino', offeringsTemplate: key === 'home' ? x[2] : '' });
      if (!out || !out.main) return null;
      if (out.communities.length) { store('areas', out.communities); setAreas(out.communities); }
      if (out.shell) store('shell', { t: Date.now(), html: out.shell });
      return out;
    }).catch(function (e) { clearTimeout(timer); console.warn('[zp] IQ', e && e.message); return null; });
  }

  function render(pg, fromIQ) {
    return Promise.resolve(fromIQ).then(function (iq) {
      if (!iq && pg.maybe) return null; // not a community after all: BoldTrail's own page
      if (iq) {
        var gd = /data-zp-community="([^"]*)"/.exec(iq.main);
        if (gd && pg.community) pg.community = gd[1].replace(/&amp;/g, '&');
        return [iq.shell ? Promise.resolve(iq.shell) : tpl('_shell'), iq.main];
      }
      return [tpl('_shell'), tpl(pg.key)];
    }).then(function (src) {
      if (!src) return chromeOnly();
      return Promise.all(src).then(function (t) { return paint(pg, t); });
    });
  }

  function paint(pg, t) {
    return Promise.resolve(t).then(function (t) {
      siteClasses();
      document.body.classList.add('zp-page');
      var root = makeRoot();
      root.innerHTML = t[0].replace('<!--MAIN-->', '<main id="main" tabindex="-1">' + t[1] + '</main>');
      var wrap = $('.page-wrapper') || document.body;
      var foot = $('#footer');
      if (foot && foot.parentNode === wrap) wrap.insertBefore(root, foot); else wrap.appendChild(root);
      document.title = pg.community ? pg.community + ' | Community guide | Zach Pomer' : (pg.key === 'home' ? TITLES.home : TITLES[pg.key] + ' | Zach Pomer');
      if (NOT_FOUND && history.replaceState) history.replaceState(null, '', location.href);
      wire(root);
      var qf = $('.qs__form', root);
      if (qf) qf.insertAdjacentHTML('afterend', '<div class="zpx-qsfind"><p class="lab">Or search by address</p>' + findForm('Street address, ZIP or MLS#') + '</div>');
      live(root, pg);
      window.scrollTo(0, 0);
      return runScripts();
    }).then(done);
  }

  function chromeOnly() {
    // the menu as IQ last drew it (so a new community is in it on BoldTrail's own pages too); refreshed now and then
    var kept = store('shell');
    if (!kept || Date.now() - kept.t > 10 * 60 * 1000) setTimeout(function () { iqPage('home'); }, 2500);
    return (kept && kept.html ? Promise.resolve(kept.html) : tpl('_shell')).then(function (shell) {
      siteClasses();
      document.body.classList.add('zp-chrome');
      var parts = shell.split('<!--MAIN-->');
      var wrap = $('.page-wrapper') || document.body;
      var head = makeRoot('zp-head-only');
      head.innerHTML = parts[0];
      wrap.insertBefore(head, wrap.firstChild);
      var mapPage = /rtype=map/.test(location.search) || document.getElementById('listings-map');
      if (mapPage) {
        head.classList.add('zp-fixed');
        // BoldTrail positions the map under its own (taller) header; pin it under ours instead
        var fit = function () { html.style.setProperty('--zp-head', head.offsetHeight + 'px'); };
        fit(); setTimeout(fit, 1500); window.addEventListener('resize', fit);
        setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 300);
      } else {
        var foot = makeRoot('zp-foot-only');
        foot.id = 'zp-root-foot';
        foot.innerHTML = parts[1];
        var f = $('#footer');
        if (f && f.parentNode === wrap) wrap.insertBefore(foot, f); else wrap.appendChild(foot);
      }
      document.body.classList.add('is-scrolled-solid');
      try { enhanceBT(head); } catch (e) { console.warn('[zp] enhance', e); }
      wire(head);
      return runScripts();
    }).then(done);
  }

  /* ------------------------------------------------------------ BoldTrail's own pages, dressed in the design
     BoldTrail's elements are moved, never rebuilt, so their own scripts (save, showing requests, alerts) keep working. */
  function zpBlock(cls, inner) {
    var el = document.createElement('div');
    el.className = 'zp-root ss-root zpx ' + cls;
    el.innerHTML = inner;
    return el;
  }
  function findForm(ph) {
    return '<form class="zpx-find" role="search" action="/index.php" method="get"><input type="hidden" name="advanced" value="1">' +
      '<input type="hidden" name="rtype" value="map"><label class="zpx-find__l"><span class="sr">Search</span>' +
      '<input class="zpx-find__i" type="search" name="area_keyword" placeholder="' + esc(ph || 'Address, city, ZIP or MLS#') + '" autocomplete="off" required></label>' +
      '<button class="zpx-find__b" type="submit">Search</button></form>';
  }
  function fixPhones() {
    var digits = function (x) { return String(x || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); };
    var tel = 'tel:+1' + digits(PHONE);
    $$('a[href^="tel:"]').forEach(function (a) {
      if (OLD_PHONES.indexOf(digits(a.getAttribute('href'))) < 0) return;
      a.setAttribute('href', tel);
      if (OLD_PHONES.indexOf(digits(a.textContent)) > -1) a.textContent = PHONE;
    });
    var re = /\(?\d{3}\)?[-. ]?\d{3}[-. ]\d{4}/g;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n; while ((n = walker.nextNode())) {
      if (!/\d{3}[-. ]\d{4}/.test(n.nodeValue)) continue;
      n.nodeValue = n.nodeValue.replace(re, function (m) { return OLD_PHONES.indexOf(digits(m)) > -1 ? PHONE : m; });
    }
  }
  function enhanceBT(head) {
    var b = document.body;
    try { fixPhones(); setTimeout(fixPhones, 2500); } catch (e) {}
    if ($('#listing-grid-rows') && !$('#listings-map')) { b.classList.add('zp-results'); enhanceResults(); }
    else if ($('#listings-map')) { b.classList.add('zp-mapsearch'); enhanceMap(); }
    else if ($('.main-wrapper.details-page')) { b.classList.add('zp-detail'); enhanceDetail(); }
    else if ($('.main-wrapper.login')) { b.classList.add('zp-login'); enhanceLogin(); }
  }
  function enhanceResults() {
    var title = $('.main-wrapper .content-title');
    var n = title && $('.results-count', title);
    var strongs = title ? $$('h5 > strong', title) : [];
    var where = strongs[1] ? strongs[1].textContent.trim() : '';
    var types = strongs[2] ? strongs[2].textContent.replace(/\s+/g, ' ').trim() : '';
    var count = n ? n.textContent.trim() : '';
    var head = title ? $('h5', title).textContent.replace(/\s+/g, ' ').trim() : '';
    var one = count === '1';
    var heading = count && where && strongs.length >= 3 ? esc(count) + (one ? ' home' : ' homes') + ' in <em>' + esc(where) + '</em>'
      : count && where ? esc(count) + (one ? ' result' : ' results') + ' for <em>' + esc(where.toLowerCase()) + '</em>' : esc(head || 'Homes for sale');
    var band = zpBlock('zpx-band', '<div class="wrap"><p class="lab">Property search</p><h1 class="zpx-t">' + heading + '</h1>' +
      (types ? '<p class="zpx-sub">' + esc(types) + '</p>' : '') + findForm() + '<div class="zpx-acts"></div></div>');
    var acts = $('.zpx-acts', band);
    if (title) $$('a.btn, button.saveSearchButton', title).forEach(function (x) { x.className = 'zpx-btn ' + (x.classList.contains('saveSearchButton') ? 'saveSearchButton' : ''); acts.appendChild(x); });
    var mw = $('.main-wrapper');
    mw.parentNode.insertBefore(band, mw);
    // the sidebar: its links become one row of tiles, its averages a row of figures
    var side = $('.inner-main-content .col-lg-3');
    if (side) {
      var hs = $$('h5', side);
      var links = $$('.nav-pills a.nav-link', side);
      var area = zpBlock('zpx-area', '<div class="tone-light zpx-area__in"><div class="wrap">' +
        (links.length ? '<p class="lab">' + esc(hs[0] ? hs[0].textContent.trim() : 'All listings') + '</p><nav class="zpx-links" aria-label="Listing filters"></nav>' : '') +
        '<dl class="zpx-kpis"></dl></div></div>');
      var nav = $('.zpx-links', area);
      links.forEach(function (a) {
        var t = a.textContent.replace(/\s+/g, ' ').trim(), m = t.match(/^(.*?):\s*([\d,]+)$/);
        a.className = 'zpx-link' + (a.closest('.market-report-link') ? ' market-report-link' : '');
        a.innerHTML = m ? '<b>' + esc(m[2]) + '</b><span>' + esc(m[1]) + '</span>' : '<b aria-hidden="true">→</b><span>' + esc(t) + '</span>';
        nav.appendChild(a);
      });
      var dl = $('.zpx-kpis', area);
      $$('.col-avg-text', side).forEach(function (p) {
        var t = p.textContent.replace(/\s+/g, ' ').trim();
        var m = t.match(/^Average (.*?) in (.*?):\s*(\S+)\s*County Average:\s*(\S+)/i);
        if (!m) return;
        var lab = m[1].replace('per/ft2', 'per sq ft').replace(/^Walkscore$/i, 'Walk Score');
        dl.insertAdjacentHTML('beforeend', '<div><dt>' + esc(m[2]) + ' · average ' + esc(lab.toLowerCase()) + '</dt><dd>' + esc(m[3]) + '</dd><dd class="zpx-cmp">County ' + esc(m[4]) + '</dd></div>');
      });
      if (!dl.children.length) dl.remove();
      var bar = $('#search-actions') || $('.inner-main-content');
      bar.parentNode.insertBefore(area, bar);
      side.remove();
    }
    // the same home often arrives from more than one MLS; show it once
    var seen = {};
    $$('#listing-grid-rows > div').forEach(function (cell) {
      var b = $('.listing-box', cell); if (!b) return;
      var key = (($('.mobile-listing-address', b) || b).textContent + '|' + (($('.listing-box-title h3', b) || {}).textContent || '')).replace(/\s+/g, ' ').trim().toLowerCase();
      if (seen[key]) cell.style.display = 'none'; else seen[key] = 1;
    });
  }
  function enhanceMap() {
    var col = $('#scrolling-column');
    if (!col) return;
    var bar = zpBlock('zpx-mapfind', findForm());
    col.insertBefore(bar, col.firstChild);
  }
  function enhanceDetail() {
    var detail = $('.listing-detail');
    if (!detail) return;
    var side = detail.parentNode && $$(':scope > .col-lg-3', detail.parentNode)[0];
    var thumbs = $('#owl-thumbs', detail) || $('.gallery', detail);
    // Save, Ask, Showing, Alerts under the photos
    var picks = ['a.saveListing', 'a.ask-question', 'a.showing-request', '#email_alerts_login'];
    var acts = zpBlock('zpd-acts', '');
    picks.forEach(function (sel) { var a = side && $(sel, side); if (a) { a.classList.add('zpd-act'); acts.appendChild(a); } });
    if (thumbs && acts.children.length) thumbs.parentNode.insertBefore(acts, thumbs.nextSibling);
    // the agent, larger, under the details
    var agentCard = side && $('.listing-small', side);
    if (agentCard) {
      var img = $('.lazy-img', agentCard), name = $('h3', agentCard), role = $('.listing-small-content > span', agentCard), tel = $('a[href^="tel:"]', agentCard), prof = $('h3 a', agentCard);
      var agent = zpBlock('zpd-agent', '<div class="zpd-agent__in"><div class="zpd-agent__img">' +
        (img ? '<img src="' + esc(img.getAttribute('data-src')) + '" alt="' + esc(name ? name.textContent.trim() : '') + '" loading="lazy">' : '') +
        '</div><div class="zpd-agent__txt"><p class="lab">Your agent</p><p class="zpd-agent__n">' + esc(name ? name.textContent.trim() : '') + '</p>' +
        (role ? '<p class="zpd-agent__r">' + esc(role.textContent.trim()) + '</p>' : '') +
        '<p class="zpd-agent__c"><a href="tel:+1' + PHONE.replace(/\D/g, '') + '">' + esc(PHONE) + '</a></p>' +
        '<p class="zpd-agent__go"><button type="button" class="bt zpd-ask">Ask a question</button>' + (prof ? '<a class="lnk" href="' + esc(prof.getAttribute('href')) + '">Agent profile</a>' : '') + '</p></div></div>');
      var ask = $('.zpd-ask', agent);
      ask.addEventListener('click', function () { var q = $('a.ask-question'); if (q) q.click(); });
      var desc = $('.col-lg-7.overview', detail);
      var row = desc ? desc.closest('.row') : null;
      if (row && row.parentNode === detail) detail.insertBefore(agent, row.nextSibling); else detail.appendChild(agent);
    }
    if (side) side.style.display = 'none';
    detail.classList.add('zpd-full');
    // "Property vs average": the market-report figures instead of bar graphs
    var vh = $$('h2', detail).filter(function (h) { return /Property vs/i.test(h.textContent); })[0];
    var val = vh && vh.nextElementSibling && vh.nextElementSibling.classList.contains('valuation') ? vh.nextElementSibling : null;
    if (val) {
      var items = $$('.valuation-item', val).map(function (it) {
        var key = ($('.valuation-item-key', it) || {}).textContent || '';
        var avg = (($('.avg-bargraph-amt', it) || {}).textContent || '').replace(/^\s*AVG\s*/i, '').trim();
        var me = (($('.avg-bargraph-inset', it) || {}).textContent || '').trim();
        return { k: key.trim(), avg: avg, me: me };
      }).filter(function (x) { return x.k && x.me; });
      if (items.length) {
        var area = vh.textContent.replace(/^\s*Property vs\s*/i, '').trim();
        var cmp = zpBlock('zpd-cmp', '<div class="tone-light zpd-cmp__in"><p class="lab">This home vs the area</p><h2 class="zpd-cmp__t">' + esc(area.replace(/^(.*?) in (.*)$/, '$1 in $2')) + '</h2>' +
          '<dl class="zpx-kpis">' + items.map(function (x) {
            return '<div><dt>This home · ' + esc(x.k.toLowerCase()) + '</dt><dd>' + esc(x.me) + '</dd><dd class="zpx-cmp">Area average ' + esc(x.avg) + '</dd></div>';
          }).join('') + '</dl></div>');
        vh.parentNode.insertBefore(cmp, vh);
        vh.remove(); val.remove();
      }
    }
    // the photo carousel measured itself before the page widened: have it measure again
    var refreshOwl = function () { try { if (window.jQuery) window.jQuery('.gallery.owl-carousel, #owl-thumbs').trigger('refresh.owl.carousel'); } catch (e) {} };
    window.addEventListener('load', function () { refreshOwl(); setTimeout(refreshOwl, 600); });
    setTimeout(refreshOwl, 1500); setTimeout(refreshOwl, 4000);
    // Similar properties (BoldTrail loads them after the page): the design's listing cards, three across
    var simTries = 0;
    (function similar() {
      var simWrap = $('.details-page .listings.container');
      if (!simWrap) return;
      if (!$('.listing-box', simWrap)) { if (++simTries < 30) setTimeout(similar, 500); return; }
      var parsed = parseResults('<div>' + simWrap.innerHTML + '</div>');
      if (parsed.list.length) {
        var sim = zpBlock('zpd-similar', '<div class="tone-light zpd-similar__in"><div class="wrap"><p class="lab">Available properties</p>' +
          '<h2 class="sh__t">Similar <em>properties</em></h2><ul class="gd__grid zpd-similar__grid" role="list">' +
          parsed.list.slice(0, 6).map(function (l) { return card(l); }).join('') + '</ul></div></div>');
        simWrap.parentNode.insertBefore(sim, simWrap);
        simWrap.style.display = 'none';
      }
    })();
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60);
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 800);
  }
  function enhanceLogin() {
    var box = $('#login .container');
    if (!box) return;
    var intro = zpBlock('zpl-intro', '<div class="wrap"><p class="lab">My account</p><h1 class="zpx-t">Your search, <em>saved</em></h1>' +
      '<p class="zpx-sub">Save homes and searches, and get new listings by email as soon as they come up.</p></div>');
    var login = $('#login');
    login.parentNode.insertBefore(intro, login);
  }

  /* ------------------------------------------------------------ forms and search */
  function wire(root) {
    // inquiry forms -> BoldTrail's own contact form (in a dialog), so every lead lands in the CRM
    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (!f || !f.matches) return;
      if (f.matches('form[data-zp-form]')) { e.preventDefault(); e.stopImmediatePropagation(); lead(f); }
      else if (f.matches('form.qs__form')) { e.preventDefault(); e.stopImmediatePropagation(); location.href = searchURL(f); }
      else if (f.matches('form.mks')) {
        e.preventDefault(); e.stopImmediatePropagation();
        var a = (f.elements.area && f.elements.area.value || '').trim();
        location.href = '/resources/market-insights' + (a ? '?area=' + encodeURIComponent(a) : '');
      }
    }, true);
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.zp !== 'h') return;
      $$('.zp-form-frame').forEach(function (fr) { if (fr.contentWindow === e.source) fr.style.height = Math.max(440, e.data.h + 10) + 'px'; });
    });
  }
  function searchURL(f) {
    var v = function (n) { return f.elements[n] ? f.elements[n].value : ''; };
    var city = v('city'), type = v('type');
    var u = '/index.php?advanced=1&rtype=map&' + (city ? areaQS(['city:' + city]) : areaQS(AREA_KEYS));
    if (type === 'single-family') u += '&types[]=1';
    else if (type === 'condo-townhome') u += '&types[]=2&types[]=31';
    else if (type === 'multi-family') u += '&types[]=3';
    if (v('max')) u += '&max=' + encodeURIComponent(v('max'));
    if (v('beds')) u += '&beds=' + encodeURIComponent(v('beds'));
    return u;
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
    var kind = f.getAttribute('data-zp-form');
    var head = (KINDS[kind] || 'Website inquiry') + ' (from ' + location.pathname + ')';
    var name = v.name || '';
    openLeadDialog({
      name: name, email: v.email || '', phone: v.phone || '',
      comments: [head, name ? 'Name: ' + name : ''].concat(notes).concat(v.message ? ['', v.message] : []).filter(function (x, i) { return x || i > 1; }).join('\n')
    });
  }
  function openLeadDialog(d) {
    var ov = document.createElement('div');
    ov.className = 'zp-dialog';
    ov.innerHTML = '<div class="zp-dialog__box" role="dialog" aria-modal="true" aria-label="Send your message"><button class="zp-dialog__x" aria-label="Close">&times;</button>' +
      '<h3 class="zp-dialog__t">Almost done</h3><p class="zp-dialog__p">Check your details below and press the button to send them to Zach.</p>' +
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
      } catch (err) { console.warn('[zp] prefill', err); }
    });
  }
  function embedMode() {
    html.classList.add('zp-embed');
    function run() {
      html.classList.remove('zp-loading');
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

  /* ------------------------------------------------------------ live listings and figures from BoldTrail's IDX */
  var pageCache = {};
  function search(qs) {
    var u = '/index.php?advanced=1&rtype=grid' + (qs ? '&' + qs : '');
    if (!pageCache[u]) pageCache[u] = get(u).then(parseResults).catch(function (e) { console.warn('[zp] search', e); return { count: 0, list: [], raw: [] }; });
    return pageCache[u];
  }
  function parseResults(text) {
    var d = new DOMParser().parseFromString(text, 'text/html'), out = [], raw = [], seen = {};
    var m = (d.body.textContent || '').replace(/\s+/g, ' ').match(/(\d[\d,]*)\s+results?\b/i);
    $$('.listing-box', d).forEach(function (b) {
      var a = $('a[href*="/property/"]', b);
      if (!a) return;
      var href = a.getAttribute('href');
      var im = $('.listing-box-image', b);
      var img = im ? (im.getAttribute('data-src') || ((im.getAttribute('style') || '').match(/url\(['"]?([^'")]+)/) || [])[1] || '') : '';
      var mob = $('.mobile-listing-address', b), street = '', city = '';
      if (mob) { var parts = mob.textContent.trim().split(','); street = parts.shift().trim(); city = parts.join(',').replace(/\s+/g, ' ').trim(); }
      if (!street) { var ad = $('.address-line', b) || $('.listing-box-address', b); street = ad ? ad.textContent.trim() : ''; }
      if (!city) { var lc = $('.location-line', b); city = lc ? lc.textContent.replace(/\s+/g, ' ').trim() : ''; }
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
      var price = (($('.listing-box-title h3', b) || {}).textContent || '').replace(/\s+/g, '').trim();
      var key = (street + '|' + price).toLowerCase();
      var thumb = img;
      img = img.replace('/thumbnails/', '/');   // BoldTrail's cards use 255px thumbnails; the full photo sits beside them
      var item = { href: href, img: img, thumb: thumb, price: price, street: street, city: city.replace(/,\s*CA.*$/, ''), type: spec.type, sqft: spec.size, beds: spec.beds, baths: spec.baths };
      raw.push(item);
      if (seen[href] || (street && seen[key])) return; seen[href] = seen[key] = 1;
      var label = $('.listing-box-image-label', b);
      item.label = label ? label.textContent.replace(/\s+/g, ' ').trim() : '';
      out.push(item);
    });
    return { count: m ? parseInt(m[1].replace(/,/g, ''), 10) : raw.length, list: out, raw: raw };
  }
  function money(s) {
    var m = String(s || '').replace(/,/g, '').match(/\$?\s*([\d.]+)\s*([KkMm]?)/);
    if (!m) return NaN;
    return parseFloat(m[1]) * (/m/i.test(m[2]) ? 1e6 : /k/i.test(m[2]) ? 1e3 : 1);
  }
  function fmtMoney(n) {
    if (!isFinite(n)) return '—';
    if (n >= 1e6) return '$' + (+(n / 1e6).toPrecision(3)) + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function num(s) { var n = parseFloat(String(s || '').replace(/[^0-9.]/g, '')); return isFinite(n) ? n : NaN; }
  function median(base, field, count, per) {
    // BoldTrail sorts the whole result set, so the middle listing of the sorted list is the median
    if (!count) return Promise.resolve(NaN);
    var mid = Math.floor((count - 1) / 2), page = Math.floor(mid / per) + 1, idx = mid % per;
    return search(base + '&sortby=' + encodeURIComponent(field + ' ASC') + (page > 1 ? '&page=' + page : '')).then(function (r) {
      var l = r.raw[Math.min(idx, r.raw.length - 1)];
      if (!l) return NaN;
      return field === 'listings.price' ? money(l.price) : field === 'listings.footage' ? num(l.sqft) : num(l.beds);
    });
  }
  function figures(keys) {
    var base = areaQS(keys);
    return search(base + '&sortby=' + encodeURIComponent('listings.price DESC')).then(function (top) {
      var per = Math.max(top.raw.length, 1);
      return Promise.all([
        median(base, 'listings.price', top.count, per), median(base, 'listings.footage', top.count, per),
        top.count ? search(base + '&sortby=' + encodeURIComponent('listings.price ASC')) : { list: [], raw: [] }
      ]).then(function (r) {
        var lo = r[2].raw && r[2].raw[0] ? money(r[2].raw[0].price) : NaN, hi = top.list[0] ? money(top.list[0].price) : NaN;
        return { count: top.count, list: top.list, price: r[0], size: r[1], lo: lo, hi: hi, base: base, per: per };
      });
    });
  }
  function setKPI(el, text) {
    if (!el) return;
    el.setAttribute('data-count', text);
    el.textContent = text;
    if (window.mfCount && /\d/.test(text)) window.mfCount(el);
  }
  function card(l, cls) {
    var facts = [l.beds ? l.beds + ' bd' : '', l.baths ? l.baths + ' ba' : '', l.sqft ? l.sqft + ' sq ft' : ''].filter(Boolean).join(' · ');
    return '<li class="lc' + (cls ? ' ' + cls : '') + '"><a class="lc__a" href="' + esc(l.href) + '"><span class="lc__img">' +
      (l.img ? '<img src="' + esc(l.img) + '" alt="' + esc(l.street + ', ' + l.city) + '" width="720" height="480" loading="lazy" decoding="async"' + (l.thumb && l.thumb !== l.img ? ' data-fallback="' + esc(l.thumb) + '" onerror="this.onerror=null;this.src=this.dataset.fallback"' : '') + '>' : '') +
      '<span class="lc__view" aria-hidden="true">View residence</span></span><span class="lc__body"><span class="lc__top"><span class="lc__city">' + esc(l.city) +
      '</span><span class="lc__type">' + esc(l.type) + '</span></span><span class="lc__addr">' + esc(l.street) + '</span><span class="lc__row"><span class="lc__facts">' +
      esc(facts) + '</span><span class="lc__price">' + esc(l.price) + '</span></span></span></a></li>';
  }

  function live(root, pg) {
    var fx = $('[data-zp-collection]', root);
    var km = $('[data-zp-market]', root);
    if (fx || km) {
      if (fx) {
        // the collection: the most expensive homes for sale across Zach's communities, fetched straight away
        search(areaQS(AREA_KEYS) + '&sortby=' + encodeURIComponent('listings.price DESC')).then(function (f) {
            var grid = $('.fx__grid', fx);
            grid.innerHTML = f.list.slice(0, 5).map(function (l, i) { return card(l, 'fx__c fx__c--' + i); }).join('');
            var lnk = $('[data-zp-count-link]', fx);
            if (lnk && f.count) lnk.firstChild.textContent = 'All ' + f.count.toLocaleString('en-US') + ' residences';
            if (lnk) lnk.setAttribute('href', GRID + '&sortby=' + encodeURIComponent('listings.price DESC'));
            if (!f.list.length) fx.hidden = true;
        });
      }
      var go = function () {
        if (go.ran) return; go.ran = true;
        figures(AREA_KEYS).then(function (f) {
          if (km) {
            setKPI($('[data-zp-kpi="price"]', km), fmtMoney(f.price));
            setKPI($('[data-zp-kpi="size"]', km), isFinite(f.size) ? Math.round(f.size).toLocaleString('en-US') : '—');
            setKPI($('[data-zp-kpi="count"]', km), f.count.toLocaleString('en-US'));
          }
        });
      };
      if (km) setTimeout(go, 1200);
    }
    var ox = $('[data-zp-offerings]', root);
    if (ox) offerings(ox);
    var gd = $('[data-zp-community]', root);
    if (gd) community(gd, gd.getAttribute('data-zp-community'));
    var mr = $('[data-zp-report]', root);
    if (mr) marketReport(mr);
    var oh = $('[data-zp-openhouses]', root);
    if (oh) openHouses(oh);
    var bars = $('[data-zp-bars]', root);
    if (bars) alertBars(bars);
  }

  /* Current offerings: the agent's own listings; when they have none, the brokerage's newest listings.
     BoldTrail's "My Listings" (agentcodes from the agent profile) falls back to the brokerage's list when the agent has
     nothing listed, so identical results mean "no listings of their own". */
  function offerings(ox) {
    var grid = $('.ox__grid', ox), label = $('[data-zp-offer-label]', ox);
    // these two lists must be asked for without "advanced=1", or BoldTrail answers with a general search
    var plain = function (q) { return get('/index.php?' + q + '&rtype=grid&sortby=' + encodeURIComponent('listings.listingdate DESC')).then(parseResults); };
    var brokerage = plain('showagency=1').catch(function () { return { count: 0, list: [], raw: [] }; });
    var mine = get('/agents.php').then(function (t) {
      var m = t.match(/index\.php\?(agentcodes=[^"'#&]+)/);
      return m ? plain(m[1]) : { count: 0, list: [], raw: [] };
    }).catch(function () { return { count: 0, list: [], raw: [] }; });
    Promise.all([mine, brokerage]).then(function (r) {
      var own = r[0], all = r[1];
      var same = own.count === all.count && own.list.length && all.list.length && own.list[0].href === all.list[0].href;
      var useOwn = own.list.length && !same;
      var list = (useOwn ? own : all).list.slice(0, 3);
      if (!list.length) { ox.hidden = true; return; }
      if (label) label.lastChild.textContent = 'Represented by ' + (useOwn ? AGENT : BROKERAGE);
      grid.className = 'ox__grid ox__grid--' + (list.length === 3 ? 3 : 1);
      grid.innerHTML = list.map(function (l, i) {
        var facts = [l.beds ? l.beds + ' bd' : '', l.baths ? l.baths + ' ba' : '', l.sqft ? l.sqft + ' sq ft' : ''].filter(Boolean).join(' · ');
        return '<li class="ox__c' + (i === 0 ? ' ox__c--lead' : '') + '"><a class="ox__a" href="' + esc(l.href) + '"><span class="ox__img">' +
          (l.img ? '<img src="' + esc(l.img) + '" alt="' + esc(l.street + ', ' + l.city) + '" loading="lazy" decoding="async">' : '') +
          '<span class="ox__status">For sale</span></span><span class="ox__txt"><span class="ox__place">' + esc(l.city) + ', CA</span><span class="ox__t">' + esc(l.street) +
          '</span><span class="ox__row"><span>' + esc(facts) + '</span><b>' + esc(l.price) + '</b></span></span></a></li>';
      }).join('');
    });
  }

  function community(gd, name) {
    var mk = $('[data-zp-kpis]', gd), homes = $('[data-zp-homes]', gd), shot = $('[data-zp-shot]', gd);
    figures(['city:' + name]).then(function (f) {
      setKPI($('[data-zp-kpi="price"]', mk), fmtMoney(f.price));
      setKPI($('[data-zp-kpi="size"]', mk), isFinite(f.size) ? Math.round(f.size).toLocaleString('en-US') : '—');
      setKPI($('[data-zp-kpi="count"]', mk), f.count.toLocaleString('en-US'));
      var rg = $('[data-zp-range]', mk);
      if (rg && isFinite(f.lo) && isFinite(f.hi)) {
        var pos = f.hi > f.lo ? Math.log(f.price / f.lo) / Math.log(f.hi / f.lo) : 0;
        rg.style.setProperty('--m', Math.max(0, Math.min(1, pos)).toFixed(3));
        $('.range__lo', rg).textContent = fmtMoney(f.lo);
        $('.range__md', rg).textContent = 'Median ' + fmtMoney(f.price);
        $('.range__hi', rg).textContent = fmtMoney(f.hi);
      } else if (rg) rg.hidden = true;
      var src = $('[data-zp-src]', mk);
      if (src) src.textContent = f.count ? name + ': ' + f.count.toLocaleString('en-US') + ' home' + (f.count === 1 ? '' : 's') + ' for sale today, from the MLS. Price range ' + fmtMoney(f.lo) + ' to ' + fmtMoney(f.hi) + '.' : name + ': no homes are listed for sale on the MLS right now.';
      if (homes) {
        homes.innerHTML = f.list.slice(0, 6).map(function (l) { return card(l); }).join('');
        if (!f.list.length) homes.insertAdjacentHTML('afterend', '<p class="gd__src">No homes are listed in ' + esc(name) + ' right now. <a href="/resources/listing-alerts">Ask Zach for an alert</a> when one comes up.</p>');
      }
      var l0 = f.list.filter(function (l) { return l.img; })[0];
      if (shot && l0) {
        shot.innerHTML = '<a href="' + esc(l0.href) + '"><img src="' + esc(l0.img) + '" alt="' + esc(l0.street + ', ' + l0.city) + '" width="960" height="640" loading="lazy" decoding="async"><span>' + esc(l0.street) + '</span></a>';
        shot.hidden = false;
        shot.classList.add('is-in');
      } else if (shot) shot.remove();
    });
  }

  function marketReport(mr) {
    var p = new URLSearchParams(location.search).get('area') || '';
    var keys = AREA_KEYS, label = REGION;
    if (/^\d{5}$/.test(p.trim())) { keys = ['zip:' + p.trim()]; label = p.trim(); }
    else if (p.trim()) { label = p.trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); keys = ['city:' + label]; }
    $('[data-zp-which]', mr).textContent = 'Market · ' + (label === REGION ? 'The ' + REGION : label);
    $$('[data-zp-lab]', mr).forEach(function (dt) { dt.textContent = label + ' · ' + dt.getAttribute('data-zp-lab'); });
    $$('input.mks__input').forEach(function (i) { if (p) i.value = p; });
    figures(keys).then(function (f) {
      setKPI($('[data-zp-kpi="price"]', mr), fmtMoney(f.price));
      setKPI($('[data-zp-kpi="count"]', mr), f.count.toLocaleString('en-US'));
      setKPI($('[data-zp-kpi="size"]', mr), isFinite(f.size) ? Math.round(f.size).toLocaleString('en-US') : '—');
      median(f.base, 'listings.beds', f.count, f.per).then(function (b) { setKPI($('[data-zp-kpi="beds"]', mr), isFinite(b) ? String(b) : '—'); });
      var sc = $('[data-zp-scope]', mr);
      sc.textContent = label === REGION ? REGION + ': homes for sale today across ' + AREAS.slice(0, -1).join(', ') + ' and ' + AREAS[AREAS.length - 1] + ', from the MLS.' : label + ': homes for sale today, from the MLS.';
      if (!f.count) return;
      var bands = [['', '300000'], ['300000', '600000'], ['600000', '1000000'], ['1000000', '3000000'], ['3000000', '']];
      var ladder = $$('[data-zp-ladder] li', mr);
      Promise.all(bands.map(function (b) { return search(f.base + (b[0] ? '&min=' + b[0] : '') + (b[1] ? '&max=' + b[1] : '')); })).then(function (rs) {
        var c = rs.map(function (r) { return r.count; }), mx = Math.max.apply(null, c) || 1;
        ladder.forEach(function (li, i) { li.style.setProperty('--v', (c[i] / mx).toFixed(3)); $('b', li).textContent = c[i].toLocaleString('en-US'); });
      });
      var cols = $$('[data-zp-beds] li', mr);
      Promise.all([1, 2, 3, 4, 5].map(function (n) { return search(f.base + '&beds=' + n); })).then(function (rs) {
        var c = rs.map(function (r, i) { return i < 4 ? Math.max(0, r.count - rs[i + 1].count) : r.count; }), mx = Math.max.apply(null, c) || 1;
        cols.forEach(function (li, i) { li.style.setProperty('--v', (c[i] / mx).toFixed(3)); $('b', li).textContent = c[i].toLocaleString('en-US'); });
      });
    });
    var note = $('[data-zp-note]', mr);
    if (note) {
      var a = $('a', note); if (a) a.setAttribute('href', '/resources/home-value');
    }
  }

  function openHouses(box) {
    search(areaQS(AREA_KEYS) + '&options[]=openhouses').then(function (r) {
      if (!r.list.length) {
        box.innerHTML = '<p class="oh__none">No open houses are scheduled in Zach’s communities right now. <a href="/resources/listing-alerts">Ask Zach for an alert</a> and he will let you know when one is.</p>';
        return;
      }
      box.innerHTML = '<div class="oh__day"><h2 class="oh__date"><span class="oh__dow">Upcoming</span><span class="oh__d">' + r.count + '</span><span class="oh__m">open house' + (r.count === 1 ? '' : 's') + '</span></h2><ul class="oh__list" role="list">' +
        r.list.map(function (l) {
          var facts = [l.city, l.beds ? l.beds + ' bd' : '', l.baths ? l.baths + ' ba' : '', l.sqft ? l.sqft + ' sq ft' : ''].filter(Boolean).join(' · ');
          return '<li class="oh__it"><a class="oh__a" href="' + esc(l.href) + '"><span class="oh__img">' + (l.img ? '<img src="' + esc(l.img) + '" alt="' + esc(l.street + ', ' + l.city) + '" width="720" height="480" loading="lazy" decoding="async">' : '') + '</span>' +
            '<span class="oh__when"><b>' + esc(l.label || 'Open house') + '</b><span>Times on the listing</span></span><span class="oh__what"><span class="oh__addr">' + esc(l.street) + '</span><span class="oh__city">' + esc(facts) + '</span></span>' +
            '<span class="oh__price">' + esc(l.price) + '</span></a></li>';
        }).join('') + '</ul></div>' + (r.count > r.list.length ? '<p class="oh__more"><a class="lnk" href="' + esc(SEARCH + '&options[]=openhouses') + '">All ' + r.count + ' open houses</a></p>' : '');
    });
  }

  function alertBars(ul) {
    var lis = $$('li[data-zp-area]', ul);
    onView([ul], function () {
      Promise.all(lis.map(function (li) { return search(areaQS(['city:' + li.getAttribute('data-zp-area')])); })).then(function (rs) {
        var mx = Math.max.apply(null, rs.map(function (r) { return r.count; })) || 1;
        lis.forEach(function (li, i) { li.style.setProperty('--v', (rs[i].count / mx).toFixed(3)); $('b', li).textContent = rs[i].count.toLocaleString('en-US'); });
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
