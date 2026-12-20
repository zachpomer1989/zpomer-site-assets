/*! BoldTrail's own pages (search results, map search, property page, login) dressed in an IQ design.
   Shared by every agent site we run on BoldTrail from an IQ design (Zach, 2026-12-20: "any websites we set up agents
   for on boldtrail like this"). BoldTrail's elements are moved, never rebuilt, so their own scripts (save, showing
   requests, alerts, the map) keep working. The look comes from the design's own classes plus bt-pages.css, which
   reads its colours and fonts from --btp-* variables the site sets.

   BTPages.enhance(opts):
     opts.block(cls, html)  -> element in the design's root (class "zp-root ss-root …")
     opts.card(listing)     -> the design's listing card <li>
     opts.gridClass         -> the design's card grid class
     opts.pageHead(eyebrow, titleHtml, subHtml) -> the design's page-head markup (a band at the top of the page)
     opts.phone, opts.agentLabel ("Your agent" / "Your agents"), opts.agentName, opts.agentPhoto
*/
(function () {
  'use strict';
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function parseResults(root) {
    var out = [], seen = {};
    $$('.listing-box', root).forEach(function (b) {
      var a = $('a[href*="/property/"]', b);
      if (!a) return;
      var href = a.getAttribute('href');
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
      var price = (($('.listing-box-title h3', b) || {}).textContent || '').replace(/\s+/g, '').trim();
      var key = (street + '|' + price).toLowerCase();
      if (seen[href] || (street && seen[key])) return; seen[href] = seen[key] = 1;
      var label = $('.listing-box-image-label', b);
      out.push({ href: href, img: img.replace('/thumbnails/', '/'), thumb: img, price: price, street: street, city: city.replace(/,\s*CA.*$/, ''),
        type: spec.type, sqft: spec.size, beds: spec.beds, baths: spec.baths, label: label ? label.textContent.replace(/\s+/g, ' ').trim() : '' });
    });
    return out;
  }

  function findForm(ph) {
    return '<form class="btp-find" role="search" action="/index.php" method="get"><input type="hidden" name="advanced" value="1">' +
      '<input type="hidden" name="rtype" value="map"><label class="btp-find__l"><span class="btp-sr">Search</span>' +
      '<input class="btp-find__i" type="search" name="area_keyword" placeholder="' + esc(ph || 'Address, city, ZIP or MLS#') + '" autocomplete="off" required></label>' +
      '<button class="btp-find__b" type="submit">Search</button></form>';
  }

  /* Search results (grid): a page head with the count and an address search, the sidebar's links as a row of tiles
     and its averages as figures, then the results in the design's card grid. BoldTrail's grid stays (hidden) so its
     pagination and saved-search buttons keep working. */
  function results(o) {
    var title = $('.main-wrapper .content-title');
    var n = title && $('.results-count', title);
    var strongs = title ? $$('h5 > strong', title) : [];
    var where = strongs[1] ? strongs[1].textContent.trim() : '';
    var types = strongs[2] ? strongs[2].textContent.replace(/\s+/g, ' ').trim() : '';
    var count = n ? n.textContent.trim() : '';
    var head = title && $('h5', title) ? $('h5', title).textContent.replace(/\s+/g, ' ').trim() : '';
    var one = count === '1';
    var heading = count && where && strongs.length >= 3 ? esc(count) + (one ? ' home' : ' homes') + ' in <em>' + esc(where) + '</em>'
      : count && where ? esc(count) + (one ? ' result' : ' results') + ' for <em>' + esc(where.toLowerCase()) + '</em>'
      : count ? esc(count) + ' <em>' + (one ? 'home' : 'homes') + '</em>' : esc(head || 'Homes for sale');
    var band = o.block('btp-band', o.pageHead('Property search', heading, types ? esc(types) : ''));
    var inner = $('.btp-band__slot', band) || band;
    inner.insertAdjacentHTML('beforeend', findForm() + '<div class="btp-acts"></div>');
    var acts = $('.btp-acts', band);
    if (title) $$('a.btn, button.saveSearchButton', title).forEach(function (x) { x.className = 'btp-btn ' + (x.classList.contains('saveSearchButton') ? 'saveSearchButton' : ''); acts.appendChild(x); });
    var mw = $('.main-wrapper');
    if (mw) mw.parentNode.insertBefore(band, mw);
    var side = $('.inner-main-content .col-lg-3');
    if (side) {
      var hs = $$('h5', side);
      var links = $$('.nav-pills a.nav-link', side);
      var area = o.block('btp-area', '<div class="wrap">' +
        (links.length ? '<p class="btp-lab">' + esc(hs[0] ? hs[0].textContent.trim() : 'All listings') + '</p><nav class="btp-links" aria-label="Listing filters"></nav>' : '') +
        '<dl class="btp-kpis"></dl></div>');
      var nav = $('.btp-links', area);
      links.forEach(function (a) {
        var t = a.textContent.replace(/\s+/g, ' ').trim(), m = t.match(/^(.*?):\s*([\d,]+)$/);
        a.className = 'btp-link';
        a.innerHTML = m ? '<b>' + esc(m[2]) + '</b><span>' + esc(m[1]) + '</span>' : '<b aria-hidden="true">&rarr;</b><span>' + esc(t) + '</span>';
        nav.appendChild(a);
      });
      var dl = $('.btp-kpis', area);
      $$('.col-avg-text', side).forEach(function (p) {
        var t = p.textContent.replace(/\s+/g, ' ').trim();
        var m = t.match(/^Average (.*?) in (.*?):\s*(\S+)\s*County Average:\s*(\S+)/i);
        if (!m) return;
        var lab = m[1].replace('per/ft2', 'per sq ft').replace(/^Walkscore$/i, 'Walk Score');
        dl.insertAdjacentHTML('beforeend', '<div><dt>' + esc(m[2]) + ' · average ' + esc(lab.toLowerCase()) + '</dt><dd>' + esc(m[3]) + '</dd><dd class="btp-cmp">County ' + esc(m[4]) + '</dd></div>');
      });
      if (!dl.children.length) dl.remove();
      var bar = $('#search-actions') || $('.inner-main-content');
      if (bar) bar.parentNode.insertBefore(area, bar);
      side.remove();
    }
    // the results in the design's cards; BoldTrail's own grid (and its pagination) stays underneath, hidden
    var rows = $('#listing-grid-rows');
    if (rows) {
      var list = parseResults(rows);
      if (list.length) {
        var grid = o.block('btp-results', '<div class="wrap"><ul class="' + esc(o.gridClass) + ' btp-grid" role="list">' + list.map(o.card).join('') + '</ul></div>');
        rows.parentNode.insertBefore(grid, rows);
        rows.style.display = 'none';
        $$('.lc', grid).forEach(function (li) { li.classList.add('is-in'); });
      }
    }
  }

  function map() {
    var col = $('#scrolling-column');
    if (!col) return;
    var bar = document.createElement('div');
    bar.className = 'zp-root ss-root btp-mapfind';
    bar.innerHTML = findForm();
    col.insertBefore(bar, col.firstChild);
  }

  function detail(o) {
    var d = $('.listing-detail');
    if (!d) return;
    var side = d.parentNode && $$(':scope > .col-lg-3', d.parentNode)[0];
    var thumbs = $('#owl-thumbs', d) || $('.gallery', d);
    // the address and price as a page title over the photos
    var kv = {};
    $$('.key', d).forEach(function (k) { var v = k.nextElementSibling; if (v && v.classList.contains('value')) kv[k.textContent.trim().toLowerCase()] = v.textContent.replace(/\s+/g, ' ').trim(); });
    if (kv.address) {
      var t = o.block('btp-dhead', '<p class="btp-lab">' + esc(kv['listing type'] || 'For sale') + '</p><h1 class="btp-dhead__t">' + esc(kv.address) + '</h1>' +
        (kv.price ? '<p class="btp-dhead__p">' + esc(kv.price.replace(/\$\s+/, '$')) + '</p>' : ''));
      d.insertBefore(t, d.firstChild);
    }
    // Save, Ask, Showing, Alerts under the photos
    var acts = o.block('btp-acts-bar', '');
    ['a.saveListing', 'a.ask-question', 'a.showing-request', '#email_alerts_login'].forEach(function (sel) {
      var a = side && $(sel, side); if (a) { a.classList.add('btp-act'); acts.appendChild(a); }
    });
    if (thumbs && acts.children.length) thumbs.parentNode.insertBefore(acts, thumbs.nextSibling);
    // the agent(s), larger, under the details
    var card = side && $('.listing-small', side);
    if (card) {
      var img = $('.lazy-img', card), name = $('h3', card), prof = $('h3 a', card);
      var photo = o.agentPhoto || (img ? img.getAttribute('data-src') : '');
      var who = o.agentName || (name ? name.textContent.trim() : '');
      var agent = o.block('btp-agent', '<div class="btp-agent__in"><div class="btp-agent__img">' +
        (photo ? '<img src="' + esc(photo) + '" alt="' + esc(who) + '" loading="lazy">' : '') +
        '</div><div class="btp-agent__txt"><p class="btp-lab">' + esc(o.agentLabel || 'Your agent') + '</p><p class="btp-agent__n">' + esc(who) + '</p>' +
        (o.phone ? '<p class="btp-agent__c"><a href="tel:+1' + o.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') + '">' + esc(o.phone) + '</a></p>' : '') +
        '<p class="btp-agent__go"><button type="button" class="btp-btn btp-btn--solid btp-ask">Ask a question</button>' +
        (prof && !o.agentName ? '<a class="btp-btn" href="' + esc(prof.getAttribute('href')) + '">Agent profile</a>' : '') + '</p></div></div>');
      $('.btp-ask', agent).addEventListener('click', function () { var q = $('a.ask-question'); if (q) q.click(); });
      var desc = $('.col-lg-7.overview', d);
      var row = desc ? desc.closest('.row') : null;
      if (row && row.parentNode === d) d.insertBefore(agent, row.nextSibling); else d.appendChild(agent);
    }
    if (side) side.style.display = 'none';
    d.classList.add('btp-full');
    // "Property vs average": figures instead of bar graphs
    var vh = $$('h2', d).filter(function (h) { return /Property vs/i.test(h.textContent); })[0];
    var val = vh && vh.nextElementSibling && vh.nextElementSibling.classList.contains('valuation') ? vh.nextElementSibling : null;
    if (val) {
      var items = $$('.valuation-item', val).map(function (it) {
        return { k: (($('.valuation-item-key', it) || {}).textContent || '').trim(),
          avg: (($('.avg-bargraph-amt', it) || {}).textContent || '').replace(/^\s*AVG\s*/i, '').trim(),
          me: (($('.avg-bargraph-inset', it) || {}).textContent || '').trim() };
      }).filter(function (x) { return x.k && x.me; });
      if (items.length) {
        var area = vh.textContent.replace(/^\s*Property vs\s*/i, '').trim();
        var cmp = o.block('btp-cmp', '<p class="btp-lab">This home vs the area</p><h2 class="btp-h2">' + esc(area) + '</h2><dl class="btp-kpis">' +
          items.map(function (x) { return '<div><dt>This home · ' + esc(x.k.toLowerCase()) + '</dt><dd>' + esc(x.me) + '</dd><dd class="btp-cmp">Area average ' + esc(x.avg) + '</dd></div>'; }).join('') + '</dl>');
        vh.parentNode.insertBefore(cmp, vh);
        vh.remove(); val.remove();
      }
    }
    var refreshOwl = function () { try { if (window.jQuery) window.jQuery('.gallery.owl-carousel, #owl-thumbs').trigger('refresh.owl.carousel'); } catch (e) {} };
    window.addEventListener('load', function () { refreshOwl(); setTimeout(refreshOwl, 600); });
    setTimeout(refreshOwl, 1500); setTimeout(refreshOwl, 4000);
    // Similar properties (loaded after the page): the design's cards, three across
    var tries = 0;
    (function similar() {
      var wrap = $('.details-page .listings.container');
      if (!wrap) return;
      if (!$('.listing-box', wrap)) { if (++tries < 30) setTimeout(similar, 500); return; }
      var list = parseResults(wrap);
      if (list.length) {
        var sim = o.block('btp-similar', '<div class="wrap"><p class="btp-lab">Available properties</p><h2 class="btp-h2">Similar <em>properties</em></h2><ul class="' +
          esc(o.gridClass) + ' btp-grid" role="list">' + list.slice(0, 6).map(o.card).join('') + '</ul></div>');
        wrap.parentNode.insertBefore(sim, wrap);
        wrap.style.display = 'none';
        $$('.lc', sim).forEach(function (li) { li.classList.add('is-in'); });
      }
    })();
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60);
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 800);
  }

  function login(o) {
    var l = $('#login');
    if (!l) return;
    var intro = o.block('btp-band', o.pageHead('My account', 'Your search, <em>saved</em>', 'Save homes and searches, and get new listings by email as soon as they come up.'));
    l.parentNode.insertBefore(intro, l);
  }

  function enhance(o) {
    var b = document.body, kind = '';
    if ($('#listing-grid-rows') && !$('#listings-map')) { kind = 'results'; results(o); }
    else if ($('#listings-map')) { kind = 'mapsearch'; map(o); }
    else if ($('.main-wrapper.details-page') || $('.details-page .listing-detail')) { kind = 'detail'; detail(o); }
    else if ($('.main-wrapper.login') || $('#login')) { kind = 'login'; login(o); }
    if (kind) b.classList.add('btp', 'btp-' + kind);
    return kind;
  }

  window.BTPages = { enhance: enhance, parseResults: parseResults, findForm: findForm };
})();
