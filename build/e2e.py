"""End-to-end tests for whole Nowhere apps: prompt -> app -> real interactions -> full page reload -> offline.
Each scenario runs several times in a fresh browser profile; outcomes must be identical every run.

  python3 e2e.py [base_url] [--runs N] [--live] [--only name]

By default the web sources (Wikipedia, Archive.org, OpenStreetMap) are served from deterministic fixtures
shaped like the real APIs, so runs are comparable. --live hits the real services instead (exact-title checks are skipped)."""
import asyncio, io, json, math, re, sys, time, urllib.parse as up
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw

args = sys.argv[1:]
BASE = next((a for a in args if a.startswith('http')), 'http://localhost:8123/')
RUNS = int(args[args.index('--runs') + 1]) if '--runs' in args else 3
LIVE = '--live' in args
ONLY = args[args.index('--only') + 1] if '--only' in args else None

# ---------------- fixtures shaped like the real APIs ----------------
PLACES = [  # real landmarks, approximate coordinates
  (101, 'New York City Hall', 40.7128, -74.0060), (102, 'Woolworth Building', 40.7124, -74.0083),
  (103, 'One World Trade Center', 40.7130, -74.0132), (104, 'Brooklyn Bridge', 40.7061, -73.9969),
  (105, 'Charging Bull', 40.7056, -74.0134), (106, 'Washington Square Park', 40.7308, -73.9973),
  (107, 'Stonewall Inn', 40.7338, -74.0021), (108, 'Chelsea Market', 40.7424, -74.0061),
  (109, 'Flatiron Building', 40.7411, -73.9897), (110, 'Empire State Building', 40.7484, -73.9857)]
def km(a, b, c, d): return 6371 * 2 * math.asin(math.sqrt(math.sin(math.radians(c - a) / 2) ** 2 + math.cos(math.radians(a)) * math.cos(math.radians(c)) * math.sin(math.radians(d - b) / 2) ** 2))
def png(text, size=(256, 256), bg=(54, 70, 62)):
    im = Image.new('RGB', size, bg); d = ImageDraw.Draw(im)
    for i in range(0, size[0], 32): d.line([(i, 0), (i, size[1])], fill=(64, 82, 72))
    for i in range(0, size[1], 32): d.line([(0, i), (size[0], i)], fill=(64, 82, 72))
    d.rectangle([0, 0, size[0] - 1, size[1] - 1], outline=(90, 110, 98)); d.text((8, 8), text, fill=(190, 200, 192))
    b = io.BytesIO(); im.save(b, 'PNG'); return b.getvalue()
_png = {}
def cpng(k, **kw):
    if k not in _png: _png[k] = png(k, **kw)
    return _png[k]
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def fixture(url):
    u = up.urlparse(url); q = up.parse_qs(u.query)
    if u.netloc == 'tile.openstreetmap.org': return 'image/png', cpng(u.path.strip('/').replace('.png', ''))
    if u.netloc == 'upload.wikimedia.org' or '/services/img/' in u.path: return 'image/png', cpng(u.path.rsplit('/', 1)[-1], size=(320, 200), bg=(80, 92, 84))
    if 'wikipedia.org' in u.netloc and u.path.startswith('/api/rest_v1/page/summary/'):
        title = up.unquote(u.path.rsplit('/', 1)[-1]).replace('_', ' ')
        p = next((x for x in PLACES if x[1] == title), None)
        body = {'title': title, 'extract': f'{title} is a fixture article used by Nowhere’s end-to-end tests.', 'thumbnail': {'source': f'https://upload.wikimedia.org/fixture/{slug(title)}.png', 'width': 320, 'height': 200}}
        if p: body['coordinates'] = {'lat': p[2], 'lon': p[3]}
        return 'application/json', json.dumps(body)
    if 'wikipedia.org' in u.netloc and u.path == '/w/api.php':
        if q.get('list') == ['geosearch']:
            lat, lon = map(float, q['gscoord'][0].split('|'))
            hits = sorted(({'pageid': i, 'ns': 0, 'title': t, 'lat': a, 'lon': b, 'dist': round(km(lat, lon, a, b) * 1000, 1)} for i, t, a, b in PLACES if km(lat, lon, a, b) < 10), key=lambda h: h['dist'])
            return 'application/json', json.dumps({'batchcomplete': '', 'query': {'geosearch': hits[:int(q.get('gslimit', ['10'])[0])]}})
        if q.get('list') == ['search']:
            s = q['srsearch'][0]
            hits = [{'ns': 0, 'title': f'{s.title()} ({n})' if n else s.title(), 'pageid': 5000 + n, 'snippet': f'<span class="searchmatch">{s}</span> fixture result {n} &quot;quoted&quot;'} for n in range(8)]
            return 'application/json', json.dumps({'batchcomplete': '', 'query': {'searchinfo': {'totalhits': 8}, 'search': hits}})
    if u.netloc == 'archive.org' and u.path == '/advancedsearch.php':
        s = q.get('q', [''])[0]
        docs = [{'identifier': f'{slug(s)}-{i:02d}', 'title': f'{s.title()} episode {i}', 'year': str(1940 + i), 'mediatype': 'audio'} for i in range(1, 13)]
        return 'application/json', json.dumps({'responseHeader': {'status': 0}, 'response': {'numFound': 12, 'start': 0, 'docs': docs}})
    if u.netloc == 'archive.org' and u.path.startswith('/metadata/'):
        ident = u.path.rsplit('/', 1)[-1]
        return 'application/json', json.dumps({'metadata': {'identifier': ident, 'title': ident.replace('-', ' ').title(), 'creator': 'Fixture Radio Network', 'date': '1944', 'description': '<p>An <b>old</b> broadcast.</p>'}})
    if u.netloc == 'nominatim.openstreetmap.org':
        s = q.get('q', [''])[0].lower()
        return 'application/json', json.dumps([{'display_name': 'Bushwick, Brooklyn, Kings County, New York, United States', 'lat': '40.6944', 'lon': '-73.9213'}] if 'bushwick' in s else [])
    return None

HOSTS = re.compile(r'^https://([a-z-]+\.)?(wikipedia|wikimedia)\.org/|^https://upload\.wikimedia\.org/|^https://archive\.org/|^https://(tile|nominatim)\.openstreetmap\.org/')

class Net:
    def __init__(self): self.log = []; self.offline = False
    async def handle(self, route):
        url = route.request.url; self.log.append(url)
        if self.offline: return await route.abort('internetdisconnected')
        if LIVE: return await route.continue_()
        r = fixture(url)
        if not r: return await route.fulfill(status=404, body='no fixture')
        ct, body = r
        await route.fulfill(status=200, body=body, headers={'content-type': ct, 'access-control-allow-origin': '*'})
    def count(self, pat): return sum(1 for u in self.log if re.search(pat, u))

# ---------------- helpers ----------------
class Fail(Exception): pass
def check(cond, msg):
    if not cond: raise Fail(msg)

async def wait(page, cond_js, arg=None, timeout=15000):
    await page.wait_for_function(cond_js, arg=arg, timeout=timeout)
async def fwait(page, cond_js, timeout=15000):
    await (await frame(page)).wait_for_function(cond_js, timeout=timeout)

def F(page): return page.frame_locator('#frame')
async def frame(page): return await (await page.query_selector('#frame')).content_frame()

async def make(page, prompt):
    await page.fill('#prompt', prompt); await page.press('#prompt', 'Enter')
    await wait(page, '() => window.__nwTest && !__nwTest.isBusy() && document.querySelector("#stage.has")', timeout=30000)
    check(not await page.evaluate("document.querySelector('#crash').classList.contains('on')"), 'app crashed after making: ' + await page.inner_text('#crash span'))

async def hold(page, loc, ms=700, dx=0, dy=0):
    await loc.scroll_into_view_if_needed()
    b = await loc.bounding_box(); check(b, 'nothing to hold')
    x, y = b['x'] + b['width'] / 2 + dx, b['y'] + b['height'] / 2 + dy
    await page.mouse.move(x, y); await page.mouse.down(); await page.wait_for_timeout(ms); await page.mouse.up()
    await page.wait_for_timeout(150)

async def drag(page, loc, dx, dy):
    b = await loc.bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    await page.mouse.move(x, y); await page.mouse.down()
    for i in range(1, 11): await page.mouse.move(x + dx * i / 10, y + dy * i / 10); await page.wait_for_timeout(16)
    await page.mouse.up(); await page.wait_for_timeout(700)

async def rows(page): return [re.sub(r'\n\s*\n+', '\n', t).strip() for t in await F(page).locator('.nw-item').all_inner_texts()]
async def reload(page, ready):
    await page.wait_for_timeout(150)
    await page.reload(); await wait(page, '() => window.__nwTest && document.querySelector("#stage.has")')
    await F(page).locator(ready).first.wait_for(timeout=15000)
    await page.wait_for_timeout(400)
async def errors(page): return await page.evaluate('__nwErrors.slice()')
async def sheet_btn(page, text): await F(page).locator('.nw-sheet button', has_text=re.compile('^' + re.escape(text) + '$')).click()
async def toolbar_btn(page, pat): await F(page).locator('.nw-head button, button.nw-quiet').filter(has_text=re.compile(pat)).first.click()

# ---------------- scenarios: each returns a signature of what it observed ----------------
async def s_todo(page, net):
    await make(page, 'a todo list for chores')
    f = F(page); inp = f.locator('input[placeholder="Add a task"]')
    items = ['Take out recycling', 'Call the landlord', 'Fix bike brakes', 'Water the basil', 'Return library books']
    for t in items: await inp.fill(t); await inp.press('Enter')
    check(await rows(page) == items, f'rows after adding: {await rows(page)}')
    await f.locator('.nw-item', has_text='Call the landlord').click(); await f.locator('.nw-item', has_text='Water the basil').click()
    check(await f.get_by_text('3 left').count() == 1, 'expected “3 left”')
    await hold(page, f.locator('.nw-item', has_text='Fix bike brakes'))
    await f.locator('.nw-sheet input').fill('Fix bike brakes and lights'); await sheet_btn(page, 'Save')
    await hold(page, f.locator('.nw-item', has_text='Return library books')); await sheet_btn(page, 'Delete')
    check(len(await rows(page)) == 4, f'after delete: {await rows(page)}')
    await f.get_by_role('button', name='Clear done').click()
    final = await rows(page)
    check(final == ['Take out recycling', 'Fix bike brakes and lights'], f'after clear done: {final}')
    await reload(page, '.nw-item')
    check(await rows(page) == final, f'after reload: {await rows(page)}')
    return {'rows': final}

async def s_notes(page, net):
    await make(page, 'notes I can search')
    f = F(page)
    for title, body in [('Recipe ideas', 'Miso squash, lentil soup'), ('Book list', 'The Dispossessed'), ('Bike route', 'Along the river to the park')]:
        await f.get_by_role('button', name='New').click()
        await f.locator('.nw-sheet input').fill(title); await f.locator('.nw-sheet textarea').fill(body); await sheet_btn(page, 'Save')
    check([r.split('\n')[0] for r in await rows(page)] == ['Bike route', 'Book list', 'Recipe ideas'], f'order: {await rows(page)}')
    await f.locator('input[placeholder="Search notes"]').fill('river')
    check([r.split('\n')[0] for r in await rows(page)] == ['Bike route'], f'search “river”: {await rows(page)}')
    await f.locator('input[placeholder="Search notes"]').fill('')
    await f.locator('.nw-item', has_text='Book list').click()
    await f.locator('.nw-sheet textarea').fill('The Dispossessed, Kindred'); await sheet_btn(page, 'Save')
    await f.locator('.nw-item', has_text='Recipe ideas').click(); await sheet_btn(page, 'Delete')
    final = [r.replace('\n', ' | ') for r in await rows(page)]
    check(final == ['Bike route | Along the river to the park', 'Book list | The Dispossessed, Kindred'], f'final: {final}')
    await reload(page, '.nw-item')
    check([r.replace('\n', ' | ') for r in await rows(page)] == final, 'notes changed after reload')
    return {'rows': final}

async def s_wiki_map(page, net):
    await make(page, 'a map of wikipedia articles nearby')
    f = F(page); m = f.locator('.nw-map')
    await fwait(page, "() => document.querySelectorAll('img.nw-tile[src]').length >= 4 && document.querySelectorAll('.nw-pin').length > 0")
    tiles = await f.locator('img.nw-tile[src]').count(); pins = await f.locator('.nw-pin').count()
    check(tiles >= 4, f'only {tiles} tiles drew')
    if not LIVE: check(pins == 10, f'{pins} pins, expected 10'); check(await f.get_by_text('10 articles nearby').count() == 1, 'status line')
    target = await (await frame(page)).evaluate("() => { const r = document.querySelector('.nw-map').getBoundingClientRect(); const p = [...document.querySelectorAll('.nw-pin')].find(e => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; return x > r.left + 30 && x < r.right - 60 && y > r.top + 30 && y < r.bottom - 30 }); return p && p.title }")
    check(target, 'no pin inside the visible map')
    await f.locator(f'.nw-pin[title="{target}"]').click()
    await f.locator('.nw-sheet h2', has_text=target).wait_for()
    if not LIVE: await f.get_by_text('fixture article used by Nowhere').wait_for()
    await fwait(page, "() => !!document.querySelector('.nw-sheet img[src]')")
    await sheet_btn(page, 'Save'); await sheet_btn(page, 'Close')
    check(await f.get_by_role('button', name='Saved 1').count() == 1, 'saved count')
    g0 = net.count(r'list=geosearch'); c0 = await m.get_attribute('data-center')
    await drag(page, m, -160, 60)
    check(await m.get_attribute('data-center') != c0, 'dragging didn’t move the map')
    await page.wait_for_timeout(500)
    check(net.count(r'list=geosearch') > g0, 'panning didn’t look around again')
    c1 = await m.get_attribute('data-center')
    await drag(page, f.locator('.nw-pin').first, 0, -80)
    check(await m.get_attribute('data-center') != c1, 'dragging from a pin didn’t move the map')
    check(await f.locator('.nw-sheet').count() == 0, 'dragging from a pin opened it')
    await f.get_by_role('button', name='Zoom in').click(); await page.wait_for_timeout(800)
    z = int(await m.get_attribute('data-zoom'))
    check(z == 15, f'zoom is {z}'); check(net.count(r'tile\.openstreetmap\.org/15/') > 0, 'no z15 tiles requested')
    await f.locator('input[placeholder="Go to a place"]').fill('Bushwick'); await f.locator('input[placeholder="Go to a place"]').press('Enter')
    await (fwait(page, "() => { const m = document.querySelector('.nw-map'); return m && Math.abs(parseFloat(m.dataset.center) - 40.6944) < 0.002 }", timeout=8000) if not LIVE else page.wait_for_timeout(3000))
    center = await m.get_attribute('data-center')
    await reload(page, '.nw-map')
    check(await f.get_by_role('button', name='Saved 1').count() == 1, 'saved count lost on reload')
    after = await f.locator('.nw-map').get_attribute('data-center')
    check(after == center, f'center {center} became {after} after reload')
    await f.get_by_role('button', name='Saved 1').click()
    saved = await rows(page)
    check(saved == [target], f'saved list: {saved}')
    tiles_total = net.count(r'tile\.openstreetmap'); dup = len(net.log) - len(set(net.log))
    return {'pins': pins if not LIVE else '>0', 'saved': saved, 'center': center if not LIVE else 'moved', 'zoom': z, 'tile_requests_ok': tiles_total < 120, 'duplicate_requests': dup}

async def s_archive(page, net):
    await make(page, 'search the internet archive for old radio shows')
    f = F(page)
    await f.locator('.nw-item').first.wait_for()
    if not LIVE: check(await f.get_by_text('12 results').count() == 1, 'default search should show 12 results')
    inp = f.locator('input[placeholder="Search the Internet Archive"]')
    await inp.fill('jazz'); await inp.press('Enter')
    await f.locator('.nw-item', has_text=re.compile('jazz', re.I)).first.wait_for()
    await fwait(page, "() => document.querySelectorAll('.nw-item img[src]').length >= 3")
    first = (await rows(page))[0].split('\n')[0]
    await f.locator('.nw-item').first.click()
    if not LIVE:
        await f.get_by_text('Fixture Radio Network · 1944').wait_for(); await f.get_by_text('An old broadcast.').wait_for()
    await sheet_btn(page, 'Favorite'); await sheet_btn(page, 'Close')
    await hold(page, f.locator('.nw-item').nth(2))
    check(await f.get_by_role('button', name='Favorites 2').count() == 1, 'favorites count after two saves')
    await f.get_by_role('button', name='Favorites 2').click()
    check(len(await rows(page)) == 2, f'favorites list: {await rows(page)}')
    await hold(page, f.locator('.nw-item').nth(1))
    favs = [r.split('\n')[0] for r in await rows(page)]
    check(len(favs) == 1, f'after unfavorite: {favs}')
    await reload(page, '.nw-item')
    check(await f.get_by_role('button', name='Favorites 1').count() == 1, 'favorites lost on reload')
    check(await inp.input_value() == 'jazz', 'query not kept')
    n_online = len(await rows(page))
    # Offline: everything this app showed must come back from Nowhere's cache.
    net.offline = True
    await reload(page, '.nw-item')
    n_offline = len(await rows(page))
    check(n_offline == n_online, f'offline showed {n_offline} results, online {n_online}')
    await fwait(page, "() => document.querySelectorAll('.nw-item img[src]').length >= 3")
    net.offline = False
    return {'first': first if not LIVE else 'ok', 'favorites': favs if not LIVE else len(favs), 'offline_results': n_offline}

async def s_reader(page, net):
    await make(page, 'a wikipedia reading list')
    f = F(page); inp = f.locator('input[placeholder="Search Wikipedia"]')
    await inp.fill('Brooklyn'); await inp.press('Enter')
    await f.locator('.nw-item').first.wait_for()
    hits = [r.split('\n')[0] for r in await rows(page)]
    if not LIVE: check(len(hits) == 8 and hits[0] == 'Brooklyn', f'hits: {hits}'); check('<span' not in ' '.join(await rows(page)), 'HTML leaked from snippets')
    await hold(page, f.locator('.nw-item').nth(0)); await hold(page, f.locator('.nw-item').nth(1))
    await f.locator('.nw-item').nth(2).click()
    await f.locator('.nw-sheet p').filter(has_text=re.compile('.{10}')).first.wait_for()
    await sheet_btn(page, 'Add to list'); await sheet_btn(page, 'Close')
    check(await f.get_by_role('button', name='List 3').count() == 1, 'three on the list')
    await f.get_by_role('button', name='List 3').click()
    await f.locator('.nw-item').nth(0).click()
    check(await f.get_by_text('2 to read').count() == 1, 'marking read')
    await hold(page, f.locator('.nw-item').nth(1)); await sheet_btn(page, 'Remove from list')
    final = await rows(page)
    check(len(final) == 2, f'list after remove: {final}')
    await reload(page, '.nw-head')
    check(await f.get_by_role('button', name='List 1').count() == 1, 'reading list not kept')
    return {'hits': hits if not LIVE else len(hits), 'list': final if not LIVE else len(final)}

async def s_places(page, net):
    await make(page, 'pins on a map with notes')
    f = F(page); m = f.locator('.nw-map')
    await fwait(page, "() => document.querySelectorAll('img.nw-tile[src]').length >= 4")
    async def drop(name, note, dx, dy):
        await hold(page, m, 800, dx, dy)
        await f.locator('.nw-sheet h2', has_text='New pin').wait_for()
        await f.locator('.nw-sheet input').fill(name); await f.locator('.nw-sheet textarea').fill(note); await sheet_btn(page, 'Save')
    await drop('Good coffee', 'Oat flat white', 0, 0)
    await drop('Quiet bench', 'Shade after 3pm', 90, -70)
    check(await f.locator('.nw-pin').count() == 2, 'two pins')
    await hold(page, f.locator('.nw-pin[title="Good coffee"]'))
    await f.locator('.nw-sheet h2', has_text='Edit pin').wait_for()
    await f.locator('.nw-sheet input').fill('Great coffee'); await sheet_btn(page, 'Save')
    await f.locator('.nw-pin[title="Quiet bench"]').click()
    await f.locator('.nw-card', has_text='Shade after 3pm').wait_for()
    await hold(page, f.locator('.nw-card')); await sheet_btn(page, 'Delete')
    titles = sorted([await p.get_attribute('title') for p in await f.locator('.nw-pin').all()])
    check(titles == ['Great coffee'], f'pins: {titles}')
    await drag(page, m, 120, 40)
    center = await m.get_attribute('data-center')
    await reload(page, '.nw-map')
    titles2 = [await p.get_attribute('title') for p in await f.locator('.nw-pin').all()]
    check(titles2 == ['Great coffee'], f'pins after reload: {titles2}')
    check(await f.locator('.nw-map').get_attribute('data-center') == center, 'map position not kept')
    await f.locator('.nw-pin').click(); await f.get_by_text('Oat flat white').wait_for()
    return {'pins': titles2, 'note': 'Oat flat white'}

GUARD_APP = """```jsx
import { useState, useEffect } from 'react'
import { Screen, Muted, get } from 'nowhere'
export default function App() {
  const [a, setA] = useState('…'), [b, setB] = useState('…')
  useEffect(() => { get('https://example.com/data.json').then(() => setA('loaded?!'), e => setA(e.message)) }, [])
  useEffect(() => { get('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=never+cached&format=json').then(() => setB('loaded?!'), e => setB(e.message)) }, [])
  return <Screen title="Guard"><Muted>A: {a}</Muted><Muted>B: {b}</Muted></Screen>
}
```"""
async def s_guards(page, net):
    net.offline = True
    r = await page.evaluate("""async raw => { const T = __nwTest; const a = T.mk('Guard', T.normalize(raw)); await T.open(a.id); return a.id }""", GUARD_APP)
    f = F(page)
    await f.get_by_text(re.compile('^A: Nowhere apps can only load data')).wait_for(timeout=8000)
    await f.get_by_text(re.compile('^B: Couldn’t reach en.wikipedia.org')).wait_for(timeout=8000)
    net.offline = False
    blocked = await page.evaluate('__nwNet.blocked')
    check(blocked >= 1, 'blocked request not counted')
    check(net.count('example.com') == 0, 'a blocked host was actually requested')
    return {'blocked_host': 'refused before any request', 'offline_uncached': 'clear error'}

SCENARIOS = [('todo list', s_todo), ('notes', s_notes), ('wikipedia map', s_wiki_map), ('archive.org', s_archive), ('wikipedia reader', s_reader), ('place notes', s_places), ('sources guard', s_guards)]

async def main():
    t0 = time.time()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        results = {}
        for name, fn in SCENARIOS:
            if ONLY and ONLY not in name: continue
            sigs, times, errs = [], [], []
            for run in range(RUNS):
                ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=False)
                await ctx.add_init_script("try{localStorage.setItem('nowhere:cfg', JSON.stringify({engine:'demo'}))}catch(e){}")
                net = Net(); await ctx.route(HOSTS, net.handle)
                page = await ctx.new_page(); perr = []; page.on('pageerror', lambda e: perr.append(str(e)))
                await page.goto(BASE); await wait(page, '() => window.__nwTest')
                t = time.time()
                try:
                    sig = await fn(page, net)
                    app_errs = await errors(page)
                    if app_errs: raise Fail('app error: ' + app_errs[0])
                    if perr: raise Fail('Nowhere error: ' + perr[0])
                    sigs.append(json.dumps(sig, sort_keys=True, ensure_ascii=False)); times.append(time.time() - t)
                except Exception as e:
                    msg = str(e).split('\n')[0][:220]
                    errs.append(f'run {run + 1}: {type(e).__name__}: {msg}')
                    await page.screenshot(path=f'/tmp/e2e-{slug(name)}-{run + 1}.png')
                await ctx.close()
            consistent = len(set(sigs)) <= 1
            ok = not errs and consistent
            results[name] = ok
            print(f"{'PASS' if ok else 'FAIL'}  {name:<17} {len(sigs)}/{RUNS} runs · {'identical outcomes' if consistent else 'OUTCOMES DIFFER'} · {sum(times) / max(1, len(times)):.1f}s avg")
            if sigs: print('      ', sigs[0][:240])
            if not consistent:
                for s in sorted(set(sigs)): print('       variant:', s[:240])
            for e in errs: print('      ', e)
        print(f"\n{sum(results.values())}/{len(results)} scenarios passed every run · {'live services' if LIVE else 'fixtures'} · {time.time() - t0:.0f}s")
        await b.close()

asyncio.run(main())
