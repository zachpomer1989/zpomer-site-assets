/*! The agent's IQ website, made ready for the BoldTrail site.
   zp.js asks IQ for the page it is showing (/_mf/site-feed) and gets it exactly as the agent's IQ website draws it, so
   whatever the agent changes in their profile (communities, awards, biography, headline, sections, pages) shows here.
   These are the same rules tools/build.py applies to the bundled pages, which stay as the fallback. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZPIQ = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // BoldTrail serves custom pages at /resources/<slug>; these IQ paths have their own place on BoldTrail
  var PAGE_SLUGS = ['about', 'buying', 'selling', 'contact', 'communities', 'home-value', 'open-houses', 'listing-alerts',
    'market-insights', 'mortgage-calculator', '55-plus', 'featured-listings'];
  var OFF_PLACES = ['Indian Wells', 'Rancho Mirage', 'Stevenson Ranch', 'Valencia', 'Agoura Hills', '92210', '92270', '91381', '91355', '91301'];

  function $$(s, c) { return Array.prototype.slice.call(c.querySelectorAll(s)); }
  function $(s, c) { return c.querySelector(s); }
  function remove(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
  function areaQS(names) { return names.map(function (a) { return 'areas[]=city:' + a.replace(/ /g, '+'); }).join('&'); }

  /* The agent's communities, from the IQ menu: [{slug, name}] in the agent's order. */
  function communities(doc) {
    var out = [], seen = {};
    $$('a[href^="/communities/"]', doc).forEach(function (a) {
      var m = (a.getAttribute('href') || '').match(/^\/communities\/([a-z0-9-]+)\/?$/);
      var name = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (m && name && !seen[m[1]]) { seen[m[1]] = 1; out.push({ slug: m[1], name: name }); }
    });
    return out;
  }

  function linker(o) {
    var search = '/index.php?advanced=1&rtype=map&' + areaQS(o.areas);
    var LINKS = {
      '/properties/': search, '/properties/&view=map': search, '/properties/&saved=1': '/login.php',
      '/account/': '/login.php', '/account/#create': '/login.php', '/privacy-policy/': '/privacy.php', '/terms/': '/terms.php',
      '/cookie-policy/': '/privacy.php', '/home-valuation/': '/home-value', '/market-report/': '/market-insights'
    };
    var slugs = {};
    o.communities.forEach(function (c) { slugs[c.slug] = 1; });
    function pageUrl(h) {
      var m = h.match(/^\/communities\/([a-z0-9-]+)$/);
      if (m && slugs[m[1]]) return '/resources/' + m[1];
      return PAGE_SLUGS.indexOf(h.replace(/^\//, '')) > -1 ? '/resources' + h : h;
    }
    return function (h) {
      if (!h) return h;
      h = h.replace(/&amp;/g, '&');
      if (LINKS[h]) return pageUrl(LINKS[h]);
      var cq = h.match(/^\/properties\/?[?&]city=([^&#]+)/);
      if (cq) return '/index.php?advanced=1&rtype=grid&areas[]=city:' + decodeURIComponent(cq[1].replace(/\+/g, ' ')).replace(/ /g, '+');
      if (/^\/properties\/?(\?|$)/.test(h)) return search;
      if (h.indexOf('/properties/&city=') === 0) return '/index.php?advanced=1&rtype=grid&areas[]=city:' + h.split('=').slice(1).join('=').replace(/ /g, '+');
      if (h.charAt(0) === '/' && h.charAt(1) !== '/' && h !== '/' && h.indexOf('?') < 0 && h.indexOf('#') < 0) return pageUrl(h.replace(/\/+$/, ''));
      return h;
    };
  }

  function fixLinks(scope, link) {
    $$('a[href], form[action]', scope).forEach(function (a) {
      var attr = a.tagName === 'A' ? 'href' : 'action';
      var h = a.getAttribute(attr), n = link(h);
      if (n !== h) a.setAttribute(attr, n);
    });
    $$('option', scope).forEach(function (opt) {
      var v = (opt.getAttribute('value') || opt.textContent || '').trim();
      if (OFF_PLACES.indexOf(v) > -1) remove(opt);
    });
    $$('form', scope).forEach(function (f) {
      if (f.hasAttribute('data-inquiry')) {
        var kind = $('input[name="kind"]', f);
        f.setAttribute('data-zp-form', kind && kind.value ? kind.value : 'inquiry');
        f.removeAttribute('data-inquiry');
        f.setAttribute('action', '/contact.php');
        $$('input[type="hidden"]', f).forEach(function (h) { if ((h.getAttribute('name') || '').indexOf('detail[') !== 0) remove(h); });
      }
      f.removeAttribute('data-account-preview');
    });
  }

  function stripSamples(scope) {
    $$('[data-id^="SMP"]', scope).forEach(remove);
    $$('a[href*="/property/SMP"]', scope).forEach(function (a) { var li = a.closest('li'); remove(li || a); });
    $$('.sample-note', scope).forEach(remove);
    $$('.fl__s, .flm__s', scope).forEach(function (n) { if (/Draft/.test(n.textContent)) remove(n); });
    $$('button.lc__save, .oh__save', scope).forEach(remove);
  }

  function fixText(scope, doc) {
    var w = doc.createTreeWalker(scope, 4 /* NodeFilter.SHOW_TEXT */, null), n, hits = [];
    while ((n = w.nextNode())) if (/IDX Broker/.test(n.nodeValue)) hits.push(n);
    hits.forEach(function (t) { t.nodeValue = t.nodeValue.replace(/\s*via IDX Broker/g, ''); });
  }

  function dropCounts(scope) {
    $$('.cc__foot b', scope).forEach(function (b) {
      var foot = b.parentNode; remove(b);
      Array.prototype.slice.call(foot.childNodes).forEach(function (x) { if (x.nodeType === 3 && /for sale/.test(x.nodeValue)) x.nodeValue = ''; });
    });
  }

  function setKpis(dl, rows, prefix, doc, attrs) {
    var divs = Array.prototype.slice.call(dl.children).filter(function (d) { return d.tagName === 'DIV'; });
    divs.forEach(function (d, i) {
      if (!rows[i]) return;
      var dt = $('dt', d), dd = $('dd', d);
      if (dt) { dt.textContent = prefix + ' · ' + rows[i][1]; if (attrs && attrs.lab) dt.setAttribute('data-zp-lab', rows[i][1]); }
      if (dd) { dd.setAttribute('data-zp-kpi', rows[i][0]); if (attrs && attrs.count) dd.setAttribute('data-count', '—'); dd.textContent = '—'; }
    });
  }

  function hooksHome(main, o, doc) {
    var h1 = $('h1.hx__title', main), nm = $('p.hx__name', main);
    if (h1) {
      // the agent's headline from IQ, one size, followed by their name (Zach, 2026-12-09)
      var inner = $('.ln > span', h1) || h1;
      var who = nm ? nm.textContent.replace(/\s+/g, ' ').trim() : o.name;
      var text = inner.textContent.replace(/\s+/g, ' ').trim();
      var html = inner.innerHTML;
      if (who && text.toLowerCase().indexOf(who.toLowerCase()) < 0) { html += ' with ' + who; text += ' with ' + who; }
      h1.innerHTML = '<span class="ln"><span>' + html + '</span></span>';
      h1.setAttribute('style', '--hl:' + text.length);
      remove(nm);
    }
    var fx = $('section.fx', main);
    if (fx) {
      fx.setAttribute('data-zp-collection', '');
      var lnk = $('header .lnk', fx);
      if (lnk) { if (lnk.firstChild) lnk.firstChild.textContent = 'All residences'; lnk.setAttribute('data-zp-count-link', ''); }
    }
    var km = $('section.km', main);
    if (km) {
      km.setAttribute('data-zp-market', '');
      var dl = $('dl.km__list', km);
      if (dl) setKpis(dl, [['price', 'median list price'], ['size', 'median size, sq ft'], ['count', 'homes for sale']], o.region, doc, { count: 1 });
      var sc = $('.km__scope', km);
      if (sc) sc.textContent = o.region + ': homes for sale today across ' + list(o.areas) + ', from the MLS.';
    }
    var cx = $('section.cx', main);
    if (cx) {
      var lede = $('.cx__lede', cx);
      if (lede) lede.textContent = 'Follow the line from stop to stop. Each one opens a guide to its restaurants, parks, schools and homes for sale.';
    }
    $$('.km__go', main).forEach(function (g) {
      var b = $('b', g);
      if (!b) return;
      remove(b);
      Array.prototype.slice.call(g.childNodes).forEach(function (x) { if (x.nodeType === 3 && /for sale/.test(x.nodeValue)) x.nodeValue = x.nodeValue.replace(/^\s*for sale\s*·\s*/, ''); });
    });
    dropCounts(main);
    var ox = $('section.ox', main);
    if (!ox && o.offeringsTemplate) {
      // IQ shows "Current offerings" only for property websites it hosts; this site fills it from BoldTrail, so it stays
      var t = doc.createElement('div'); t.innerHTML = o.offeringsTemplate;
      var at = $('section.fx', main) || $('section.cx', main);
      if (t.firstElementChild && at) { at.parentNode.insertBefore(t.firstElementChild, at); ox = $('section.ox', main); }
    }
    if (ox) {
      ox.setAttribute('data-zp-offerings', '');
      var lab = $('header .lab', ox);
      if (lab) { if (lab.lastChild) lab.lastChild.textContent = 'Represented by ' + o.first; lab.setAttribute('data-zp-offer-label', ''); }
      var ul = $('ul.ox__grid', ox);
      if (ul) { ul.innerHTML = ''; ul.className = 'ox__grid ox__grid--3'; }
    }
  }

  function hooksCommunity(main, o, doc) {
    var art = $('article.gd', main);
    if (!art) return;
    var h1 = $('h1', art);
    var name = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    art.setAttribute('data-zp-community', name);
    var mk = $('.gd__mk', main);
    if (!mk && o.mkTemplate) {
      var t = doc.createElement('div');
      t.innerHTML = o.mkTemplate.split(o.mkTemplateName).join(name);
      mk = t.firstElementChild;
      var at = $('.gd__homes', main) || $('.gd__area', main);
      if (mk && at) at.parentNode.insertBefore(mk, at);
    }
    if (mk) {
      mk.setAttribute('data-zp-kpis', name);
      var dl = $('dl.gd__kpis', mk);
      if (dl) setKpis(dl, [['price', 'median list price'], ['size', 'median size, sq ft'], ['count', 'for sale']], name, doc);
      var rng = $('.range', mk);
      if (rng) { rng.setAttribute('data-zp-range', ''); ['range__lo', 'range__md', 'range__hi'].forEach(function (c) { var e = $('.' + c, rng); if (e) e.textContent = ''; }); }
      var src = $('.gd__src', mk);
      if (src) { src.textContent = ''; src.setAttribute('data-zp-src', ''); }
    }
    var homes = $('.gd__homes', main);
    if (homes) {
      var grid = $('ul.gd__grid', homes);
      if (!grid) {
        grid = doc.createElement('ul'); grid.className = 'gd__grid'; grid.setAttribute('role', 'list');
        var mls = $('.mls-note', homes), wrap = $('.wrap', homes);
        if (mls) mls.parentNode.insertBefore(grid, mls); else if (wrap) wrap.appendChild(grid);
      }
      grid.innerHTML = '';
      grid.setAttribute('data-zp-homes', name);
      $$('.gd__empty, .empty', homes).forEach(remove);
      var note = $('.mls-note', homes);
      if (note) note.textContent = 'Listing information is deemed reliable but not guaranteed and should be independently verified.';
    }
    $$('.gd__shots', main).forEach(remove);
    dropCounts(main);
  }

  function hooksMarket(main, o) {
    var mr = $('section.mr', main);
    if (!mr) return;
    mr.setAttribute('data-zp-report', '');
    var which = $('.mr__which', mr); if (which) which.setAttribute('data-zp-which', '');
    var dl = $('dl.mr__kpis', mr);
    if (dl) setKpis(dl, [['price', 'median list price'], ['count', 'homes for sale'], ['size', 'median size, sq ft'], ['beds', 'median bedrooms']], o.region, null, { lab: 1, count: 1 });
    var sc = $('.mr__scope', mr); if (sc) { sc.setAttribute('data-zp-scope', ''); sc.textContent = ''; }
    $$('ul.ladder li, ul.cols li', mr).forEach(function (li) { li.setAttribute('style', '--v:0'); var b = $('b', li); if (b) b.textContent = '—'; });
    var ladder = $('ul.ladder', mr); if (ladder) ladder.setAttribute('data-zp-ladder', '');
    var cols = $('ul.cols', mr); if (cols) cols.setAttribute('data-zp-beds', '');
    remove($('.mr__types', mr));
    var note = $('.mr__note', mr);
    if (note) {
      if (note.firstChild && note.firstChild.nodeType === 3) note.firstChild.nodeValue = 'Figures cover active listings on the MLS today, not closed sales. ';
      note.setAttribute('data-zp-note', '');
    }
  }

  function list(a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] || ''); }

  function pageTweaks(key, main, o, doc) {
    $$('.rt__count', main).forEach(function (c) { c.textContent = 'Guide'; c.className = 'rt__count rt__count--g'; });
    $$('a.rt__a', main).forEach(function (a) { a.setAttribute('aria-label', (a.getAttribute('aria-label') || '').replace(/,\s*\d+ homes? for sale/, '')); });
    if (key === 'home') hooksHome(main, o, doc);
    else if (key.indexOf('communities__') === 0) hooksCommunity(main, o, doc);
    else if (key === 'market-report') hooksMarket(main, o);
    else if (key === 'listing-alerts') {
      var ul = $('ul.bars', main);
      if (ul) {
        ul.innerHTML = '';
        ul.setAttribute('data-zp-bars', '');
        o.areas.forEach(function (a) {
          var li = doc.createElement('li');
          li.setAttribute('style', '--v:0');
          li.setAttribute('data-zp-area', a);
          var link = doc.createElement('a');
          link.setAttribute('href', '/index.php?advanced=1&rtype=grid&areas[]=city:' + a.replace(/ /g, '+'));
          var sp = doc.createElement('span'); sp.textContent = a;
          var b = doc.createElement('b'); b.textContent = '—';
          link.appendChild(sp); link.appendChild(b); li.appendChild(link); ul.appendChild(li);
        });
      }
      var sel = $('select[name="detail[Areas]"]', main);
      if (sel) {
        var have = $$('option', sel).map(function (x) { return x.textContent.trim(); });
        var first = $$('option', sel)[1] || null;
        o.areas.filter(function (a) { return have.indexOf(a) < 0; }).reverse().forEach(function (a) {
          var op = doc.createElement('option'); op.textContent = a;
          sel.insertBefore(op, first); first = op;
        });
      }
    } else if (key === 'open-houses') {
      var w = $('section.oh .wrap', main);
      if (w) { w.innerHTML = ''; w.setAttribute('data-zp-openhouses', ''); }
    } else if (key === 'communities') {
      $$('.hub [class*=count], .hub b', main).forEach(function (c) {
        if (!/^\d+$/.test(c.textContent.trim())) return;
        var p = c.parentNode; remove(c);
        Array.prototype.slice.call(p.childNodes).forEach(function (x) { if (x.nodeType === 3 && /for sale/.test(x.nodeValue)) x.nodeValue = x.nodeValue.replace(/\s*for sale/, ''); });
      });
    }
  }

  /* The IQ page (its whole HTML) → {main, mainAttrs, shell, communities, title}. o: {key, name, first, region, mkTemplate, mkTemplateName} */
  function prepare(doc, o) {
    var comms = communities(doc);
    o.communities = comms;
    o.areas = comms.map(function (c) { return c.name; });
    var link = linker(o);
    var main = $('main#main', doc) || $('main', doc);
    if (!main) return null;
    stripSamples(main);
    pageTweaks(o.key, main, o, doc);
    fixLinks(main, link);
    fixText(main, doc);
    var attrs = {};
    Array.prototype.forEach.call(main.attributes, function (a) { attrs[a.name] = a.value; });
    var parts = ['header.site-head', '#site-menu', 'footer.site-foot'].map(function (s) {
      var el = $(s, doc);
      if (!el) return null;
      $$('section.mfc, template, script', el).forEach(remove);
      stripSamples(el);
      fixLinks(el, link);
      return el.outerHTML;
    });
    var em = $('template#mf-emark', doc);
    var shell = parts[0] && parts[1] && parts[2]
      ? parts[0] + '\n<!--MENU-->' + parts[1] + '\n<!--MAIN-->\n' + parts[2] + '\n' + (em ? em.outerHTML : '') : null;
    var t = $('title', doc);
    return { main: main.innerHTML, mainAttrs: attrs, shell: shell, communities: comms, title: t ? t.textContent : '' };
  }

  return { prepare: prepare, communities: communities, areaQS: areaQS };
});
