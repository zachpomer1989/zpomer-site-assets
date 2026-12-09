"""Build the zpomer.equityunion.com assets from the rendered Luxury Editorial (luxury-01) agent site.

raw/   main#main of every page + the shell (header, menu, footer) as the IQ app rendered them
repo/  what jsDelivr serves: site.css (scoped), pages/*.html, shell.html, img/, zp.js, the app's scripts

Sample (fictional) content from the app's demo feed is removed here; zp.js fills those places with
live listings and live figures from Zach's BoldTrail IDX.
"""
import os, re, glob, json, subprocess
from bs4 import BeautifulSoup, Comment

RAW = '/home/claude/zp/build/raw'
DL = '/home/claude/zp/build/dl'
REPO = '/home/claude/zp/repo'
IMG = '/home/claude/zp/build/img_all'
OUTIMG = REPO + '/img'
os.makedirs(REPO + '/pages', exist_ok=True)
os.makedirs(REPO + '/js', exist_ok=True)

AREAS = ['Westlake Village', 'Calabasas', 'Woodland Hills', 'Tarzana', 'Encino', 'Sherman Oaks']
KEEP_PLACES = set(AREAS + ['Studio City', '91356', '91361', '91364', '91403', '91436', '91604', '91302', '91367', '91423', '91316'])
OFF_PLACES = {'Indian Wells', 'Rancho Mirage', 'Stevenson Ranch', 'Valencia', 'Agoura Hills', '92210', '92270', '91381', '91355', '91301'}
SEARCH = '/index.php?advanced=1&rtype=grid&' + '&'.join('areas[]=city:' + a.replace(' ', '+') for a in AREAS)

LINKS = {
    '/properties/': SEARCH, '/properties/&view=map': SEARCH.replace('rtype=grid', 'rtype=map'), '/properties/&saved=1': '/login.php',
    '/account/': '/login.php', '/account/#create': '/login.php', '/privacy-policy/': '/privacy.php', '/terms/': '/terms.php',
    '/cookie-policy/': '/privacy.php', '/home-valuation/': '/home-value', '/market-report/': '/market-insights',
}

# ------------------------------------------------------------------ images
SIZES_KEPT = [480, 768, 1200, 1600]
have = {}
for f in os.listdir(IMG):
    m = re.match(r'01_([A-Z0-9]+)_(\d+)\.webp$', f)
    if m:
        have.setdefault(m.group(1), set()).add(int(m.group(2)))
used = set()

def local(ulid, size):
    """local file for an IQ image at about this width (webp), or None"""
    s = sorted(x for x in have.get(ulid, ()) if x <= 1600) or sorted(have.get(ulid, ()))
    if not s:
        return None
    pick = min(s, key=lambda x: (abs(x - size), -x))
    name = '01_%s_%d.webp' % (ulid, pick)
    used.add(name)
    return '{{CDN}}/img/' + name

IQ = re.compile(r'https://iq\.equityunion\.com/wp-content/uploads/mf/01/([A-Z0-9]+)/(\d+)\.(webp|jpg|avif|png)')

def fix_images(soup):
    for src in soup.find_all('source'):
        if src.get('type') == 'image/avif':
            src.decompose(); continue
        ss = []
        for part in (src.get('srcset') or '').split(','):
            m = IQ.search(part)
            if not m:
                continue
            w = int(m.group(2))
            if w > 1600 or (w not in have.get(m.group(1), ())):
                continue
            ss.append(local(m.group(1), w) + ' %dw' % w)
        if ss:
            src['srcset'] = ', '.join(ss); src['type'] = 'image/webp'
        else:
            src.decompose()
    for img in soup.find_all('img'):
        m = IQ.search(img.get('src') or '')
        if m:
            img['src'] = local(m.group(1), int(m.group(2)))
        if img.get('srcset'):
            ss = []
            for part in img['srcset'].split(','):
                m = IQ.search(part)
                if m and int(m.group(2)) <= 1600 and int(m.group(2)) in have.get(m.group(1), ()):
                    ss.append(local(m.group(1), int(m.group(2))) + ' %sw' % m.group(2))
            if ss:
                img['srcset'] = ', '.join(ss)
            else:
                del img['srcset']
    for el in soup.find_all(attrs={'data-img': True}):
        m = IQ.search(el['data-img'])
        if m:
            el['data-img'] = local(m.group(1), 768)
    for el in soup.find_all(style=True):
        el['style'] = IQ.sub(lambda m: local(m.group(1), int(m.group(2))) or m.group(0), el['style'])


# ------------------------------------------------------------------ links + forms
def fix_links(soup):
    for a in soup.find_all(['a', 'form']):
        attr = 'href' if a.name == 'a' else 'action'
        h = a.get(attr)
        if not h:
            continue
        h = h.replace('&amp;', '&')
        if h in LINKS:
            a[attr] = LINKS[h]
        elif h.startswith('/properties/&city='):
            a[attr] = '/index.php?advanced=1&rtype=grid&areas[]=city:' + h.split('=', 1)[1].replace(' ', '+')
        elif h.startswith('/') and not h.startswith('//') and h != '/' and '?' not in h and '#' not in h:
            a[attr] = h.rstrip('/')
    for opt in soup.find_all('option'):
        v = (opt.get('value') or opt.get_text()).strip()
        if v in OFF_PLACES:
            opt.decompose()
    for f in soup.find_all('form'):
        if f.has_attr('data-inquiry'):
            kind = f.find('input', attrs={'name': 'kind'})
            f['data-zp-form'] = kind['value'] if kind and kind.get('value') else 'inquiry'
            del f['data-inquiry']
            f['action'] = '/contact.php'
            for h in f.find_all('input', type='hidden'):
                if not h.get('name', '').startswith('detail['):
                    h.decompose()
        if f.has_attr('data-account-preview'):
            del f['data-account-preview']


def strip_samples(soup, page):
    # sample cards, sample notes and demo "Draft preview" labels
    for el in soup.find_all(attrs={'data-id': re.compile('^SMP')}):
        el.decompose()
    for a in soup.find_all('a', href=re.compile('/property/SMP')):
        li = a.find_parent('li')
        (li or a).decompose()
    for n in soup.select('.sample-note'):
        n.decompose()
    for n in soup.select('.fl__s, .flm__s'):
        if 'Draft' in n.get_text():
            n.decompose()
    for b in soup.select('button.lc__save, .oh__save'):
        b.decompose()


# ------------------------------------------------------------------ live hooks (zp.js fills them)
def hooks_home(soup):
    fx = soup.select_one('section.fx')
    if fx:
        fx['data-zp-collection'] = ''
        lnk = fx.select_one('header .lnk')
        if lnk:
            lnk.contents[0].replace_with('All residences')
            lnk['data-zp-count-link'] = ''
    km = soup.select_one('section.km')
    if km:
        km['data-zp-market'] = ''
        dl = km.select_one('dl.km__list')
        divs = dl.find_all('div', recursive=False)
        labels = [('price', 'median list price'), ('size', 'median size, sq ft'), ('count', 'homes for sale')]
        for d, (k, lab) in zip(divs, labels):
            d.dt.string = 'San Fernando Valley · ' + lab
            d.dd['data-zp-kpi'] = k
            d.dd['data-count'] = '—'
            d.dd.string = '—'
        sc = km.select_one('.km__scope')
        if sc:
            sc.string = 'San Fernando Valley: homes for sale today across ' + ', '.join(AREAS[:-1]) + ' and ' + AREAS[-1] + ', from the MLS.'
        for t in km.select('.km__img + *, .km__n'):
            pass
    cx = soup.select_one('section.cx')
    if cx:
        lede = cx.select_one('.cx__lede')
        if lede:
            lede.string = 'Follow the line from stop to stop. Each one opens a guide to its restaurants, parks, schools and homes for sale.'
        for c in cx.select('.rt__count'):
            c.clear(); c.string = 'Guide'; c['class'] = ['rt__count', 'rt__count--g']
        for a in cx.select('a.rt__a'):
            a['aria-label'] = re.sub(r',\s*\d+ homes? for sale', '', a.get('aria-label', ''))
    # tiles under "Know the market" carry sample counts
    for g in soup.select('.km__go'):
        if g.b:
            g.b.decompose()
            for x in g.find_all(string=re.compile('for sale')):
                x.replace_with(re.sub(r'^\s*for sale\s*·\s*', '', x))
    for c in soup.select('.cc__foot b'):
        foot = c.parent
        c.decompose()
        for x in foot.find_all(string=re.compile('for sale')):
            x.replace_with('')
    ox = soup.select_one('section.ox')
    if ox:
        div = ox.select_one('.ox__a')
        if div and div.name == 'div':
            div.name = 'a'
            div['href'] = 'https://10960-bluffside-dr-unit-106.properties.equityunion.com/'
        for row in ox.select('.ox__row'):
            if not row.get_text(strip=True):
                row.decompose()


def hooks_community(soup, slug, name):
    art = soup.select_one('article.gd')
    art['data-zp-community'] = name
    mk = soup.select_one('.gd__mk')
    if mk is None:
        mk = BeautifulSoup(MK_TEMPLATE.replace('Encino', name), 'html.parser').section
        homes = soup.select_one('.gd__homes') or soup.select_one('.gd__area')
        homes.insert_before(mk)
    mk['data-zp-kpis'] = name
    dl = mk.select_one('dl.gd__kpis')
    labels = [('price', 'median list price'), ('size', 'median size, sq ft'), ('count', 'for sale')]
    for d, (k, lab) in zip(dl.find_all('div', recursive=False), labels):
        d.dt.string = name + ' · ' + lab
        d.dd['data-zp-kpi'] = k
        d.dd.string = '—'
    rng = mk.select_one('.range')
    if rng:
        rng['data-zp-range'] = ''
        for c in ('range__lo', 'range__md', 'range__hi'):
            rng.select_one('.' + c).string = ''
    src = mk.select_one('.gd__src')
    if src:
        src.string = ''
        src['data-zp-src'] = ''
    homes = soup.select_one('.gd__homes')
    if homes:
        grid = homes.select_one('ul.gd__grid')
        if grid is None:
            grid = soup.new_tag('ul', attrs={'class': 'gd__grid', 'role': 'list'})
            (homes.select_one('.mls-note') or homes.select_one('.wrap')).insert_before(grid) if homes.select_one('.mls-note') else homes.select_one('.wrap').append(grid)
        grid.clear()
        grid['data-zp-homes'] = name
        for e in homes.select('.gd__empty, .empty'):
            e.decompose()
        mls = homes.select_one('.mls-note')
        if mls:
            mls.string = 'Listing information is deemed reliable but not guaranteed and should be independently verified.'
    shots = soup.select_one('.gd__shots-in')
    if shots and not shots.select_one('li[data-zp-shot]'):
        li = soup.new_tag('li', attrs={'data-reveal': 'zoom', 'data-zp-shot': name, 'hidden': ''})
        shots.insert(0, li)
    for c in soup.select('.cc__foot b'):
        foot = c.parent
        c.decompose()
        for x in foot.find_all(string=re.compile('for sale')):
            x.replace_with('')


MK_TEMPLATE = ''


def hooks_market(soup):
    mr = soup.select_one('section.mr')
    mr['data-zp-report'] = ''
    which = mr.select_one('.mr__which')
    which['data-zp-which'] = ''
    labels = [('price', 'median list price'), ('count', 'homes for sale'), ('size', 'median size, sq ft'), ('beds', 'median bedrooms')]
    for d, (k, lab) in zip(mr.select('dl.mr__kpis > div'), labels):
        d.dt.string = 'San Fernando Valley · ' + lab
        d.dt['data-zp-lab'] = lab
        d.dd['data-zp-kpi'] = k
        d.dd['data-count'] = '—'
        d.dd.string = '—'
    sc = mr.select_one('.mr__scope')
    sc['data-zp-scope'] = ''
    sc.string = ''
    for li in mr.select('ul.ladder li, ul.cols li'):
        li['style'] = '--v:0'
        li.b.string = '—'
    mr.select_one('ul.ladder')['data-zp-ladder'] = ''
    mr.select_one('ul.cols')['data-zp-beds'] = ''
    t = mr.select_one('.mr__types')
    if t:
        t.decompose()
    note = mr.select_one('.mr__note')
    if note:
        note.contents[0].replace_with('Figures cover active listings on the MLS today, not closed sales. ')
        note['data-zp-note'] = ''


def hooks_open_houses(soup):
    oh = soup.select_one('section.oh')
    w = oh.select_one('.wrap')
    w.clear()
    w['data-zp-openhouses'] = ''


def page_tweaks(key, soup):
    for c in soup.select('.rt__count'):
        c.clear(); c.string = 'Guide'; c['class'] = ['rt__count', 'rt__count--g']
    for a in soup.select('a.rt__a'):
        a['aria-label'] = re.sub(r',\s*\d+ homes? for sale', '', a.get('aria-label', ''))
    if key == 'home':
        hooks_home(soup)
    elif key.startswith('communities__'):
        slug = key.split('__')[1]
        hooks_community(soup, slug, soup.select_one('article.gd h1').get_text(' ', strip=True))
    elif key == 'market-report':
        hooks_market(soup)
    elif key == 'listing-alerts':
        ul = soup.select_one('ul.bars')
        ul.clear()
        ul['data-zp-bars'] = ''
        for a in AREAS:
            li = BeautifulSoup('<li style="--v:0"><a href="/index.php?advanced=1&rtype=grid&areas[]=city:%s"><span>%s</span><b>—</b></a></li>' % (a.replace(' ', '+'), a), 'html.parser').li
            li['data-zp-area'] = a
            ul.append(li)
        sel = soup.select_one('select[name="detail[Areas]"]')
        have_opts = [o.get_text() for o in sel.find_all('option')]
        if 'Calabasas' not in have_opts:
            o = soup.new_tag('option'); o.string = 'Calabasas'
            sel.find_all('option')[1].insert_before(o)
    elif key == 'open-houses':
        hooks_open_houses(soup)
    elif key == 'communities':
        for c in soup.select('.hub [class*=count], .hub b'):
            if re.search(r'^\d+$', c.get_text(strip=True)):
                p = c.parent; c.decompose()
                for x in p.find_all(string=re.compile('for sale')):
                    x.replace_with(re.sub(r'\s*for sale', '', x))


def fix_text(soup):
    for x in soup.find_all(string=re.compile('IDX Broker')):
        x.replace_with(re.sub(r'\s*via IDX Broker', '', x))


def html_of(soup):
    s = str(soup)
    return s


def build():
    global MK_TEMPLATE
    enc = BeautifulSoup(open(RAW + '/page_communities__encino.html').read(), 'html.parser')
    MK_TEMPLATE = str(enc.select_one('.gd__mk'))

    pages = {}
    for f in sorted(glob.glob(RAW + '/page_*.html')):
        key = os.path.basename(f)[5:-5]
        if key in ('properties', 'account'):
            continue
        soup = BeautifulSoup(open(f).read(), 'html.parser')
        for c in soup.find_all(string=lambda t: isinstance(t, Comment)):
            c.extract()
        strip_samples(soup, key)
        page_tweaks(key, soup)
        fix_images(soup)
        fix_links(soup)
        fix_text(soup)
        main = soup.find('main') or soup
        inner = main.decode_contents() if main.name == 'main' else str(main)
        attrs = {k: v for k, v in (main.attrs.items() if main.name == 'main' else [])}
        pages[key] = (attrs, inner)
        open(REPO + '/pages/%s.html' % key, 'w').write(inner)

    # shell
    parts = {}
    for name in ('header', 'menu', 'footer'):
        soup = BeautifulSoup(open(RAW + '/shell_%s.txt' % name).read(), 'html.parser')
        for x in soup.select('section.mfc, template, script'):
            x.decompose()
        strip_samples(soup, name)
        fix_images(soup)
        fix_links(soup)
        parts[name] = str(soup)
    tail = BeautifulSoup(open(RAW + '/shell_tail.txt').read(), 'html.parser')
    emark = str(tail.find('template', id='mf-emark') or '')
    shell = parts['header'] + '\n<!--MENU-->' + parts['menu'] + '\n<!--MAIN-->\n' + parts['footer'] + '\n' + emark
    open(REPO + '/pages/_shell.html', 'w').write(shell)
    json.dump({k: v[0] for k, v in pages.items()}, open(REPO + '/pages/_main-attrs.json', 'w'))

    # css
    subprocess.run(['node', '/home/claude/zp/tools/scope.mjs', REPO + '/site.css', RAW + '/style_home.css', RAW + '/style_communities__westlake-village.css'], check=True)
    css = open(REPO + '/site.css').read()
    css = IQ.sub(lambda m: (local(m.group(1), int(m.group(2))) or m.group(0)).replace('{{CDN}}/img/', 'img/'), css)
    open(REPO + '/site.css', 'w').write(css)

    # the app's own scripts, unchanged
    for src, dst in (('_shared_base.js', 'base.js'), ('_shared_agent.js', 'agent.js'), ('agent_luxury-01_script.js', 'luxury.js')):
        open(REPO + '/js/' + dst, 'w').write(open(DL + '/' + src).read())

    # prune images nothing references
    import shutil
    shutil.rmtree(OUTIMG, ignore_errors=True); os.makedirs(OUTIMG)
    for f in used:
        shutil.copy(IMG + '/' + f, OUTIMG + '/' + f)
    removed = len(os.listdir(IMG)) - len(used)
    left = sum(os.path.getsize(OUTIMG + '/' + f) for f in os.listdir(OUTIMG))
    print('pages', len(pages), 'images used', len(used), 'removed', removed, 'img MB %.1f' % (left / 1e6))
    leftover = subprocess.run(['grep', '-rlE', 'SMP-|iq\\.equityunion\\.com|ample listing|Draft preview|Indian Wells', REPO + '/pages', REPO + '/site.css'], capture_output=True, text=True).stdout
    print('leftovers:', leftover or 'none')


if __name__ == '__main__':
    build()
