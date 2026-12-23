import { build } from 'esbuild'
import fs from 'node:fs'

const bundled = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, write: false,
  format: 'iife', target: 'es2022', legalComments: 'none',
  loader: { '.jpg': 'dataurl' }, preserveSymlinks: true,
})
const font = `data:font/woff2;base64,${fs.readFileSync('src/gary-korean.woff2').toString('base64')}`
const notices = ['LICENSE', 'THREE-LICENSE.txt', 'FONT-OFL.txt']
  .map(file => fs.readFileSync(file, 'utf8').trim().replace(/-->/g, '-- >')).join('\n\n')
const h = fs.readFileSync('src/index.html', 'utf8')
  .replace('/*FONT*/', font)
  .replace('/*BUNDLE*/', () => bundled.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
fs.writeFileSync('index.html', h.replace('</head>', `<!--\n${notices}\n-->\n</head>`))
console.log(`${Math.round(Buffer.byteLength(h) / 1024)} KiB (before license notices)`)
