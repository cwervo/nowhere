// Reference apps written against the Nowhere kit. The demo engine serves them, and the fuzz suite
// uses them as known-good model output.
window.NW_EXAMPLES = [
{
  name: 'Todo list',
  match: /\b(todo|to-do|task|chores?|list|grocer|shopping|checklist|errand)/i,
  code: `import { useState } from 'react'
import { Screen, Row, Stack, Input, Button, List, Sheet, Muted, useSaved, toast } from 'nowhere'

export default function App() {
  const [items, setItems] = useSaved('items', [])
  const [text, setText] = useState('')
  const [edit, setEdit] = useState(null)
  const add = () => {
    const t = text.trim(); if (!t) return
    setItems([...items, { id: crypto.randomUUID(), text: t, done: false }]); setText('')
  }
  const save = () => { setItems(items.map(x => x.id === edit.id ? edit : x)); setEdit(null) }
  const remove = () => { setItems(items.filter(x => x.id !== edit.id)); setEdit(null); toast('Deleted') }
  const left = items.filter(x => !x.done).length
  return <Screen title="Todo" actions={items.some(x => x.done) && <Button kind="quiet" onPress={() => setItems(items.filter(x => !x.done))}>Clear done</Button>}>
    <Stack>
      <Row><Input value={text} onChange={setText} onSubmit={add} placeholder="Add a task" /><Button onPress={add}>Add</Button></Row>
      <Muted>{left} left · tap to check off, hold to edit</Muted>
      <List items={items} empty="Nothing to do."
        onPress={it => setItems(items.map(x => x.id === it.id ? { ...x, done: !x.done } : x))}
        onHold={it => setEdit({ ...it })}
        render={it => <span style={{ textDecoration: it.done ? 'line-through' : 'none', opacity: it.done ? .5 : 1 }}>{it.text}</span>} />
    </Stack>
    <Sheet open={!!edit} onClose={() => setEdit(null)} title="Edit task">
      {edit && <Stack>
        <Input value={edit.text} onChange={v => setEdit({ ...edit, text: v })} onSubmit={save} autoFocus />
        <Row><Button onPress={save}>Save</Button><Button kind="danger" onPress={remove}>Delete</Button></Row>
      </Stack>}
    </Sheet>
  </Screen>
}`
},
{
  name: 'Notes',
  match: /\b(notes?|journal|diary|memo|writing|ideas)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Input, TextArea, Button, List, Sheet, Muted, useSaved } from 'nowhere'

export default function App() {
  const [notes, setNotes] = useSaved('notes', [])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const shown = notes.filter(n => (n.title + ' ' + n.body).toLowerCase().includes(q.toLowerCase()))
  const create = () => setOpen({ id: crypto.randomUUID(), title: '', body: '', at: Date.now(), isNew: true })
  const save = () => {
    const n = { ...open, title: open.title.trim() || 'Untitled', at: Date.now() }; delete n.isNew
    setNotes(open.isNew ? [n, ...notes] : notes.map(x => x.id === n.id ? n : x)); setOpen(null)
  }
  const remove = () => { setNotes(notes.filter(x => x.id !== open.id)); setOpen(null) }
  return <Screen title="Notes" actions={<Button onPress={create}>New</Button>}>
    <Stack>
      <Input value={q} onChange={setQ} placeholder="Search notes" />
      <List items={shown} empty={q ? 'No matches.' : 'No notes yet.'} onPress={n => setOpen({ ...n })} onHold={n => setOpen({ ...n })}
        render={n => <div><strong>{n.title}</strong><Muted>{n.body.slice(0, 60) || 'Empty'}</Muted></div>} />
    </Stack>
    <Sheet open={!!open} onClose={() => setOpen(null)} title={open && open.isNew ? 'New note' : 'Edit note'}>
      {open && <Stack>
        <Input label="Title" value={open.title} onChange={v => setOpen({ ...open, title: v })} />
        <TextArea label="Note" rows={6} value={open.body} onChange={v => setOpen({ ...open, body: v })} />
        <Row><Button onPress={save}>Save</Button>{!open.isNew && <Button kind="danger" onPress={remove}>Delete</Button>}</Row>
      </Stack>}
    </Sheet>
  </Screen>
}`
},
{
  name: 'Contacts',
  match: /\b(contacts?|people|address book|crm|clients?|friends?|phone book)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Input, Button, List, Sheet, Muted, useSaved } from 'nowhere'

const blank = () => ({ id: crypto.randomUUID(), name: '', phone: '', email: '', isNew: true })

export default function App() {
  const [people, setPeople] = useSaved('people', [])
  const [form, setForm] = useState(null)
  const set = k => v => setForm({ ...form, [k]: v })
  const save = () => {
    if (!form.name.trim()) return
    const p = { ...form, name: form.name.trim() }; delete p.isNew
    setPeople((form.isNew ? [...people, p] : people.map(x => x.id === p.id ? p : x)).sort((a, b) => a.name.localeCompare(b.name)))
    setForm(null)
  }
  return <Screen title="People" actions={<Button onPress={() => setForm(blank())}>Add</Button>}>
    <List items={people} empty="No one yet. Tap Add." onPress={p => setForm({ ...p })} onHold={p => setPeople(people.filter(x => x.id !== p.id))}
      render={p => <div><strong>{p.name}</strong><Muted>{[p.phone, p.email].filter(Boolean).join(' · ') || 'No details'}</Muted></div>} />
    <Muted style={{ marginTop: 12 }}>Hold someone to remove them.</Muted>
    <Sheet open={!!form} onClose={() => setForm(null)} title={form && form.isNew ? 'New person' : 'Edit person'}>
      {form && <Stack>
        <Input label="Name" value={form.name} onChange={set('name')} />
        <Input label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        <Input label="Email" type="email" value={form.email} onChange={set('email')} />
        <Row><Button onPress={save}>Save</Button><Button kind="quiet" onPress={() => setForm(null)}>Cancel</Button></Row>
      </Stack>}
    </Sheet>
  </Screen>
}`
},
{
  name: 'Expenses',
  match: /\b(expenses?|budget|spend|spending|money|costs?|bills?|split)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Input, Button, List, Big, Muted, useSaved, toast } from 'nowhere'

export default function App() {
  const [rows, setRows] = useSaved('expenses', [])
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const add = () => {
    const a = parseFloat(String(amount).replace(/[^0-9.\\-]/g, ''))
    if (!label.trim() || !isFinite(a)) return toast('Add a label and an amount')
    setRows([{ id: crypto.randomUUID(), label: label.trim(), amount: a, at: Date.now() }, ...rows]); setLabel(''); setAmount('')
  }
  return <Screen title="Spending">
    <Stack>
      <Big style={{ fontSize: 64 }}>{'$' + total.toFixed(2)}</Big>
      <Row><Input value={label} onChange={setLabel} placeholder="What" /><Input value={amount} onChange={setAmount} onSubmit={add} placeholder="0.00" type="text" style={{ maxWidth: 110 }} /></Row>
      <Button onPress={add}>Add expense</Button>
      <List items={rows} empty="Nothing spent yet." onHold={r => { setRows(rows.filter(x => x.id !== r.id)); toast('Removed ' + r.label) }}
        render={r => <Row justify="space-between" style={{ width: '100%' }}><span>{r.label}</span><strong>{'$' + r.amount.toFixed(2)}</strong></Row>} />
      <Muted>Hold an expense to remove it.</Muted>
    </Stack>
  </Screen>
}`
},
{
  name: 'Habits',
  match: /\b(habits?|streaks?|routine|daily|tracker)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Input, Button, List, Muted, useSaved } from 'nowhere'

const day = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
const streak = h => { let n = 0, d = new Date(); while (h.days.includes(day(d))) { n++; d.setDate(d.getDate() - 1) } return n }

export default function App() {
  const [habits, setHabits] = useSaved('habits', [])
  const [name, setName] = useState('')
  const add = () => { if (!name.trim()) return; setHabits([...habits, { id: crypto.randomUUID(), name: name.trim(), days: [] }]); setName('') }
  const flip = h => setHabits(habits.map(x => x.id !== h.id ? x : { ...x, days: x.days.includes(day()) ? x.days.filter(d => d !== day()) : [...x.days, day()] }))
  return <Screen title="Habits">
    <Stack>
      <Row><Input value={name} onChange={setName} onSubmit={add} placeholder="New habit" /><Button onPress={add}>Add</Button></Row>
      <List items={habits} empty="Add something to do every day." onPress={flip} onHold={h => setHabits(habits.filter(x => x.id !== h.id))}
        render={h => <Row justify="space-between" style={{ width: '100%' }}><span>{h.days.includes(day()) ? '● ' : '○ '}{h.name}</span><Muted>{streak(h)} day streak</Muted></Row>} />
      <Muted>Tap to mark today. Hold to delete.</Muted>
    </Stack>
  </Screen>
}`
},
{
  name: 'Camera roll',
  match: /\b(camera|photos?|pictures?|selfies?|snap|scan|gallery)\b/i,
  code: `import { useState } from 'react'
import { Screen, Camera, Grid, Button, Muted, Sheet, Stack, Row, useSaved, useHold } from 'nowhere'

function Thumb({ p, onOpen, onHold }) {
  const h = useHold(onHold, { onPress: onOpen })
  return <img src={p.src} alt="" {...h} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12, display: 'block' }} />
}

export default function App() {
  const [photos, setPhotos] = useSaved('photos', [])
  const [shooting, setShooting] = useState(photos.length === 0)
  const [view, setView] = useState(null)
  if (shooting) return <div style={{ height: '100%', padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
    <Camera style={{ flex: 1 }} onCapture={src => setPhotos([{ id: crypto.randomUUID(), src, at: Date.now() }, ...photos].slice(0, 24))} />
    <Button kind="quiet" onPress={() => setShooting(false)}>Done ({photos.length})</Button>
  </div>
  return <Screen title="Camera roll" actions={<Button onPress={() => setShooting(true)}>Shoot</Button>}>
    {photos.length ? <Grid min={100}>{photos.map(p => <Thumb key={p.id} p={p} onOpen={() => setView(p)} onHold={() => setPhotos(photos.filter(x => x.id !== p.id))} />)}</Grid> : <Muted>No photos yet.</Muted>}
    <Muted style={{ marginTop: 12 }}>Hold a photo to delete it. Hold the shutter to flip cameras.</Muted>
    <Sheet open={!!view} onClose={() => setView(null)}>
      {view && <Stack><img src={view.src} alt="" style={{ width: '100%', borderRadius: 12 }} /><Row><Button kind="danger" onPress={() => { setPhotos(photos.filter(x => x.id !== view.id)); setView(null) }}>Delete</Button><Button kind="quiet" onPress={() => setView(null)}>Close</Button></Row></Stack>}
    </Sheet>
  </Screen>
}`
},
{
  name: 'Tally',
  match: /\b(count|counter|tally|score|clicker)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Input, Button, List, Big, Muted, useSaved } from 'nowhere'

export default function App() {
  const [counts, setCounts] = useSaved('counts', [{ id: 'main', name: 'Count', n: 0 }])
  const [name, setName] = useState('')
  const bump = (c, d) => setCounts(counts.map(x => x.id === c.id ? { ...x, n: Math.max(0, x.n + d) } : x))
  const add = () => { if (!name.trim()) return; setCounts([...counts, { id: crypto.randomUUID(), name: name.trim(), n: 0 }]); setName('') }
  const total = counts.reduce((s, c) => s + c.n, 0)
  return <Screen title="Tally">
    <Stack>
      <Big>{total}</Big>
      <List items={counts} onPress={c => bump(c, 1)} onHold={c => bump(c, -1)}
        render={c => <Row justify="space-between" style={{ width: '100%' }}><span>{c.name}</span><strong style={{ fontSize: 22 }}>{c.n}</strong></Row>} />
      <Muted>Tap to add one, hold to take one away.</Muted>
      <Row><Input value={name} onChange={setName} onSubmit={add} placeholder="New counter" /><Button kind="quiet" onPress={add}>Add</Button></Row>
      <Button kind="danger" onHold={() => setCounts(counts.map(c => ({ ...c, n: 0 })))}>Hold to reset all</Button>
    </Stack>
  </Screen>
}`
},
{
  name: 'Focus timer',
  match: /\b(timer|pomodoro|focus|stopwatch|countdown|breath\w*)\b/i,
  code: `import { useState } from 'react'
import { Screen, Stack, Row, Button, Big, Muted, Slider, useInterval, useSaved, toast } from 'nowhere'

const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')

export default function App() {
  const [mins, setMins] = useSaved('mins', 25)
  const [left, setLeft] = useState(mins * 60)
  const [on, setOn] = useState(false)
  const [done, setDone] = useSaved('sessions', 0)
  useInterval(() => {
    if (left <= 1) { setOn(false); setLeft(mins * 60); setDone(done + 1); toast('Session done'); return }
    setLeft(left - 1)
  }, on ? 1000 : null)
  const pct = 1 - left / (mins * 60)
  return <Screen title="Focus">
    <Stack gap={20}>
      <div style={{ height: 8, background: 'var(--nw-line)', borderRadius: 8 }}><div style={{ height: '100%', width: pct * 100 + '%', background: 'var(--nw-accent)', borderRadius: 8 }} /></div>
      <Big>{fmt(left)}</Big>
      <Button big onPress={() => setOn(!on)} onHold={() => { setOn(false); setLeft(mins * 60) }}>{on ? 'Pause' : 'Start'}</Button>
      {!on && <Slider label="Minutes" min={1} max={90} value={mins} onChange={m => { setMins(m); setLeft(m * 60) }} />}
      <Muted>{done} sessions today. Hold the button to reset.</Muted>
    </Stack>
  </Screen>
}`
},
{
  name: 'Sketchbook',
  match: /\b(particles?|generative|animation|animate|art|ripples?|paint)\b/i,
  code: `import { useRef } from 'react'
import { Sketch } from 'nowhere'

export default function App() {
  const dots = useRef([])
  return <Sketch
    onPointer={(type, p) => { if (p.down) for (let i = 0; i < 4; i++) dots.current.push({ x: p.x, y: p.y, vx: Math.random() * 4 - 2, vy: Math.random() * 4 - 2, life: 1, h: (Date.now() / 20) % 360 }) }}
    draw={(ctx, { w, h, dt }) => {
      ctx.fillStyle = 'rgba(31,42,36,.2)'; ctx.fillRect(0, 0, w, h)
      dots.current = dots.current.filter(d => (d.life -= dt * .5) > 0)
      for (const d of dots.current) { d.x += d.vx; d.y += d.vy; d.vy += .05; ctx.fillStyle = 'hsla(' + d.h + ',90%,65%,' + d.life + ')'; ctx.beginPath(); ctx.arc(d.x, d.y, 3 + d.life * 4, 0, 7); ctx.fill() }
      if (!dots.current.length) { ctx.fillStyle = '#bcc5bf'; ctx.font = '15px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('Drag to paint', w / 2, h / 2) }
    }} />
}`
},
{
  name: 'Board',
  match: /\b(draw|drawing|board|canvas|diagram|whiteboard|mood|map|plan|flow|brainstorm|sketch)\w*/i,
  fallback: true,
  code: `import { Canvas } from 'nowhere'
import { toRichText } from 'tldraw'

export default function App() {
  return <Canvas onMount={editor => {
    if (editor.getCurrentPageShapes().length) return
    editor.createShape({ type: 'note', x: 120, y: 120, props: { richText: toRichText('Start here') } })
    editor.createShape({ type: 'geo', x: 360, y: 110, props: { w: 220, h: 140, geo: 'rectangle', richText: toRichText('Then this') } })
    editor.zoomToFit({ animation: { duration: 0 } })
  }} />
}`
}
]
