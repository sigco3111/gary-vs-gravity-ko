import * as THREE from 'three'
import diffA from '../tex/a_diff.jpg'
import norA from '../tex/a_nor.jpg'
import diffB from '../tex/b_diff.jpg'
import norB from '../tex/b_nor.jpg'

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
/* ---------- noise ---------- */
const P = new Uint8Array(512); { let s = 9127; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1);[p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++)P[i] = p[i & 255] }
export function noise(x, y, z) { // value noise, -1..1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), h = (i, j, k) => P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]
  const a = lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), b = lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v)
  return lerp(a, b, w) / 127.5 - 1
}
/* ---------- surface nets: turns a density function into a smooth mesh ---------- */
export function mesh(F, min, max, c) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / c) + 1), [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz)
  for (let k = 0, q = 0; k < nz; k++)for (let j = 0; j < ny; j++)for (let i = 0; i < nx; i++)g[q++] = F(min[0] + i * c, min[1] + j * c, min[2] + k * c)
  const id = new Int32Array(g.length).fill(-1), pos = [], idx = [], sx = 1, sy = nx, sz = nx * ny, off = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz]
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz - 1; k++)for (let j = 0; j < ny - 1; j++)for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz; let m = 0; for (let e = 0; e < 8; e++)if (g[q + off[e]] < 0) m |= 1 << e
    if (m == 0 || m == 255) continue
    let x = 0, y = 0, z = 0, t = 0
    for (const [a, b] of E) { if ((m >> a & 1) == (m >> b & 1)) continue; const va = g[q + off[a]], vb = g[q + off[b]], f = va / (va - vb); x += lerp(a & 1, b & 1, f); y += lerp(a >> 1 & 1, b >> 1 & 1, f); z += lerp(a >> 2, b >> 2, f); t++ }
    id[q] = pos.length / 3; pos.push(min[0] + (i + x / t) * c, min[1] + (j + y / t) * c, min[2] + (k + z / t) * c)
  }
  const quad = (a, b, d, e, f) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; f ? idx.push(a, b, d, a, d, e) : idx.push(a, d, b, a, e, d) }
  for (let k = 1; k < nz - 1; k++)for (let j = 1; j < ny - 1; j++)for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, s = g[q] < 0
    if (s != g[q + sx] < 0) quad(id[q - sy - sz], id[q - sz], id[q], id[q - sy], s)
    if (s != g[q + sy] < 0) quad(id[q - sx - sz], id[q - sx], id[q], id[q - sz], s)
    if (s != g[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q], id[q - sx], s)
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
  return { geo, at(x, y, z) { const i = Math.round((x - min[0]) / c), j = Math.round((y - min[1]) / c), k = Math.round((z - min[2]) / c); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 1 : g[i + j * sy + k * sz] } }
}
/* ---------- the mountain, drawn as two cliff outlines ---------- */
const RW = [[10, -6], [9.5, .3], [7.2, 1], [6.6, 2.4], [4.2, 2.8], [3.8, 4.6], [5.6, 5.2], [6.2, 8.5], [4.6, 9.6], [2.4, 10], [2, 11.4], [4.4, 12], [5.4, 15.5], [6.4, 18], [3.4, 19.2], [3, 20.6], [5.6, 21.2], [6.4, 26], [5, 28.6], [2.2, 29.2], [1.8, 30.4], [4.6, 31], [5.4, 35.5], [4.4, 38.5], [5.6, 40], [5.8, 44], [2.6, 45.2], [2.4, 46.6], [5, 47.2], [6.2, 52], [4.2, 55], [3.6, 56.4], [6, 57], [6.6, 62], [5, 66], [1.8, 67], [1.6, 68.4], [4.8, 69], [5.8, 74], [4.8, 78], [3, 79], [3, 80.2], [5.6, 80.8], [6.4, 86], [5, 90], [2, 91], [1.9, 92.3], [5, 93], [6.2, 98], [4.6, 101], [2.2, 102], [2, 103.4], [6, 104], [9, 104.6], [14, 106], [60, 110], [60, -6]]
const LW = [[-10, -6], [-9.5, .3], [-8.6, 3], [-6.6, 5], [-6.2, 6.6], [-3, 7.2], [-2.8, 8.2], [-5.4, 8.8], [-6.4, 12], [-5.4, 14.6], [-2.2, 15.4], [-2, 16.6], [-5, 17.2], [-6.2, 22], [-5, 24], [-1.8, 25], [-1.6, 26.2], [-5.2, 27], [-6, 32], [-4.6, 34], [-2, 34.8], [-2, 36], [-5.6, 36.6], [-6.4, 41], [-5.2, 42.4], [-3.6, 43], [-3.6, 48], [-5.4, 49.6], [-5, 51.5], [-1.6, 52.4], [-1.5, 53.6], [-5, 54.2], [-6.4, 59], [-5, 61.6], [-2.4, 62.4], [-2.2, 63.6], [-5.4, 64.2], [-6, 70], [-4.4, 73], [-1.4, 74], [-1.2, 75.2], [-4.8, 75.8], [-6.2, 81], [-5.2, 84], [-1.8, 85.2], [-1.6, 86.4], [-5.4, 87], [-6, 93], [-4.6, 96], [-1.6, 97], [-1.4, 98.2], [-5, 98.8], [-5.6, 103], [-3.6, 106], [-1, 107.4], [-.8, 108.6], [-3.6, 109.2], [-4, 112.5], [-2, 114], [0, 114.6], [.4, 116], [-4, 116.6], [-14, 118.4], [-60, 124], [-60, -6]]
export const TOP = 116
export const ZONES = [[0, '전자 폐기물 계곡'], [22, '서버 협곡'], [47, '벤치마크 절벽'], [76, '요청 제한 빙하'], [102, '기대감 정상'], [TOP, 'AGI']]
function poly(p, x, y) {
  let d = 1e9, s = 1
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t
    d = Math.min(d, bx * bx + by * by); const a = y >= p[i][1], b = y < p[j][1], c = ex * wy > ey * wx; if (a && b && c || !a && !b && !c) s = -s
  }
  return s * Math.sqrt(d)
}
// man-made junk stuck in the rock: x, y, half width, half height, angle, kind, label
export const PROPS = [
  [-5.6, 1, .75, 1, .12, 'rack'], [4.9, .6, .7, .5, -.1, 'crt', '왜?'], [-4.4, 9.3, .7, .5, .1, 'crt', '살려 줘'], [3.4, 12.4, .8, .5, -.06, 'crt', '404'], [-3.6, 17.7, .5, .9, .2, 'rack'],
  [4.4, 22.6, .6, 1.4, -.05, 'rack'], [-3.4, 27.9, .6, 1.3, .06, 'rack'], [-5.6, 30.6, 1.2, .5, .1, 'rack'], [3.4, 31.9, .6, 1.2, .1, 'rack'], [-4, 37.6, .6, 1.1, -.08, 'rack'], [5.3, 42, 1.3, .55, -.1, 'rack'],
  [3.4, 48.4, .5, 1.5, 0, 'bar', '상대 52.0%', false], [-3, 55.6, .5, 1.9, 0, 'bar', '우리 52.1%', true], [5, 57.7, .5, 1.1, 0, 'bar', '상대 52.0%', false], [-3.8, 65.4, .5, 1.6, 0, 'bar', '우리 52.1%', true], [3.3, 69.8, .5, 1.3, 0, 'bar', '상대 52.0%', false],
  [3.9, 81.4, .7, .5, .05, 'crt', '429'], [-3.4, 87.4, .7, .5, -.1, 'crt', '429'], [3.4, 93.6, .7, .5, .08, 'crt', '429']]
const box = (b, x, y) => { const c = Math.cos(b[4]), s = Math.sin(b[4]), dx = x - b[0], dy = y - b[1], a = Math.abs(dx * c + dy * s) - b[2], e = Math.abs(dy * c - dx * s) - b[3]; return Math.hypot(Math.max(a, 0), Math.max(e, 0)) + Math.min(0, Math.max(a, e)) }
const GX = -21, GY = -4, GC = .1, GW = 421, GH = 1291
const wall = new Float32Array(GW * GH), all = new Float32Array(GW * GH)
for (let j = 0, q = 0; j < GH; j++)for (let i = 0; i < GW; i++, q++) {
  const x = GX + i * GC, y = GY + j * GC
  let d = Math.min(poly(RW, x, y), poly(LW, x, y), y - .15 * Math.sin(x * .8))
  if (Math.abs(d) < 2) d += noise(x * .75, y * .75, 3.3) * .24 + noise(x * 2.1, y * 2.1, 8.1) * .07
  wall[q] = d; for (const b of PROPS) if (Math.abs(y - b[1]) < 4) d = Math.min(d, box(b, x, y)); all[q] = d
}
const samp = (g, x, y) => { x = clamp((x - GX) / GC, 0, GW - 1.01); y = clamp((y - GY) / GC, 0, GH - 1.01); const i = x | 0, j = y | 0, q = i + j * GW; x -= i; y -= j; return lerp(lerp(g[q], g[q + 1], x), lerp(g[q + GW], g[q + GW + 1], x), y) }
export const dist = (x, y) => samp(all, x, y)
export const grad = (x, y) => { const e = .12, a = dist(x + e, y) - dist(x - e, y), b = dist(x, y + e) - dist(x, y - e), l = Math.hypot(a, b) || 1; return [a / l, b / l] }
export const ice = (x, y) => smooth(76, 80, y) * (1 - smooth(100, 103, y)) * smooth(-.05, .3, noise(x * .16 + 5, y * .21, 1.7) + .08)

/* ---------- rock material: real photo textures projected from three sides ---------- */
const tl = new THREE.TextureLoader(), loads = []
const tex = (u, srgb) => { let t; loads.push(new Promise(r => { t = tl.load(u, r, undefined, r) })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
const tx = { dA: tex(diffA, 1), nA: tex(norA), dB: tex(diffB, 1), nB: tex(norB) }
export const ready = () => Promise.all(loads)
function rockMat(far) {
  const m = new THREE.MeshStandardMaterial({ roughness: .92 })
  m.onBeforeCompile = s => {
    for (const k in tx) s.uniforms[k] = { value: tx[k] }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aX; varying vec2 vX; varying vec3 vWP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX=aX; vWP=position; vWN=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D dA,nA,dB,nB; varying vec2 vX; varying vec3 vWP,vWN; vec3 gW,gN; float gSnow,gIce,gMix;
    vec3 tri(sampler2D t,vec3 p){ return texture2D(t,p.zy).rgb*gW.x+texture2D(t,p.xz).rgb*gW.y+texture2D(t,p.xy).rgb*gW.z; }
    vec3 triN(sampler2D t,vec3 p,vec3 n){ vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;
      return normalize(vec3(0.,a.y,a.x)*gW.x+vec3(b.x,0.,b.y)*gW.y+vec3(c.x,c.y,0.)*gW.z+n*.8); }`)
      .replace('#include <map_fragment>', `gN=normalize(vWN); gW=pow(abs(gN),vec3(5.)); gW/=gW.x+gW.y+gW.z; vec3 q=vWP*${far ? '.035' : '.21'};
      float big=texture2D(dA,vWP.xy*.017+vWP.z*.013).g; gMix=smoothstep(.25,.5,big+.12*sin(vWP.y*.13));
      vec3 c=mix(tri(dA,q),tri(dB,q*.8+.37),gMix); float lum=dot(c,vec3(.33)); c=mix(vec3(lum),c,.8)*mix(.75,1.35,texture2D(dB,vWP.xy*.045).g*1.6);
      float strata=sin(vWP.y*2.3+big*9.+vWP.x*.25)*.5+.5; c*=mix(.86,1.08,strata);
      float up=gN.y+lum*.7-.2; float moss=smoothstep(.45,.85,up)*(1.-smoothstep(30.,58.,vWP.y)); c=mix(c,vec3(.085,.12,.03)*(.6+lum*2.),moss*.8);
      gSnow=smoothstep(.42,.62,up)*smoothstep(${far ? '20.,60.' : '58.,80.'},vWP.y+lum*14.); gIce=vX.y; c=mix(c,vec3(.36,.60,.70)*(.65+lum*.9),gIce*.85); c=mix(c,vec3(.86,.9,.95),gSnow);
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,gIce*(1.-gSnow));')
      .replace('#include <normal_fragment_maps>', `vec3 wn=mix(triN(nA,q,gN),triN(nB,q*.8+.37,gN),gMix); wn=normalize(mix(wn,gN,max(gSnow*.75,gIce*.55))); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vX.x; reflectedLight.indirectSpecular*=vX.x*vX.x; reflectedLight.directDiffuse*=mix(.55,1.,vX.x);')
  }
  m.customProgramCacheKey = () => 'rock' + far; return m
}
export function buildMountain(scene) {
  const F = (x, y, z) => {
    let d = samp(wall, x, y); if (d > 3 || d < -7) return d
    if (z > .4) d = Math.max(d + (z - .4) * 1.05, z - 3.4)
    const a = z > .4 ? smooth(.4, 2, z) : smooth(-.7, -4, z)
    if (a > 0 && Math.abs(d) < 2.6) d += a * (noise(x * .42, y * .5, z * .42) * 1.0 + (Math.abs(noise(x * .9, y * .55, z * .9)) - .35) * .75 + noise(x * 2.3, y * 2.3, z * 2.3) * .16)
    return d
  }
  const { geo, at } = mesh(F, [-20.5, -7, -10], [20.5, 124, 4], .25), p = geo.attributes.position, n = geo.attributes.normal, ax = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let o = 0
    for (const h of [.4, .9, 1.8, 3]) o += clamp((h - at(x + n.getX(i) * h, y + n.getY(i) * h, z + n.getZ(i) * h)) / h, 0, 1)
    ax[i * 2] = Math.pow(1 - o / 4 * .85, 1.4); ax[i * 2 + 1] = ice(x, y)
  }
  geo.setAttribute('aX', new THREE.BufferAttribute(ax, 2))
  const m = new THREE.Mesh(geo, rockMat(false)); m.castShadow = m.receiveShadow = true; scene.add(m)
  // distant ranges
  const g = new THREE.PlaneGeometry(1500, 620, 300, 124); g.rotateX(-Math.PI / 2); g.translate(0, 0, -370); const q = g.attributes.position
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); let h = 0, a = 1, f = .0075; for (let o = 0; o < 6; o++) { h += (1 - Math.abs(noise(x * f, o * 7.7, z * f)) * 1.7) * a; a *= .48; f *= 2.1 } q.setY(i, -48 + h * 62 * smooth(-50, -330, z)) }
  g.computeVertexNormals(); g.setAttribute('aX', new THREE.BufferAttribute(new Float32Array(q.count * 2).map((_, i) => i % 2 ? 0 : 1), 2)); scene.add(new THREE.Mesh(g, rockMat(true)))
}
/* ---------- signs and junk ---------- */
export function label(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const grime = (x, w, h, n = 900) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${40 + Math.random() * 40},${28 + Math.random() * 20},15,${Math.random() * .16})`; const s = Math.random() * w * .06; x.fillRect(Math.random() * w, Math.random() * h, s * .4, s * 2) } }
export function buildProps(scene) {
  const add = (g, m, x, y, z, r = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = r; o.castShadow = o.receiveShadow = true; scene.add(o); return o }
  for (const [x, y, w, h, a, k, t, ours = false] of PROPS) {
    const W = 256, H = Math.round(256 * h / w), D = k == 'bar' ? 1.4 : 1.7
    const face = label(W, H, (c) => {
      if (k == 'rack') { c.fillStyle = '#17191b'; c.fillRect(0, 0, W, H); for (let v = 8; v < H - 20; v += 26) { c.fillStyle = '#2b2f32'; c.fillRect(12, v, W - 24, 22); c.fillStyle = '#0b0c0d'; for (let u = 22; u < W - 90; u += 9) c.fillRect(u, v + 5, 5, 12); for (let u = 0; u < 4; u++) { c.fillStyle = Math.random() < .5 ? '#35ff7a' : Math.random() < .3 ? '#ff4a2a' : '#1c3a26'; c.fillRect(W - 72 + u * 13, v + 8, 6, 6) } } }
      else if (k == 'crt') { c.fillStyle = '#9d937d'; c.fillRect(0, 0, W, H); c.fillStyle = '#06130c'; c.beginPath(); c.roundRect(22, 16, W - 44, H - 48, 20); c.fill(); c.fillStyle = '#54ff9a'; c.font = 'bold 62px GaryKorean,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(t, W / 2, H / 2 + 8, W - 60) }
      else { c.fillStyle = ours ? '#b4532c' : '#77797a'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#f4efe6'; c.font = 'bold 82px GaryKorean,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(t, 0, 30, H - 40); c.restore() }
      grime(c, W, H)
    })
    const side = new THREE.MeshStandardMaterial({ color: k == 'rack' ? 0x25282a : k == 'crt' ? 0x8b826e : ours ? 0x9a4a2a : 0x6d6f70, roughness: .75, metalness: k == 'rack' ? .5 : 0 })
    const fr = new THREE.MeshStandardMaterial({ map: face, roughness: .6, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: k == 'bar' ? 0 : .45 })
    add(new THREE.BoxGeometry(w * 2, h * 2, D), [side, side, side, side, fr, side], x, y, .55 - D / 2 + .1, a)
  }
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: .9 })
  const sign = (t, sub, x, y, w = 2.3) => {
    const T = label(768, 288, (c, W, H) => { c.fillStyle = '#6b4c31'; c.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(30,18,8,${Math.random() * .25})`; c.fillRect(0, Math.random() * H, W, 1 + Math.random() * 3) } c.fillStyle = '#f3e7cf'; c.textAlign = 'center'; c.font = 'bold 68px GaryKorean,system-ui,sans-serif'; c.fillText(t, W / 2, 130, W - 50); c.font = '40px GaryKorean,system-ui,sans-serif'; c.fillText(sub, W / 2, 218, W - 60); grime(c, W, H, 300) })
    add(new THREE.CylinderGeometry(.06, .07, 1.7, 8), wood, x, y + .75, -1.35); add(new THREE.BoxGeometry(w, w * .375, .08), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: T, roughness: .85 }), wood], x, y + 1.6, -1.28, (x * 7 % 1) * .06)
  }
  sign('전자 폐기물 계곡', 'AGI까지 116 m. 위로 쭉.', 1.9, .1, 2.6); sign('서버 협곡', '서버를 핥지 마세요.', 4.6, 21.1); sign('벤치마크 절벽', '세로축은 51.9%부터 시작', 4.4, 47.1); sign('요청 제한 빙하', '천천히. 핥기는 나중에.', -3.5, 75.6); sign('기대감 정상', '침착하게 행동하세요.', 4.3, 103.8); sign('AGI', '(곧 출시)', -1.6, 116.2, 2.4)
  // cables sagging across the gorge, behind the action
  const cm = new THREE.MeshStandardMaterial({ color: 0x101112, roughness: .5 })
  for (const [a, b, y, s] of [[-7, 7, 14, 2], [-7, 7, 25.5, 2.6], [-7, 7, 33, 1.6], [-7, 7, 40, 2.8], [-7, 7, 60, 2]]) for (let i = 0; i < 3; i++) { const z = -3.2 - i * .5, c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a, y + i * .5, z), new THREE.Vector3((a + b) / 2 + i, y - s * 2 - i * .6, z), new THREE.Vector3(b, y + 1 - i * .4, z)); const o = new THREE.Mesh(new THREE.TubeGeometry(c, 40, .05 + i * .015, 6), cm); o.castShadow = true; scene.add(o) }
}
/* ---------- sky ---------- */
export const SUN = new THREE.Vector3(-.62, .5, .6).normalize(), HAZE = new THREE.Color(.62, .70, .78)
export function buildSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, haze: { value: HAZE } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t;uniform vec3 haze;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(haze,vec3(.10,.24,.50),pow(smoothstep(0.,.75,y),.62));vec2 q=v.xz/(y+.16)*1.5+t*.004;float a=fb(q+fb(q*1.7)*.6),b=fb(q+vec2(-.12,.1)+fb(q*1.7)*.6);float k=smoothstep(.45,.78,a)*smoothstep(.0,.16,v.y);
    c=mix(c,mix(vec3(.50,.55,.63),vec3(1.15,1.08,.98),clamp(.55+(a-b)*4.,0.,1.)),k*.9);float m=max(dot(v,vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})),0.);c+=vec3(1.,.8,.55)*(pow(m,12.)*.35+pow(m,600.)*14.);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}))
}
