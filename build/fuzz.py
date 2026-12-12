"""Fuzz Nowhere's pipeline: model reply -> normalize -> compile -> boot in the sandboxed frame -> random CRUD -> reload.
Usage: python3 fuzz.py [base_url] [seeds] [actions]"""
import asyncio, json, random, sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/'
SEEDS = int(sys.argv[2]) if len(sys.argv) > 2 else 2
ACTIONS = int(sys.argv[3]) if len(sys.argv) > 3 else 30

# ---- ways a small model mangles a reply ----
def m_plain(c): return '```jsx\n' + c + '\n```'
def m_prose(c): return "Sure! Here's your app:\n\n```jsx\n" + c + "\n```\n\nThis app lets you manage things. Let me know if you want changes!"
def m_nofence(c): return 'Here is the complete code:\n\n' + c + '\n'
def m_tsx(c):
    c = c.replace('export default function App()', 'export default function App(): JSX.Element', 1)
    i = c.find('\n\n'); c = c[:i] + '\n\ntype Item = { id: string; text?: string }\nconst noop = (x: number): number => x' + c[i:]
    return '```tsx\n' + c + '\n```'
def m_noexport(c): return '```jsx\n' + c.replace('export default function App', 'function App', 1) + '\n```'
def m_named(c): return '```jsx\n' + c.replace('export default function App', 'export function App', 1) + '\n```'
def m_selfmount(c): return '```jsx\n' + c + "\n\nimport { createRoot } from 'react-dom/client'\ncreateRoot(document.getElementById('root')).render(<App />)\n```"
def m_selfmount2(c): return '```javascript\n' + c.replace('export default function App', 'function App', 1) + "\n\nconst root = ReactDOM.createRoot(document.getElementById('root'));\nroot.render(<App />);\n```"
def m_arrow(c):
    c = c.replace('export default function App() {', 'const App = () => {', 1) + '\n\nexport default App'
    return '```jsx\n' + c + '\n```'
def m_unclosed(c): return '```jsx\n' + c + '\n'
def m_twoblocks(c): return 'First install nothing:\n```bash\nnpm install\n```\nThen:\n```jsx\n' + c + '\n```'
def m_imports(c): return "```jsx\nimport './App.css'\nimport { Plus, Trash2 } from 'lucide-react'\nimport { v4 as uuid } from 'uuid'\nimport clsx from 'clsx'\n" + c + '\n```'
def m_crlf(c): return ('```jsx\n' + c.replace("'react'", '"react"').replace('  ', '\t') + '\n```').replace('\n', '\r\n')
def m_reactns(c):
    if "import { useState } from 'react'" not in c: return m_plain(c)
    return '```jsx\n' + c.replace("import { useState } from 'react'\n", '').replace('useState(', 'React.useState(') + '\n```'
def m_useclient(c): return "```jsx\n'use client'\n" + c + '\n```'
MUTATORS = [m_plain, m_prose, m_nofence, m_tsx, m_noexport, m_named, m_selfmount, m_selfmount2, m_arrow, m_unclosed, m_twoblocks, m_imports, m_crlf, m_reactns, m_useclient]

# ---- replies that must fail cleanly (an error, never a hang or a broken Nowhere) ----
BAD = {
  'empty': '',
  'prose only': 'I am sorry, I cannot help with that.',
  'syntax error': '```jsx\nexport default function App() { return <div>oops</div \n```',
  'unknown package': "```jsx\nimport { motion } from 'framer-motion'\nexport default function App(){ return <motion.div>hi</motion.div> }\n```",
  'throws in render': '```jsx\nexport default function App(){ const x = null; return <div>{x.y}</div> }\n```',
  'no component': '```jsx\nconst a = 1\n```',
  'garbage': '```jsx\n' + ''.join(random.Random(1).choice('{}()<>=;:"\'abc\n') for _ in range(400)) + '\n```',
}
GOOD_HTML = '```html\n<!DOCTYPE html><html><body><h1>Old school</h1></body></html>\n```'

STRS = ['milk', 'Eggs', '', '   ', 'x' * 300, '<b>bold</b><script>alert(1)</script>', '"quotes" & \'apos\'', 'emoji 🥛🍞', '12.50', '-3', 'NaN', 'Ω≈ç√ 漢字', 'a\nb', '0', '$4,000.99']
COUNT_STABLE = {'Todo list', 'Contacts', 'Expenses', 'Habits', 'Tally'}
FUZZ_ROUTES = True

async def mount(page, raw, name='t'):
    return await page.evaluate("""async ([raw, name]) => {
      const T = __nwTest; __nwErrors.length = 0
      let c; try { c = T.normalize(raw) } catch (e) { return {ok: false, stage: 'normalize', err: e.message} }
      const a = T.mk(name, c); document.querySelector('#stage').classList.add('has')
      const t0 = performance.now()
      try { await T.mountApp(a); return {ok: true, id: a.id, kind: c.kind, ms: Math.round(performance.now() - t0)} }
      catch (e) { return {ok: false, stage: 'run', id: a.id, err: e.message} }
    }""", [raw, name])

async def frame_of(page):
    el = await page.query_selector('#frame'); return await el.content_frame()

async def crud(page, ex, seed):
    rnd = random.Random(seed)
    await page.keyboard.press('Escape')
    r = await mount(page, m_plain(ex['code']), ex['name'])
    if not r['ok']: return {'ok': False, 'err': 'mount: ' + r['err']}
    aid = r['id']; f = await frame_of(page); log = []
    for i in range(ACTIONS):
        sheet = await f.query_selector('.nw-scrim')
        scope = '.nw-sheet ' if sheet and rnd.random() < .85 else ''
        k = rnd.choice(['type', 'type', 'add', 'add', 'tap', 'tap', 'hold', 'hold', 'close'])
        try:
            if k == 'add':
                btns = [e for e in await f.query_selector_all(scope + 'button') if await e.is_visible() and (await e.inner_text()).strip() in ('Add', 'Save', 'New', 'Add expense', 'Shoot', 'Done', 'Start', 'Pause')]
                if btns: await rnd.choice(btns).click(timeout=1500); log.append('add/save')
            if k == 'type':
                els = await f.query_selector_all(scope + 'input:not([type=range]):not([type=file]), ' + scope + 'textarea')
                if els:
                    el = rnd.choice(els); s = rnd.choice(STRS)
                    await el.fill(s, timeout=1500)
                    if rnd.random() < .85: await el.press('Enter')
                    log.append(f'type {s[:12]!r}')
            elif k in ('tap', 'hold'):
                els = await f.query_selector_all(scope + 'button:not([hidden]), ' + scope + '.nw-item, ' + scope + '.nw-card, ' + scope + 'img, ' + scope + '[role=switch], ' + scope + 'input[type=range]')
                els = [e for e in els if await e.is_visible()]
                if els:
                    el = rnd.choice(els)
                    await el.scroll_into_view_if_needed(timeout=1000)
                    b = await el.bounding_box()
                    fb = await (await page.query_selector('#frame')).bounding_box()
                    x, y = (fb['x'] + b['x'] + b['width'] / 2, fb['y'] + b['y'] + b['height'] / 2) if b else (-1, -1)
                    if not (fb['x'] < x < fb['x'] + fb['width'] and fb['y'] < y < fb['y'] + fb['height']):
                        log.append(f'{k} skipped (outside the app)'); b = None
                    if b:
                        await page.mouse.move(x, y); await page.mouse.down()
                        await page.wait_for_timeout(650 if k == 'hold' else 40)
                        await page.mouse.up()
                        log.append(f"{k} {(await el.inner_text())[:12]!r}" if await el.evaluate('e => e.tagName') != 'IMG' else f'{k} img')
            elif k == 'close' and sheet:
                fb = await (await page.query_selector('#frame')).bounding_box()
                await page.mouse.click(fb['x'] + fb['width'] - 20, fb['y'] + 40); log.append('close sheet')
            await page.wait_for_timeout(60)
        except Exception as e:
            log.append(f'{k} skipped ({type(e).__name__})')
        if await page.evaluate("document.querySelector('#sheet').classList.contains('on')"):
            t = await page.evaluate("document.querySelector('#sheet h2').textContent")
            await page.keyboard.press('Escape')
            return {'ok': False, 'err': f'Nowhere sheet "{t}" opened from inside the app', 'log': log[-8:]}
        errs = await page.evaluate('__nwErrors.slice()')
        if errs: return {'ok': False, 'err': 'runtime: ' + errs[0], 'log': log[-8:]}
    # Close any sheet, then compare what's on screen before and after a reload from saved state.
    for _ in range(3):
        if await f.query_selector('.nw-scrim'):
            fb = await (await page.query_selector('#frame')).bounding_box(); await page.mouse.click(fb['x'] + fb['width'] - 20, fb['y'] + 40); await page.wait_for_timeout(80)
    await page.wait_for_timeout(200)
    before = await f.eval_on_selector_all('.nw-item', 'els => els.length')
    state = await page.evaluate('id => JSON.stringify(__nwTest.app(id).state)', aid)
    r2 = await page.evaluate("async id => { try { await __nwTest.mountApp(__nwTest.app(id)); return null } catch (e) { return e.message } }", aid)
    if r2: return {'ok': False, 'err': 'remount: ' + r2, 'log': log[-8:]}
    f = await frame_of(page)
    after = await f.eval_on_selector_all('.nw-item', 'els => els.length')
    inner = await f.evaluate('JSON.stringify(window.__NW_STATE)')
    if json.loads(inner) != json.loads(state): return {'ok': False, 'err': 'state mismatch after reload', 'log': log[-8:]}
    if ex['name'] in COUNT_STABLE and before != after: return {'ok': False, 'err': f'{before} rows before reload, {after} after', 'log': log[-8:]}
    return {'ok': True, 'rows': after, 'saved_keys': list(json.loads(state).keys()), 'log': log}

async def main():
    t0 = time.time()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 820}, has_touch=False)
        await ctx.add_init_script("try{localStorage.setItem('nowhere:cfg', JSON.stringify({engine:'demo'}))}catch(e){}")
        if FUZZ_ROUTES:
            sys.argv = sys.argv[:1]; import importlib.util as iu
            spec = iu.spec_from_file_location('e2efx', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e.py'))
            src = open(spec.origin).read().split('# ---------------- helpers')[0]
            fx = {}; exec(src, fx)
            async def serve(route):
                r = fx['fixture'](route.request.url)
                if not r: return await route.fulfill(status=404, body='')
                await route.fulfill(status=200, body=r[1], headers={'content-type': r[0], 'access-control-allow-origin': '*'})
            await ctx.route(fx['HOSTS'], serve)
        page = await ctx.new_page()
        perrs = []; page.on('pageerror', lambda e: perrs.append(str(e)))
        await page.goto(BASE); await page.wait_for_function('window.__nwTest')
        await page.evaluate('Promise.all([__nwTest.loadRuntime(), __nwTest.loadSucrase()])')
        exs = await page.evaluate('NW_EXAMPLES.map(e => ({name: e.name, code: e.code}))')

        print(f'== 1. Mutated model replies: {len(exs)} apps x {len(MUTATORS)} mutations')
        fails = []; n = 0; ms = []
        for ex in exs:
            row = []
            for m in MUTATORS:
                r = await mount(page, m(ex['code']), ex['name']); n += 1
                row.append('.' if r['ok'] else 'X')
                if r['ok']: ms.append(r['ms'])
                else: fails.append((ex['name'], m.__name__, r.get('err')))
            print(f"  {ex['name']:<13} {''.join(row)}")
        print(f'  {n - len(fails)}/{n} mounted; median boot {sorted(ms)[len(ms)//2]} ms, slowest {max(ms)} ms')
        for f in fails: print('  FAIL', *f)

        print('== 2. Bad replies fail cleanly')
        bad_ok = 0
        for name, raw in BAD.items():
            t = time.time(); r = await mount(page, raw); dt = time.time() - t
            clean = not r['ok'] and dt < 21
            bad_ok += clean
            print(f"  {'ok ' if clean else 'BAD'} {name:<17} -> {r.get('stage')}: {(r.get('err') or 'mounted?!')[:90]}")
        r = await mount(page, GOOD_HTML); print(f"  {'ok ' if r['ok'] and r['kind'] == 'html' else 'BAD'} plain HTML reply   -> runs as a legacy HTML app")
        alive = await page.evaluate('typeof __nwTest.normalize === "function" && !document.querySelector("#gen.on")')
        print(f'  Nowhere still responsive: {alive}')

        print(f'== 3. Random CRUD sessions: {SEEDS} seeds x {ACTIONS} actions per app, then reload')
        cf = 0
        for ex in exs:
            for s in range(SEEDS):
                r = await crud(page, ex, 1000 + s)
                if r['ok']: print(f"  ok   {ex['name']:<13} seed {s}: {r['rows']} rows after reload, saved {r['saved_keys']}")
                else: cf += 1; print(f"  FAIL {ex['name']:<13} seed {s}: {r['err']}\n       last: {r.get('log')}")
        print(f'  {len(exs) * SEEDS - cf}/{len(exs) * SEEDS} sessions clean')
        print('Nowhere page errors:', perrs[:5] or 'none')
        print(f'took {time.time() - t0:.0f}s')
        await b.close()

asyncio.run(main())
