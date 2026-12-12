// Builds the Nowhere runtime: classic scripts sharing one React through window.NW,
// so generated apps run inside a sandboxed srcdoc frame with no network and no module loading.
import * as esbuild from 'esbuild'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const OUT = process.argv[2] || '../nowhere'

// Map bare React imports to the globals core.js sets up.
const globals = { 'react': 'NW.React', 'react-dom': 'NW.ReactDOM', 'react-dom/client': 'NW.ReactDOMClient', 'react/jsx-runtime': 'NW.JSX', 'react/jsx-dev-runtime': 'NW.JSX' }
const toGlobals = {
  name: 'nw-globals',
  setup(b) {
    b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, a => globals[a.path] ? { path: a.path, namespace: 'nwg' } : undefined)
    b.onLoad({ filter: /.*/, namespace: 'nwg' }, a => ({ contents: `module.exports = window.${globals[a.path]}`, loader: 'js' }))
  }
}
const common = { bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning', write: false }

fs.writeFileSync('src/core.js', `
import React from 'react'; import * as JSX from 'react/jsx-runtime'; import ReactDOM from 'react-dom'; import * as ReactDOMClient from 'react-dom/client'
window.NW = Object.assign(window.NW || {}, { React, JSX, ReactDOM, ReactDOMClient })`)
fs.writeFileSync('src/tl.js', `import * as T from 'tldraw'; window.NW.tldraw = T`)

const build = async (entry, extra = {}) => (await esbuild.build({ ...common, entryPoints: [entry], ...extra })).outputFiles[0].text
const core = await build('src/core.js')
const kit = await build('src/kit.jsx', { plugins: [toGlobals], jsx: 'automatic', globalName: 'NWKit' })
const tldraw = await build('src/tl.js', { plugins: [toGlobals] })
const tlcss = fs.readFileSync(require.resolve('tldraw/tldraw.css'), 'utf8')

// tldraw assets: the icon sprite as text, a few fonts as base64 (variants share files).
const A = 'node_modules/@tldraw/assets/'
const iconsSvg = fs.readFileSync(A + 'icons/icon/0_merged.svg', 'utf8')
const embedNames = [...fs.readFileSync(A + 'selfHosted.js', 'utf8').split('embedIcons')[1].matchAll(/^\s*'?([\w-]+)'?: formatAssetUrl/gm)].map(m => m[1])
const langNames = [...fs.readFileSync(A + 'selfHosted.js', 'utf8').split('translations: {')[1].split('}')[0].matchAll(/^\s*'?([\w-]+)'?: formatAssetUrl/gm)].map(m => m[1])
const enJson = fs.readFileSync(A + 'translations/en.json', 'utf8')
const iconNames = [...fs.readFileSync(A + 'selfHosted.js', 'utf8').matchAll(/^\s*'?([\w-]+)'?: iconsIcon0MergedSvg/gm)].map(m => m[1])
const f = n => fs.readFileSync(A + 'fonts/' + n).toString('base64')
const fontFiles = { sans: 'IBMPlexSans-Medium.woff2', sansb: 'IBMPlexSans-Bold.woff2', mono: 'IBMPlexMono-Medium.woff2', serif: 'IBMPlexSerif-Medium.woff2', draw: 'Shantell_Sans-Informal_Regular.woff2', drawb: 'Shantell_Sans-Informal_Bold.woff2' }
const P = 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-'
const plex = { 400: fs.readFileSync(P + '400-normal.woff2').toString('base64'), 600: fs.readFileSync(P + '600-normal.woff2').toString('base64') }
for (const w of [400, 600]) fs.copyFileSync(P + w + '-normal.woff2', OUT + '/plex-mono-' + w + '.woff2')
const fonts = Object.fromEntries(Object.entries(fontFiles).map(([k, n]) => [k, f(n)]))
const fontMap = {
  tldraw_mono: 'mono', tldraw_mono_bold: 'mono', tldraw_mono_italic: 'mono', tldraw_mono_italic_bold: 'mono',
  tldraw_sans: 'sans', tldraw_sans_bold: 'sansb', tldraw_sans_italic: 'sans', tldraw_sans_italic_bold: 'sansb',
  tldraw_serif: 'serif', tldraw_serif_bold: 'serif', tldraw_serif_italic: 'serif', tldraw_serif_italic_bold: 'serif',
  tldraw_draw: 'draw', tldraw_draw_bold: 'drawb', tldraw_draw_italic: 'draw', tldraw_draw_italic_bold: 'drawb'
}

fs.writeFileSync(OUT + '/runtime.json', JSON.stringify({ v: 2, core, kit, tldraw, tlcss, iconsSvg, iconNames, embedNames, langNames, enJson, fonts, fontMap, plex }))

// Sucrase compiles the model's JSX/TSX to CommonJS in the Nowhere page.
fs.writeFileSync('src/sx.js', `import { transform } from 'sucrase'; window.sucraseTransform = transform`)
fs.writeFileSync(OUT + '/sucrase.js', await build('src/sx.js'))

for (const [k, v] of Object.entries({ core, kit, tldraw, tlcss })) console.log(k.padEnd(7), (v.length / 1024).toFixed(0) + ' KB')
console.log('icons', iconNames.length, 'embeds', embedNames.length, 'langs', langNames.length, 'sucrase', (fs.statSync(OUT + '/sucrase.js').size / 1024).toFixed(0) + ' KB', 'runtime.json', (fs.statSync(OUT + '/runtime.json').size / 1024 / 1024).toFixed(2) + ' MB')
