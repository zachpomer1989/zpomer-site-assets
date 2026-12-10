# zpomer-site-assets

The Luxury Editorial (luxury-01) agent site for **zpomer.equityunion.com**, running on top of BoldTrail.

BoldTrail's website settings load one script (Custom Footer Code):

```html
<script src="https://cdn.jsdelivr.net/gh/zachpomer1989/zpomer-site-assets@<commit>/zp.js"></script>
```

- `zp.js` – routing, page rendering, live IDX listings and market figures, lead forms → BoldTrail contact form
- `site.css` – the design, scoped to `.zp-root`; `zp.css` – page plumbing; `bt-scoped.css` – BoldTrail theme CSS kept out of the design
- `pages/` – page bodies and the shell (header, menu, footer); `js/` – the design's own scripts; `img/` – photography

Built by `tools/build.py` from the rendered IQ app site. Pin the footer to a commit SHA so browsers never keep an old copy.

## Live from IQ

Every page is read from Zach's IQ website when it is opened (`https://iq.equityunion.com/_mf/site-feed?host=<this site>&path=<page>`,
platform `Site\ConnectedSite`), so whatever changes in his IQ profile or website settings shows here within a minute:
communities (new ones get a page at `/resources/<slug>` and a place in the menu), awards, biography, headline, sections
and pages. `iq.js` applies the same rules as `tools/build.py` (links, forms to BoldTrail's contact form, live IDX hooks).
If IQ does not answer within 4 seconds, the bundled `pages/` are shown. Requires the site to be listed in IQ under
Agent website > Look > Your other website.
