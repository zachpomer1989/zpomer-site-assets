"""Build bt-scoped.css: BoldTrail's cross-origin theme stylesheets with every selector
constrained so it can't reach inside the Sand + Stone markup (.ss-root). ss.js loads this
copy and disables the originals on pages it manages."""
import re, os
from urllib.parse import urljoin

SRC = '/home/claude/ss/src/bt'
OUT = '/home/claude/zp/repo/bt-scoped.css'
S3 = 'https://kunversion-frontend-custom.s3.amazonaws.com/'
CF = 'https://d133rs42u5tbg.cloudfront.net/hero/assets/css/'
NOT = ':not(:where(.ss-root,.ss-root *))'  # :where keeps original specificity

FILES = [  # (local file, original URL) in the order the browser applies them
    ('hero-libraries.css', CF + 'hero-libraries.css'),
    ('kv-custom-colors.css', CF + 'kv-custom-colors.css'),
    ('imp_templates_help_ps.css', S3 + 'templates/help/ps.css'),
    ('imp_components_listings_clean.css', S3 + 'components/listings/clean.css'),
    ('imp_overwrites_search-bar_minimal.v2.css', S3 + 'overwrites/search-bar/minimal.v2.css'),
    ('ps.css', S3 + 'veronica-fiorella/ps.css'),
]

PSEUDO_EL = re.compile(r'(::?(?:before|after|placeholder|selection|first-line|first-letter|marker|-webkit-[a-z-]+|-moz-[a-z-]+|-ms-[a-z-]+))+\s*$', re.I)

def split_sel(sel):
    parts, depth, cur = [], 0, ''
    for ch in sel:
        if ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        if ch == ',' and depth == 0:
            parts.append(cur); cur = ''
        else:
            cur += ch
    parts.append(cur)
    return [p.strip() for p in parts if p.strip()]

def scope_part(p):
    if re.match(r'^(html|body|:root)$', p, re.I):
        return p  # document-level rules stay (they only touch html/body)
    m = PSEUDO_EL.search(p)
    if m:
        return p[:m.start()] + NOT + p[m.start():]
    return p + NOT

def rewrite(css, base):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    def fix_url(m):
        u = m.group(2).strip()
        if u.startswith(('data:', 'http:', 'https:', '//', '#')):
            return m.group(0)
        return 'url(%s%s%s)' % (m.group(1), urljoin(base, u), m.group(1))
    css = re.sub(r'url\(\s*([\'"]?)([^\'")]+)\1\s*\)', fix_url, css)
    def fix_font(m):
        v = m.group(1)
        if re.search(r'awesome|icon|glyph|slick|fontello|kvcore|material', v, re.I):
            return m.group(0)
        if re.search(r'Jost|Cormorant|Garamond|Georgia|Helvetica|Arial|Times|serif', v, re.I):
            return 'font-family:"Lato",sans-serif' + (m.group(2) or '')
        return m.group(0)
    pass  # keep BoldTrail's own fonts
    imports = re.findall(r'@import\s+url\([^)]*\)[^;]*;', css)
    css = re.sub(r'@import\s+url\([^)]*\)[^;]*;', '', css)
    return [i for i in imports if 'fonts.googleapis' in i], scope(css)

def scope(css):
    res, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        head = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        body = css[j + 1:k - 1]
        if head.startswith(('@media', '@supports')):
            res.append(head + '{' + scope(body) + '}')
        elif head.startswith('@'):
            res.append(head + '{' + body + '}')
        elif head:
            try:
                sel = ','.join(scope_part(p) for p in split_sel(head))
            except Exception:
                sel = head
            res.append(sel + '{' + body + '}')
        i = k
    return ''.join(res)

out, fonts = [], []
for f, url in FILES:
    imps, css = rewrite(open(os.path.join(SRC, f), encoding='utf-8', errors='ignore').read(), url)
    fonts += imps
    out.append('/* %s */\n%s' % (url, css))
open(OUT, 'w').write(''.join(dict.fromkeys(fonts)) + '\n' + '\n'.join(out))
print(os.path.getsize(OUT), 'bytes')
