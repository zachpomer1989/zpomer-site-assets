// Scope the Luxury Editorial stylesheet so it only reaches inside .zp-root on a BoldTrail page.
//   html/body/:root and their state classes become conditions on the real <html>/<body>,
//   and every rule is pinned under .zp-root. rem -> px (BoldTrail may change the root size).
import fs from 'fs';
import postcss from 'postcss';
import parser from 'postcss-selector-parser';

const [, , out, ...inputs] = process.argv;
const HTMLC = new Set(['js', 't-residential-03', 'theme-light', 'no-js']);
const BODYC = new Set(['site', 'site--agent', 'site--tpl-residential-03', 'menu-open', 'is-deep', 'is-scrolled']);
const ROOT = '.zp-root';

// union of the input sheets, keeping the first occurrence of each identical rule
const seen = new Set();
const merged = postcss.root();
for (const f of inputs) {
  const r = postcss.parse(fs.readFileSync(f, 'utf8'));
  r.each((n) => { const k = n.toString(); if (seen.has(k)) return; seen.add(k); merged.append(n.clone()); });
}

function rootish(compound) {
  // compound: array of nodes between combinators; returns {h:[],b:[]} or null
  const h = [], b = [];
  for (const n of compound) {
    if (n.type === 'tag' && n.value === 'html') continue;
    if (n.type === 'attribute' && compound.some((x) => x.type === 'tag' && x.value === 'html')) continue; // html[class]: the real <html>
    if (n.type === 'tag' && n.value === 'body') { b.push(''); continue; }
    if (n.type === 'pseudo' && n.value === ':root') continue;
    if (n.type === 'class' && HTMLC.has(n.value)) { h.push(n.value); continue; }
    if (n.type === 'class' && BODYC.has(n.value)) { b.push(n.value); continue; }
    return null;
  }
  return { h, b };
}

function scopeSel(sel) {
  return parser((selectors) => {
    selectors.each((s) => {
      const nodes = s.nodes.slice();
      const h = new Set(), b = new Set();
      let i = 0, consumed = false;
      while (i < nodes.length) {
        let j = i; const comp = [];
        while (j < nodes.length && nodes[j].type !== 'combinator') comp.push(nodes[j++]);
        const r = comp.length ? rootish(comp) : null;
        if (!r) break;
        r.h.forEach((x) => h.add(x)); r.b.forEach((x) => x && b.add(x));
        consumed = true;
        i = j;
        if (i < nodes.length) {
          if (nodes[i].value.trim() !== '') break; // child/sibling combinators after root: stop (rare)
          i++;
        }
      }
      const rest = nodes.slice(i).map(String).join('').trim();
      const pre = (h.size ? 'html' + [...h].map((x) => '.' + x).join('') + ' ' : '') + (b.size ? 'body' + [...b].map((x) => '.' + x).join('') + ' ' : '');
      const out = pre + ROOT + (rest ? ' ' + rest : '');
      s.replaceWith(parser.selector({ value: '' }).append(parser.string({ value: out })));
      void consumed;
    });
  }).processSync(sel);
}

merged.walkRules((rule) => {
  const p = rule.parent;
  if (p && p.type === 'atrule' && /keyframes/i.test(p.name)) return;
  rule.selector = scopeSel(rule.selector);
});
merged.walkDecls((d) => {
  if (d.value.includes('rem')) d.value = d.value.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => +(parseFloat(n) * 16).toFixed(3) + 'px');
});
let css = merged.toString();
css = ROOT + '{box-sizing:border-box}\n' + css;
fs.writeFileSync(out, css);
console.log('wrote', out, css.length);
