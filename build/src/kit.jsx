// The Nowhere kit: a small, standard set of React components every generated app can use.
// Bundled as a classic script; React comes from window.NW so the app, the kit and tldraw share one copy.
import React, { Component, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

const NW = window.NW
const saved = (window.__NW_STATE = window.__NW_STATE || {})
const post = m => { try { parent.postMessage(Object.assign({ nw: 1 }, m), '*') } catch {} }
const cx = (...a) => a.filter(Boolean).join(' ')

const CSS = `
:root{--nw-bg:#1f2a24;--nw-ink:#bcc5bf;--nw-dim:#86928b;--nw-card:rgba(255,255,255,.045);--nw-line:rgba(205,220,210,.13);--nw-accent:#b7c4b9;--nw-on-accent:#1a231e;--nw-r:14px;--nw-font:"IBM Plex Mono",ui-monospace,Menlo,monospace;color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html,body,#root{height:100%;margin:0}
body{background:var(--nw-bg);color:var(--nw-ink);font:15px/1.55 var(--nw-font);-webkit-tap-highlight-color:transparent}
button,input,textarea,select{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--nw-accent);outline-offset:2px}
.nw-screen{height:100%;display:flex;flex-direction:column}
.nw-head{display:flex;align-items:center;gap:10px;padding:14px 16px 8px}
.nw-head h1{font-size:20px;font-weight:600;line-height:1.2;margin:0;flex:1}
.nw-actions{display:flex;gap:8px}
.nw-body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch}
.nw-pad{padding:8px 16px 16px}
.nw-foot{padding:10px 16px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--nw-line);background:var(--nw-bg)}
.nw-stack{display:flex;flex-direction:column}
.nw-row{display:flex;align-items:center}
.nw-grid{display:grid}
.nw-btn{min-height:44px;padding:0 18px;white-space:nowrap;flex:none;border-radius:999px;border:0;font-weight:600;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;transition:transform .08s}
.nw-btn:active{transform:scale(.97)}
.nw-btn:disabled{opacity:.45}
.nw-primary{background:var(--nw-accent);color:var(--nw-on-accent)}
.nw-quiet{background:var(--nw-card);border:1px solid var(--nw-line)}
.nw-danger{background:transparent;color:#d9a49a;border:1px solid #6b4a44}
.nw-big{min-height:64px;font-size:20px;padding:0 28px}
.nw-input{width:100%;min-height:46px;padding:10px 14px;border-radius:12px;border:1px solid var(--nw-line);background:var(--nw-card);font-size:16px}
textarea.nw-input{resize:vertical}
.nw-label{display:block;font-size:14px;color:var(--nw-dim);margin:0 0 4px}
.nw-toggle{display:flex;align-items:center;gap:12px;min-height:44px;background:none;border:0;padding:0;cursor:pointer;text-align:left}
.nw-toggle i{width:48px;height:28px;border-radius:99px;background:var(--nw-line);position:relative;flex:none;transition:background .15s}
.nw-toggle i::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:var(--nw-ink);box-shadow:0 1px 3px #0003;transition:transform .15s}
.nw-toggle[aria-checked=true] i{background:var(--nw-accent)}
.nw-toggle[aria-checked=true] i::after{transform:translateX(20px)}
.nw-slider{width:100%;accent-color:var(--nw-accent);height:32px}
.nw-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.nw-item,.nw-card{background:var(--nw-card);border:1px solid var(--nw-line);border-radius:var(--nw-r);padding:14px 16px;user-select:none;-webkit-user-select:none}
.nw-item{min-height:52px;display:flex;align-items:center;gap:10px}
.nw-tap{cursor:pointer}
.nw-empty{color:var(--nw-dim);text-align:center;padding:32px 8px}
.nw-bignum{font-size:clamp(52px,20vw,112px);font-weight:600;line-height:1;font-variant-numeric:tabular-nums;text-align:center}
.nw-muted{color:var(--nw-dim)}
.nw-scrim{position:fixed;inset:0;background:#0007;z-index:50;display:flex;align-items:flex-end;justify-content:center}
.nw-sheet{background:var(--nw-bg);width:min(560px,100%);border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));max-height:88vh;overflow:auto}
.nw-sheet h2{margin:0 0 12px;font-size:20px}
.nw-toasts{position:fixed;left:0;right:0;top:12px;display:grid;justify-items:center;gap:6px;pointer-events:none;z-index:60}
.nw-toasts div{background:var(--nw-ink);color:var(--nw-bg);padding:9px 16px;border-radius:99px;font-size:14px;font-weight:500}
.nw-cam{position:relative;height:100%;min-height:240px;background:#000;overflow:hidden;border-radius:var(--nw-r)}

.nw-cam-bar{position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:center;gap:16px}
.nw-shutter{width:72px;height:72px;border-radius:50%;border:5px solid #fff;background:#fff3;cursor:pointer}
.nw-shutter:active{background:#fff9}
.nw-cam-msg{position:absolute;inset:0;display:grid;place-items:center;color:#fff;text-align:center;padding:24px}
.nw-canvas{position:relative;height:100%;min-height:300px}
.nw-canvas .tl-container{position:absolute;inset:0}
.nw-sketch{display:block;width:100%;height:100%}
.nw-map{position:relative;overflow:hidden;height:100%;min-height:240px;border-radius:var(--nw-r);background:#2a3530;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
.nw-tile{position:absolute;width:256px;height:256px;pointer-events:none;transition:opacity .2s;filter:saturate(.55) brightness(.92)}
.nw-pin{position:absolute;transform:translate(-50%,-100%);background:none;border:0;padding:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;z-index:1}
.nw-pin i{width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--nw-accent);border:2px solid var(--nw-bg);box-shadow:0 1px 4px #0006}
.nw-pin-on i{background:#e8efe9;width:22px;height:22px}
.nw-pin span{position:absolute;bottom:28px;white-space:nowrap;background:var(--nw-bg);color:var(--nw-ink);font-size:12px;padding:3px 8px;border-radius:8px;border:1px solid var(--nw-line)}
.nw-map-zoom{position:absolute;right:10px;bottom:30px;display:grid;gap:6px;z-index:2}
.nw-map-zoom button{width:40px;height:40px;border-radius:12px;border:1px solid var(--nw-line);background:var(--nw-bg);color:var(--nw-ink);font-size:20px;cursor:pointer}
.nw-map-attr{position:absolute;left:0;bottom:0;font-size:10px;line-height:1.4;white-space:nowrap;padding:2px 8px;background:#1f2a24cc;color:var(--nw-dim);z-index:2;border-top-right-radius:6px}
.nw-loading{height:100%;display:grid;place-items:center;color:var(--nw-dim)}
.nw-crash{padding:24px;font:14px/1.5 var(--nw-font);color:#d9a49a;white-space:pre-wrap}
.nw-canvas .tl-theme__dark{--color-background:#1f2a24;--color-low:#26332c;--color-text:#bcc5bf}
.nw-canvas .tl-container{font-family:var(--nw-font)}
`
{ const s = document.createElement('style'); s.textContent = CSS; document.head.prepend(s) }

/* ---------- gestures ---------- */
export function useHold(onHold, { ms = 500, onPress } = {}) {
  const st = useRef({})
  const cb = useRef({}); cb.current = { onHold, onPress }
  const clear = () => clearTimeout(st.current.t)
  return {
    onPointerDown(e) {
      clear()
      st.current = { x: e.clientX, y: e.clientY, fired: false,
        t: cb.current.onHold && setTimeout(() => { st.current.fired = true; navigator.vibrate?.(12); cb.current.onHold(e) }, ms) }
    },
    onPointerMove(e) { if (Math.hypot(e.clientX - st.current.x, e.clientY - st.current.y) > 10) clear() },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu(e) { e.preventDefault(); if (!st.current.fired && cb.current.onHold) { clear(); st.current.fired = true; cb.current.onHold(e) } },
    onClick(e) { if (st.current.fired) { st.current.fired = false; e.preventDefault(); return } cb.current.onPress && cb.current.onPress(e) }
  }
}

/* ---------- state Nowhere keeps (until midnight) ---------- */
export function useSaved(key, initial) {
  const [v, setV] = useState(() => key in saved ? saved[key] : typeof initial === 'function' ? initial() : initial)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    saved[key] = v; post({ k: 'save', key, value: v })
  }, [key, v])
  return [v, setV]
}

export function useInterval(fn, ms) {
  const f = useRef(fn); f.current = fn
  useEffect(() => { if (ms == null) return; const id = setInterval(() => f.current(), ms); return () => clearInterval(id) }, [ms])
}
export function useNow(ms = 1000) { const [n, setN] = useState(() => new Date()); useInterval(() => setN(new Date()), ms); return n }

/* ---------- toasts ---------- */
const toastSubs = new Set()
export function toast(msg) { toastSubs.forEach(f => f(String(msg))) }
function Toasts() {
  const [list, setList] = useState([])
  useEffect(() => {
    const f = m => { const id = Math.random(); setList(l => [...l, { id, m }]); setTimeout(() => setList(l => l.filter(x => x.id !== id)), 2400) }
    toastSubs.add(f); return () => toastSubs.delete(f)
  }, [])
  return <div className="nw-toasts" role="status">{list.map(t => <div key={t.id}>{t.m}</div>)}</div>
}

/* ---------- the local model, from inside an app ---------- */
let askId = 0; const asks = new Map()
addEventListener('message', e => { const d = e.data; if (e.source === parent && d && d.nwAnswer != null) { const p = asks.get(d.nwAnswer); if (p) { asks.delete(d.nwAnswer); d.error ? p.reject(Error(d.error)) : p.resolve(d.text) } } })
export function ask(prompt, { system, image } = {}) {
  return new Promise((resolve, reject) => { const id = ++askId; asks.set(id, { resolve, reject }); post({ k: 'ask', id, prompt: String(prompt), system, image }) })
}

/* ---------- data from the web, through Nowhere (allowlisted sources, cached) ---------- */
let getId = 0; const gets = new Map()
addEventListener('message', e => {
  const d = e.data; if (e.source !== parent || !d || d.nwGot == null) return
  const p = gets.get(d.nwGot); if (!p) return; gets.delete(d.nwGot)
  if (d.error) p.reject(Error(d.error)); else p.resolve(p.as === 'image' ? URL.createObjectURL(d.data) : d.data)
})
export function get(url, { as = 'json' } = {}) {
  return new Promise((resolve, reject) => { const id = ++getId; gets.set(id, { resolve, reject, as }); post({ k: 'get', id, url: String(url), as }) })
}
export function useGet(url, { as = 'json' } = {}) {
  const [s, setS] = useState({ data: null, error: null, loading: !!url })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!url) { setS({ data: null, error: null, loading: false }); return }
    let live = true; setS(x => ({ ...x, loading: true, error: null }))
    get(url, { as }).then(data => live && setS({ data, error: null, loading: false }), error => live && setS({ data: null, error, loading: false }))
    return () => { live = false }
  }, [url, as, n])
  return { ...s, reload: () => setN(x => x + 1) }
}
const imgCache = new Map()
const remoteImage = src => { if (!imgCache.has(src)) imgCache.set(src, get(src, { as: 'image' }).catch(e => { imgCache.delete(src); throw e })); return imgCache.get(src) }
export function Img({ src, alt = '', style, ...p }) {
  const [u, setU] = useState(null)
  useEffect(() => { let live = true; setU(null); if (src) remoteImage(src).then(x => live && setU(x), () => {}); return () => { live = false } }, [src])
  return <img alt={alt} src={u || undefined} style={{ background: 'var(--nw-card)', opacity: u ? 1 : .4, ...style }} {...p} />
}

/* ---------- map: real OpenStreetMap tiles, pan / pinch / wheel, hold to drop ---------- */
const TILE = 256
const lon2x = (lon, z) => (lon + 180) / 360 * TILE * 2 ** z
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * TILE * 2 ** z }
const x2lon = (x, z) => x / (TILE * 2 ** z) * 360 - 180
const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (TILE * 2 ** z); return 180 / Math.PI * Math.atan(.5 * (Math.exp(n) - Math.exp(-n))) }
function Tile({ z, x, y, left, top }) {
  const n = 2 ** z, wx = ((x % n) + n) % n
  const [u, setU] = useState(null)
  useEffect(() => { let live = true; setU(null); remoteImage(`https://tile.openstreetmap.org/${z}/${wx}/${y}.png`).then(v => live && setU(v), () => {}); return () => { live = false } }, [z, wx, y])
  return <img className="nw-tile" alt="" draggable={false} src={u || undefined} data-tile={z + '/' + wx + '/' + y} style={{ left, top, opacity: u ? 1 : 0 }} />
}
function Pin({ m, x, y, onMarker, onMarkerHold, active }) {
  const h = useHold(onMarkerHold && (() => onMarkerHold(m)), { onPress: onMarker && (() => onMarker(m)) })
  return <button type="button" className={cx('nw-pin', active && 'nw-pin-on')} style={{ left: x, top: y }} title={m.label || ''} aria-label={m.label || 'Marker'} data-marker={m.id ?? ''}
    {...h}><i />{m.label && active && <span>{m.label}</span>}</button>
}
function MapView({ center = [40.7128, -74.006], zoom = 13, markers = [], active, onMove, onPress, onHold, onMarker, onMarkerHold, style, children }) {
  const box = useRef(), g = useRef({ pts: new Map() }), moveT = useRef()
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState({ lat: +center[0], lon: +center[1], z: zoom })
  const key = (+center[0]).toFixed(5) + ',' + (+center[1]).toFixed(5) + ',' + zoom
  useEffect(() => { setView({ lat: +center[0], lon: +center[1], z: zoom }) }, [key])
  useEffect(() => { const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current); return () => ro.disconnect() }, [])
  const cb = useRef({}); cb.current = { onMove, onPress, onHold, view, size }
  const ox = lon2x(view.lon, view.z) - size.w / 2, oy = lat2y(view.lat, view.z) - size.h / 2
  const toLL = (px, py, v = view, o = [ox, oy]) => ({ lat: y2lat(o[1] + py, v.z), lon: x2lon(o[0] + px, v.z) })
  const commit = v => {
    v.z = Math.max(2, Math.min(19, v.z)); v.lat = Math.max(-85, Math.min(85, v.lat))
    setView(v)
    clearTimeout(moveT.current)
    moveT.current = setTimeout(() => {
      const { w, h } = cb.current.size, X = lon2x(v.lon, v.z), Y = lat2y(v.lat, v.z)
      cb.current.onMove && cb.current.onMove({ center: [v.lat, v.lon], zoom: v.z, bounds: { north: y2lat(Y - h / 2, v.z), south: y2lat(Y + h / 2, v.z), west: x2lon(X - w / 2, v.z), east: x2lon(X + w / 2, v.z) } })
    }, 350)
  }
  const zoomAt = (dz, px, py) => {
    const v = cb.current.view, { w, h } = cb.current.size, nz = Math.max(2, Math.min(19, v.z + dz)); if (nz === v.z) return
    px = px ?? w / 2; py = py ?? h / 2
    const o = [lon2x(v.lon, v.z) - w / 2, lat2y(v.lat, v.z) - h / 2], ll = toLL(px, py, v, o)
    const X = lon2x(ll.lon, nz) - px + w / 2, Y = lat2y(ll.lat, nz) - py + h / 2
    commit({ lat: y2lat(Y, nz), lon: x2lon(X, nz), z: nz })
  }
  const local = e => { const r = box.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const down = e => {
    if (e.target.closest('.nw-map-ui')) return
    const s = g.current, [x, y] = local(e)
    s.pts.set(e.pointerId, { x, y }); s.moved = false; s.held = false
    s.pin = e.target.closest('.nw-pin')
    if (!s.pin) box.current.setPointerCapture(e.pointerId)
    clearTimeout(s.t)
    if (s.pts.size === 1 && s.pin) s.last = { x, y }
    else if (s.pts.size === 1) { s.last = { x, y }; s.t = setTimeout(() => { s.held = true; navigator.vibrate?.(12); cb.current.onHold && cb.current.onHold(toLL(x, y)) }, 550) }
    else { s.pinch = dist(s); s.pz = 0 }
  }
  const dist = s => { const [a, b] = [...s.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const move = e => {
    const s = g.current; if (!s.pts.has(e.pointerId)) return
    const [x, y] = local(e); s.pts.set(e.pointerId, { x, y })
    if (s.pts.size === 1 && s.last) {
      const dx = x - s.last.x, dy = y - s.last.y
      if (!s.moved && Math.hypot(dx, dy) < 6) return
      if (!s.moved && s.pin) { s.pin.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); try { box.current.setPointerCapture(e.pointerId) } catch {} }
      s.moved = true; clearTimeout(s.t); s.last = { x, y }
      const v = cb.current.view, X = lon2x(v.lon, v.z) - dx, Y = lat2y(v.lat, v.z) - dy
      commit({ lat: y2lat(Y, v.z), lon: x2lon(X, v.z), z: v.z })
    } else if (s.pts.size === 2) {
      s.moved = true; clearTimeout(s.t)
      const r = dist(s) / s.pinch
      if (r > 1.5 && s.pz < 1) { s.pz++; s.pinch = dist(s); zoomAt(1) } else if (r < .67 && s.pz > -1) { s.pz--; s.pinch = dist(s); zoomAt(-1) }
    }
  }
  const up = e => {
    const s = g.current; if (!s.pts.has(e.pointerId)) return
    clearTimeout(s.t); const [x, y] = local(e); s.pts.delete(e.pointerId)
    if (s.moved) { const eat = ev => { ev.stopPropagation(); ev.preventDefault() }; box.current.addEventListener('click', eat, true); setTimeout(() => box.current && box.current.removeEventListener('click', eat, true), 0) }
    if (s.pts.size === 0 && !s.moved && !s.held && !s.pin) {
      const now = Date.now()
      if (now - (s.tap || 0) < 300) { s.tap = 0; zoomAt(1, x, y) } else { s.tap = now; cb.current.onPress && cb.current.onPress(toLL(x, y)) }
    }
    if (s.pts.size < 2) s.last = s.pts.size ? [...s.pts.values()][0] : null
  }
  const wheelT = useRef(0)
  const wheel = e => { e.preventDefault(); const t = Date.now(); if (t - wheelT.current < 250) return; wheelT.current = t; const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1 : -1, x, y) }
  useEffect(() => { const el = box.current; el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel) }, [])
  const tiles = []
  if (size.w) {
    const n = 2 ** view.z
    for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + size.h) / TILE); ty++) {
      if (ty < 0 || ty >= n) continue
      for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + size.w) / TILE); tx++) tiles.push(<Tile key={view.z + ':' + tx + ':' + ty} z={view.z} x={tx} y={ty} left={tx * TILE - ox} top={ty * TILE - oy} />)
    }
  }
  return <div ref={box} className="nw-map" style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()}
    data-center={view.lat.toFixed(5) + ',' + view.lon.toFixed(5)} data-zoom={view.z}>
    {tiles}
    {size.w > 0 && markers.map((m, i) => <Pin key={m.id ?? i} m={m} x={lon2x(+m.lon, view.z) - ox} y={lat2y(+m.lat, view.z) - oy} onMarker={onMarker} onMarkerHold={onMarkerHold} active={active != null && (m.id ?? i) === active} />)}
    {children}
    <div className="nw-map-ui nw-map-zoom"><button type="button" aria-label="Zoom in" onClick={() => zoomAt(1)}>+</button><button type="button" aria-label="Zoom out" onClick={() => zoomAt(-1)}>−</button></div>
    <div className="nw-map-ui nw-map-attr">© OpenStreetMap contributors</div>
  </div>
}

/* ---------- layout ---------- */
export function Screen({ title, actions, footer, pad = true, children }) {
  return <div className="nw-screen">
    {(title || actions) && <header className="nw-head"><h1>{title}</h1>{actions && <div className="nw-actions">{actions}</div>}</header>}
    <main className={cx('nw-body', pad && 'nw-pad')}>{children}</main>
    {footer && <footer className="nw-foot">{footer}</footer>}
  </div>
}
export function Stack({ gap = 12, style, children, ...p }) { return <div className="nw-stack" style={{ gap, ...style }} {...p}>{children}</div> }
export function Row({ gap = 10, wrap, justify, align = 'center', style, children, ...p }) { return <div className="nw-row" style={{ gap, flexWrap: wrap ? 'wrap' : undefined, justifyContent: justify, alignItems: align, ...style }} {...p}>{children}</div> }
export function Grid({ min = 120, gap = 10, style, children }) { return <div className="nw-grid" style={{ gap, gridTemplateColumns: `repeat(auto-fill,minmax(${min}px,1fr))`, ...style }}>{children}</div> }
export function Big({ children, style }) { return <div className="nw-bignum" style={style}>{children}</div> }
export function Muted({ children, style }) { return <p className="nw-muted" style={{ margin: 0, ...style }}>{children}</p> }

/* ---------- controls ---------- */
export function Button({ children, onPress, onHold, kind = 'primary', big, disabled, style, ...p }) {
  const h = useHold(onHold, { onPress })
  return <button type="button" className={cx('nw-btn', 'nw-' + kind, big && 'nw-big')} disabled={disabled} style={style} {...h} {...p}>{children}</button>
}
export function Input({ value, onChange, onSubmit, label, placeholder, type = 'text', autoFocus, style }) {
  const el = <input className="nw-input" type={type} value={value ?? ''} placeholder={placeholder} autoFocus={autoFocus} style={style}
    onChange={e => onChange && onChange(type === 'number' ? e.target.valueAsNumber : e.target.value)}
    onKeyDown={e => { if (e.key === 'Enter' && onSubmit) { e.preventDefault(); onSubmit(value) } }} />
  return label ? <label><span className="nw-label">{label}</span>{el}</label> : el
}
export function TextArea({ value, onChange, label, placeholder, rows = 4, style }) {
  const el = <textarea className="nw-input" rows={rows} value={value ?? ''} placeholder={placeholder} style={style} onChange={e => onChange && onChange(e.target.value)} />
  return label ? <label><span className="nw-label">{label}</span>{el}</label> : el
}
export function Toggle({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={!!checked} className="nw-toggle" onClick={() => onChange && onChange(!checked)}><i />{label && <span>{label}</span>}</button>
}
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label }) {
  const el = <input className="nw-slider" type="range" min={min} max={max} step={step} value={value ?? min} onChange={e => onChange && onChange(e.target.valueAsNumber)} />
  return label ? <label><span className="nw-label">{label}: {value}</span>{el}</label> : el
}

/* ---------- collections ---------- */
function ListRow({ item, i, render, onPress, onHold }) {
  const h = useHold(onHold && (() => onHold(item, i)), { onPress: onPress && (() => onPress(item, i)) })
  return <li className={cx('nw-item', (onPress || onHold) && 'nw-tap')} {...h}>{render ? render(item, i) : String(item)}</li>
}
export function List({ items = [], render, onPress, onHold, keyOf, empty = 'Nothing yet.' }) {
  if (!items.length) return <div className="nw-empty">{empty}</div>
  return <ul className="nw-list">{items.map((it, i) => <ListRow key={keyOf ? keyOf(it, i) : it && it.id != null ? it.id : i} item={it} i={i} render={render} onPress={onPress} onHold={onHold} />)}</ul>
}
export function Card({ children, onPress, onHold, style }) {
  const h = useHold(onHold, { onPress })
  return <div className={cx('nw-card', (onPress || onHold) && 'nw-tap')} style={style} {...h}>{children}</div>
}
export function Sheet({ open, onClose, title, children }) {
  if (!open) return null
  return <div className="nw-scrim" onClick={e => e.target === e.currentTarget && onClose && onClose()}>
    <div className="nw-sheet" role="dialog" aria-modal="true">{title && <h2>{title}</h2>}{children}</div>
  </div>
}

/* ---------- camera ---------- */
function shrink(src, max = 1280) {
  const w = src.videoWidth || src.width, h = src.videoHeight || src.height, k = Math.min(1, max / Math.max(w, h))
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k)
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85)
}
export function Camera({ onCapture, facing = 'environment', style, children }) {
  const v = useRef(), cv = useRef(), file = useRef()
  const [face, setFace] = useState(facing)
  const [mode, setMode] = useState('starting') // direct | proxy | none
  useEffect(() => {
    let stream, live = true, off
    setMode('starting')
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face }, audio: false })
        if (!live) return stream.getTracks().forEach(t => t.stop())
        v.current.srcObject = stream; await v.current.play(); setMode('direct')
      } catch {
        // Sandboxed apps can't open the camera themselves: Nowhere films and streams frames in.
        if (!live) return
        const on = e => {
          const d = e.data; if (e.source !== parent || !d) return
          if (d.nwCam) {
            const c = cv.current
            if (c) { if (c.width !== d.nwCam.width || c.height !== d.nwCam.height) { c.width = d.nwCam.width; c.height = d.nwCam.height } c.getContext('2d').drawImage(d.nwCam, 0, 0); setMode('proxy') }
            d.nwCam.close && d.nwCam.close()
          }
          if (d.nwCamError) setMode('none')
        }
        addEventListener('message', on)
        off = () => { removeEventListener('message', on); post({ k: 'cam', on: false }) }
        post({ k: 'cam', on: true, facing: face })
      }
    })()
    return () => { live = false; stream && stream.getTracks().forEach(t => t.stop()); off && off() }
  }, [face])
  const snap = () => {
    if (mode === 'direct' && v.current.videoWidth) return onCapture && onCapture(shrink(v.current))
    if (mode === 'proxy' && cv.current.width) return onCapture && onCapture(cv.current.toDataURL('image/jpeg', .85))
    if (mode === 'none') file.current.click()
  }
  const fromFile = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    try { const b = await createImageBitmap(f); onCapture && onCapture(shrink(b)) } catch { toast('Couldn’t read that photo.') }
  }
  const h = useHold(() => setFace(f => f === 'user' ? 'environment' : 'user'), { onPress: snap })
  const fill = { width: '100%', height: '100%', objectFit: 'cover', display: 'block', position: 'absolute', inset: 0 }
  return <div className="nw-cam" style={style}>
    <video ref={v} playsInline muted style={{ ...fill, visibility: mode === 'direct' ? 'visible' : 'hidden' }} />
    <canvas ref={cv} style={{ ...fill, visibility: mode === 'proxy' ? 'visible' : 'hidden' }} />
    {mode === 'starting' && <div className="nw-cam-msg">Opening the camera…</div>}
    {mode === 'none' && <div className="nw-cam-msg">The live camera isn’t available here.<br />Tap the button to take or pick a photo.</div>}
    {children}
    <div className="nw-cam-bar"><button type="button" className="nw-shutter" aria-label="Take photo (hold to flip camera)" {...h} /></div>
    <input ref={file} type="file" accept="image/*" capture={face} hidden onChange={fromFile} />
  </div>
}

/* ---------- drawing ---------- */
export function Sketch({ draw, setup, onPointer, style }) {
  const ref = useRef(), fns = useRef({}); fns.current = { draw, onPointer }
  useEffect(() => {
    const c = ref.current, ctx = c.getContext('2d'), ptr = { x: 0, y: 0, down: false }
    let raf, t0 = performance.now(), last = t0, w = 0, h = 0
    const fit = () => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; w = r.width; h = r.height; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0) }
    const ro = new ResizeObserver(fit); ro.observe(c); fit()
    const pe = e => {
      const r = c.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top
      if (e.type === 'pointerdown') { ptr.down = true; c.setPointerCapture(e.pointerId) }
      if (e.type === 'pointerup' || e.type === 'pointercancel') ptr.down = false
      fns.current.onPointer && fns.current.onPointer(e.type.slice(7), { ...ptr }, ctx)
    }
    const evs = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']; evs.forEach(n => c.addEventListener(n, pe))
    setup && setup(ctx, { w, h })
    const loop = now => { fns.current.draw && fns.current.draw(ctx, { t: (now - t0) / 1000, dt: (now - last) / 1000, w, h, pointer: ptr }); last = now; raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); evs.forEach(n => c.removeEventListener(n, pe)) }
  }, [])
  return <canvas ref={ref} className="nw-sketch" style={{ touchAction: 'none', ...style }} />
}

/* ---------- tldraw canvas (loaded on first use) ---------- */
export function useTldraw() {
  const [T, setT] = useState(() => NW.tldraw || null)
  useEffect(() => { if (!T) NW.loadTldraw().then(t => setT(() => t)).catch(e => post({ k: 'error', message: 'Couldn’t load tldraw: ' + e.message })) }, [])
  return T
}
export function Canvas({ onMount, persist = true, saveKey = 'canvas', hideUi = false, shapeUtils, tools, bindingUtils, components, overrides, style, children }) {
  const T = useTldraw()
  if (!T) return <div className="nw-loading">Loading canvas…</div>
  const mount = editor => {
    if (persist) {
      if (saved[saveKey]) { try { T.loadSnapshot(editor.store, saved[saveKey]) } catch {} }
      let t
      editor.store.listen(() => {
        clearTimeout(t)
        t = setTimeout(() => { const s = T.getSnapshot(editor.store); saved[saveKey] = s; post({ k: 'save', key: saveKey, value: s }) }, 600)
      }, { scope: 'document', source: 'user' })
    }
    try { editor.user.updateUserPreferences({ colorScheme: 'dark' }) } catch {}
    window.editor = editor
    return onMount && onMount(editor)
  }
  return <div className="nw-canvas" style={style}>
    <T.Tldraw onMount={mount} hideUi={hideUi} shapeUtils={shapeUtils} tools={tools} bindingUtils={bindingUtils} components={components} overrides={overrides} assetUrls={NW.tldrawAssets}>{children}</T.Tldraw>
  </div>
}

/* ---------- mounting (used by Nowhere, not by apps) ---------- */
class Boundary extends Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) { post({ k: 'error', message: String(err && err.message || err) }) }
  render() { return this.state.err ? <div className="nw-crash">This app crashed:{'\n'}{String(this.state.err.message || this.state.err)}{'\n\n'}Hold here in Nowhere to fix it.</div> : this.props.children }
}
export function __mount(el, App) {
  createRoot(el).render(<Boundary><App /><Toasts /></Boundary>)
}

export { MapView as Map }
