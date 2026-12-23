import * as THREE from 'three'
import { dist, grad, ice, buildMountain, buildProps, buildSky, ready, ZONES, TOP, SUN, HAZE, clamp, lerp } from './world.js'
import { Gary } from './gary.js'
const SHARE_URL = 'https://sigco3111.github.io/gary-vs-gravity-ko/'
const $ = i => document.getElementById(i), pick = a => a[Math.random() * a.length | 0]
const REACH = 4.1, RAD = .5, GRAV = 20, HOLD = 2.2
/* ---------- state ---------- */
let mode = 'load', p, tg = null, held = false, birds = [], stats, time = 0, photo = null, shake = 0, zone = 0, best = 0
try { best = +localStorage.garyBest || 0 } catch { }
const cur = { x: 0, y: 4 }, cam = { x: 0, y: 2.5 }
function reset() {
  p = { x: -1.2, y: .8, vx: 0, vy: 0, rot: 0, vr: 0, ground: false, peak: 0, squash: 0, flat: 0, laugh: 0, cool: 0, air: 0, screamed: false }
  tg = null; held = false; photo = null; zone = 0; stats = { max: 0, falls: 0, worst: 0, licks: 0, birds: 0, t: 0 }
  birds.forEach((b, i) => { b.x = (i % 2 ? 1 : -1) * 2; b.y = b.by = 18 + i * 21; b.d = i % 2 ? 1 : -1; b.t = i * 2; b.held = 0 }); cam.x = 0; cam.y = 2.5
}
/* ---------- sound, all synthesised ---------- */
let ac, out, mute = false, wind
function audio() { if (ac) return ac.resume(); try { ac = window.__AC ? window.__AC() : new AudioContext() } catch { return } out = ac.createGain(); out.connect(ac.destination); const n = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = n.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++)d[i] = l = l * .97 + (Math.random() * 2 - 1) * .06; const s = ac.createBufferSource(); s.buffer = n; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = .6; wind = ac.createGain(); wind.gain.value = .1; s.connect(f).connect(wind).connect(out); s.start(); wind.f = f }
function tone(f0, f1, d, type = 'sine', v = .15, vib = 0, form = 0, at = 0) { if (!ac) return; const t = (window.__T ?? ac.currentTime) + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + d); if (vib) { const l = ac.createOscillator(), k = ac.createGain(); l.frequency.value = vib; k.gain.value = f0 * .1; l.connect(k).connect(o.frequency); l.start(t); l.stop(t + d) } let e = o; if (form) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = form; b.Q.value = 3; o.connect(b); e = b } e.connect(g).connect(out); o.start(t); o.stop(t + d) }
const S = { lick: () => tone(220, 900, .11, 'triangle'), stick: () => { tone(380, 80, .1, 'square', .07); tone(1400, 260, .07) }, pop: () => tone(180, 520, .12), slip: () => tone(900, 160, .3, 'triangle', .12), thud: v => { tone(120, 40, .2, 'sine', .3 * v); tone(260, 60, .1, 'sawtooth', .1 * v) }, scream: () => { tone(620, 210, 1.7, 'sawtooth', .5, 9, 1050); tone(610, 200, 1.7, 'sawtooth', .3, 9, 2300) }, laugh: () => { for (let i = 0; i < 6; i++)tone(250 - i * 12, 170 - i * 8, .13, 'sawtooth', .5, 0, 800, i * .16) }, coo: () => tone(480, 380, .5, 'sine', .15, 22), win: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, .7, 'triangle', .15, 0, 0, i * .15)) }
/* ---------- captions ---------- */
let sayT = 0
function say(t, d = 2.6) { $('say').textContent = t; $('say').style.opacity = 1; sayT = d }
const FALL = ["놓으신 판단이 전적으로 옳습니다.", '지난 메일에도 썼지만, 놓지 마세요.', '실패가 아니라 미세 조정입니다.', '좋은 질문입니다! 지금 떨어지고 계시네요.', '진행 상황이 컨텍스트 창 밖으로 밀려났습니다.', '성능 퇴보가 감지됐습니다.', "이 얘기는 원점에서 다시 하시죠. 저 밑에서요."], HUGE = ['연산을 그렇게 많이 하고도 이 모양.', '투자자에게 통보했습니다.', '개리가 지상 근무로 발령 났습니다.', '아까는 데모였고, 지금은 실전입니다.']
/* ---------- tongue ---------- */
const mouthY = .2
function press() {
  if (mode != 'play' || p.cool > 0 || p.flat > 0 || tg) return
  let dx = cur.x - p.x, dy = cur.y - p.y - mouthY; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; stats.licks++; S.lick()
  let hit = null, bird = null, d = .3
  while (d < REACH) { const x = p.x + dx * d, y = p.y + mouthY + dy * d; for (const b of birds) if (Math.hypot(b.x - x, b.y - y) < .55) bird = b; if (bird) break; const q = dist(x, y); if (q < .03) { hit = { x, y }; break } d += clamp(q * .8, .03, .3) }
  tg = { s: 'out', dx, dy, len: 0, max: Math.min(d, REACH), hit, bird, t: 0, x: p.x, y: p.y }
}
function release() { held = false; if (tg && tg.s != 'out') drop() }
function drop() { tg = null; p.cool = .12; S.pop() }
/* ---------- physics ---------- */
function step(dt) {
  time += dt; stats.t += dt; p.cool -= dt
  for (const b of birds) { b.t += dt; if (b.held > 0) { b.held -= dt; b.y += (b.up ? 3.2 : -3.6) * dt; b.x += b.d * dt } else { b.x += b.d * 1.5 * dt; b.y += (b.by + Math.sin(b.t) * .5 - b.y) * dt } if (dist(b.x + b.d * .9, b.y) < .3) b.d = b.x > 0 ? -1 : 1 }
  p.vy -= GRAV * dt
  if (tg) {
    tg.t += dt
    if (tg.s == 'out') {
      tg.len += 55 * dt; tg.x = p.x + tg.dx * tg.len; tg.y = p.y + mouthY + tg.dy * tg.len
      if (tg.len >= tg.max) {
        if (tg.bird) { tg.s = 'bird'; tg.t = 0; tg.bird.held = 2.4; tg.bird.up = Math.random() < .35; stats.birds++; S.coo(); say(tg.bird.up ? '비둘기가 당신을 믿습니다.' : '비둘기를 핥았습니다. 비둘기에게도 계획이 있습니다.') }
        else if (tg.hit) { tg.s = 'on'; tg.t = 0; tg.x = tg.hit.x; tg.y = tg.hit.y; tg.ice = ice(tg.x, tg.y) > .5; S.stick(); if (!held) drop() }
        else { if (p.ground) { p.vy = 5.2; p.vx = Math.sign(tg.dx) * 4; S.pop() } tg = null; p.cool = .25 }
      }
    } else if (tg.s == 'on') {
      // Gary is hauled towards the cursor, but only as far as the tongue can carry him
      let ax = (cur.x - p.x) * 70 - p.vx * 9, ay = (cur.y - p.y) * 70 - p.vy * 9 + GRAV; const a = Math.hypot(ax, ay), m = 44; if (a > m) { ax *= m / a; ay *= m / a }
      const over = p.y - tg.y; if (over > .1 && ay > 0) ay *= clamp(1 - (over - .1) / 1.1, 0, 1)
      p.vx += ax * dt; p.vy += ay * dt
      const dx = p.x - tg.x, dy = p.y - tg.y, d = Math.hypot(dx, dy); if (d > REACH) { const nx = dx / d, ny = dy / d, v = p.vx * nx + p.vy * ny; if (v > 0) { p.vx -= v * nx; p.vy -= v * ny } p.x -= nx * (d - REACH); p.y -= ny * (d - REACH) }
      const lim = tg.ice ? .55 : HOLD; if (tg.t > lim) { const i = tg.ice; tg = null; p.cool = .2; S.slip(); say(i ? '429: 너무 많이 핥았습니다.' : '혀에 쥐가 났습니다.', 1.4) }
    } else { const b = tg.bird; tg.x = b.x; tg.y = b.y - .15; p.vx = (b.x - p.x) * 6; p.vy = (b.y - 1.7 - p.y) * 7; if (b.held <= 0 || !held) { drop(); b.held = 0 } }
  }
  const sp = Math.hypot(p.vx, p.vy), mx = tg ? 8.6 : 24; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp }
  p.x = clamp(p.x + p.vx * dt, -14, 14); p.y += p.vy * dt
  const d = dist(p.x, p.y); let gr = false
  if (d < RAD) {
    const [nx, ny] = grad(p.x, p.y); p.x += nx * (RAD - d); p.y += ny * (RAD - d); const vn = p.vx * nx + p.vy * ny
    if (vn < 0) { const hard = -vn; p.vx -= nx * vn * 1.18; p.vy -= ny * vn * 1.18; if (hard > 5) { S.thud(clamp(hard / 14, .2, 1)); p.squash = clamp(hard / 26, .1, .7); if (hard > 13) { shake = .5; dust(p.x - nx * .4, p.y - ny * .4, 26) } if (!tg && ny < .7) p.vr = -Math.sign(nx || 1) * hard * .5 } }
    const f = Math.exp(-(ny > .72 ? 11 : ny > .3 ? 2.2 : .8) * dt), t = -p.vx * ny + p.vy * nx, vv = p.vx * nx + p.vy * ny, t2 = t * f; p.vx = -ny * t2 + nx * vv; p.vy = nx * t2 + ny * vv; gr = ny > .55
  }
  p.air = gr ? 0 : p.air + dt; p.ground = p.air < .08
  if (tg && tg.s != 'out' || p.vy > .3) p.peak = Math.max(p.y, tg ? p.y : p.peak); if (tg && tg.s == 'on') { p.peak = p.y; p.screamed = false }
  const drp = p.peak - p.y
  if (drp > 5 && !p.ground && !p.screamed) { p.screamed = true; S.scream(); p.vr = (Math.random() < .5 ? -1 : 1) * 5 }
  if (drp > 7 && !p.shot && !p.ground) { p.shot = 1; want = true }
  if (p.ground) {
    if (drp > 5) { const m = drp; stats.falls++; stats.worst = Math.max(stats.worst, m); p.flat = clamp(.8 + m * .04, 1, 2.2); say(m > 35 ? pick(HUGE) : pick(FALL), 3.4); shake = clamp(m * .03, .3, 1) }
    p.peak = p.y; p.screamed = false; p.shot = 0; p.vr = 0; const h = p.y - RAD; if (h > stats.max) stats.max = h
    if (h > TOP - .8 && p.x < .6 && mode == 'play') { mode = 'won'; p.laugh = 99; S.win(); S.laugh(); say('AGI 달성. AGI가 휴가를 원합니다.', 4); window.__manual || setTimeout(() => finish(true), 3600) }
    let z = 0; ZONES.forEach((q, i) => { if (h >= q[0] - .6) z = i }); if (z > zone) { zone = z; if (z < 5) say(ZONES[z][1]) }
  }
  if (p.flat > 0) { p.flat -= dt; if (p.flat <= 0) { p.laugh = 1.5; S.laugh() } } if (p.laugh > 0) p.laugh -= dt
  if (p.vr) p.rot += p.vr * dt; else { p.rot = ((p.rot + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; const g = tg && tg.s == 'on' ? clamp(-p.vx * .05, -.5, .5) : 0; p.rot += (g - p.rot) * (1 - Math.exp(-10 * dt)) }
  if (tg) p.vr = 0
  p.squash *= Math.exp(-8 * dt)
}
/* ---------- scene ---------- */
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene(), C = new THREE.PerspectiveCamera(38, 1, .5, 1800); scene.fog = new THREE.FogExp2(HAZE, .0034)
const sky = buildSky(), sun = new THREE.DirectionalLight(0xffe2b8, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target)
let gary, want = false, pts, pd = [], ring
function dust(x, y, n) { for (let i = 0; i < n; i++)pd.push({ x, y, z: Math.random(), vx: (Math.random() - .5) * 5, vy: Math.random() * 3, t: 1 }); if (pd.length > 120) pd.splice(0, pd.length - 120) }
function birdMesh() { const g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: .7 }), a = (geo, c, x, y, z, par = g) => { const o = new THREE.Mesh(geo, m(c)); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o }; a(new THREE.SphereGeometry(1, 20, 14).scale(.34, .19, .18), 0x767d86, 0, 0, 0); a(new THREE.SphereGeometry(.13, 14, 10), 0x3d5a52, .27, .13, 0); a(new THREE.SphereGeometry(.1, 14, 10), 0x5b626b, .35, .24, 0); a(new THREE.ConeGeometry(.03, .12, 8).rotateZ(-Math.PI / 2), 0x2b2622, .48, .23, 0); a(new THREE.SphereGeometry(.028, 8, 6), 0xff5a14, .39, .27, .085); a(new THREE.BoxGeometry(.3, .02, .18), 0x4b5159, -.42, .02, 0); g.w = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(0, .08, s * .1); g.add(w); a(new THREE.SphereGeometry(1, 14, 8).scale(.2, .018, .34), 0x8b929b, -.03, 0, s * .3, w); w.s = s; return w }); scene.add(g); return g }
let W = 0, H = 0
function size() { const w = innerWidth, h = innerHeight; if (w == W && h == H) return; W = w; H = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix() }
const ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), tmp = new THREE.Vector3(); let mx = .2, my = .5
const world = () => { ray.setFromCamera({ x: mx, y: my }, C); if (ray.ray.intersectPlane(pl, tmp)) { cur.x = tmp.x; cur.y = tmp.y } }
const mood = () => p.flat > 0 ? 'flat' : p.laugh > 0 ? 'laugh' : !p.ground && p.peak - p.y > 3.5 ? 'scream' : !p.ground && !tg && p.vy < -5 ? 'worry' : 'idle'
function draw(dt) {
  size(); const tan = Math.tan(C.fov * Math.PI / 360), D = Math.max(15.5, 6.2 / (tan * C.aspect)) + clamp(-p.vy - 10, 0, 8) * .25, k = 1 - Math.exp(-(p.vy < -12 ? 12 : 4.5) * dt)
  cam.x += (p.x * .55 - cam.x) * k; cam.y += (p.y + 1.1 - cam.y) * k; shake *= Math.exp(-6 * dt); const j = () => (Math.random() - .5) * shake * .5
  C.position.set(cam.x + j(), cam.y + 1.5 + j(), D); C.lookAt(cam.x, cam.y, 0); C.updateMatrixWorld()
  const sx = Math.round(cam.x), sy = Math.round(cam.y); sun.target.position.set(sx, sy, -2); sun.position.copy(SUN).multiplyScalar(45).add(sun.target.position); sky.position.copy(C.position); sky.material.uniforms.t.value = time
  const l = [cur.x - p.x, cur.y - p.y]; gary.update({ x: p.x, y: p.y + .02, rot: p.rot, vx: p.vx, vy: p.vy, ground: p.ground, mood: mood(), look: l, tip: tg ? tmp.set(tg.x, tg.y, .12).clone() : null, squash: p.squash }, Math.max(dt, .001), time)
  for (const b of birds) { b.o.position.set(b.x, b.y, 0); b.o.rotation.y = b.d > 0 ? 0 : Math.PI; for (const w of b.o.w) w.rotation.x = w.s * Math.sin(b.t * (b.held > 0 ? 30 : 12)) * .9 }
  const a = pts.geometry.attributes.position; for (let i = 0; i < 120; i++) { const q = pd[i]; if (q) { q.t -= dt; q.vy -= 5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; a.setXYZ(i, q.x, q.y, q.z) } else a.setXYZ(i, 0, -99, 0) } a.needsUpdate = true; pd = pd.filter(q => q.t > 0)
  const L = Math.hypot(...l) || 1, show = mode == 'play' && !tg && p.flat <= 0; ring.visible = show; if (show) { let d = .3, h = false; while (d < REACH) { const q = dist(p.x + l[0] / L * d, p.y + mouthY + l[1] / L * d); if (q < .03) { h = true; break } d += clamp(q * .8, .03, .3) } ring.position.set(p.x + l[0] / L * Math.min(d, REACH), p.y + mouthY + l[1] / L * Math.min(d, REACH), .7); ring.material.color.set(h ? 0xffd23c : 0xffffff); ring.material.opacity = h ? 1 : .35; ring.scale.setScalar(h ? 1 : .6) }
  R.render(scene, C)
  if (want) { want = false; photo = snap() }
  if (wind) { const v = Math.hypot(p.vx, p.vy); const q = window.__T ?? ac.currentTime; wind.gain.setValueAtTime(.06 + clamp(p.y / 900, 0, .12) + clamp(v - 6, 0, 18) * .02, q); wind.f.frequency.setValueAtTime(350 + v * 40, q); out.gain.setValueAtTime(mute ? 0 : .8, q) }
}
function snap() { const o = document.createElement('canvas'); o.width = o.height = 560; const c = $('c'), v = tmp.set(p.x, p.y, 0).project(C), r = Math.min(c.width / 2, c.height * .24), x = (v.x * .5 + .5) * c.width, y = (.5 - v.y * .5) * c.height; o.getContext('2d').drawImage(c, clamp(x - r, 0, c.width - 2 * r), clamp(y - r, 0, c.height - 2 * r), 2 * r, 2 * r, 0, 0, 560, 560); return o }
/* ---------- result card ---------- */
const RANK = [[0, '무급 인턴'], [10, '주니어 핥기 담당'], [22, '서버실 방문객'], [47, '벤치마크 핥기 담당'], [76, '요청 제한 대상'], [102, '버티기 담당 부사장'], [TOP - 1, '최고경영개구리']]
let rank = ''
function finish(won) {
  if (mode == 'end' || mode == 'load') return; if (!photo || won) { R.render(scene, C); photo = snap() } mode = 'end'; tg = null; if (stats.max > best) { best = stats.max; try { localStorage.garyBest = best } catch { } }
  rank = RANK.filter(r => stats.max >= r[0]).pop()[1]; const o = document.createElement('canvas'); o.width = 1200; o.height = 675; const c = o.getContext('2d'), I = 'GaryKorean,system-ui,sans-serif', N = 'GaryKorean, sans-serif'
  c.fillStyle = '#2c342b'; c.fillRect(0, 0, 1200, 675); c.save(); c.translate(300, 325); c.rotate(-.04); c.fillStyle = '#f5f2ea'; c.fillRect(-250, -265, 500, 570); c.drawImage(photo, -230, -245, 460, 460); c.fillStyle = '#222'; c.textAlign = 'center'; c.font = '27px ' + N; c.fillText(won ? '이달의 직원' : stats.worst > 7 ? '회의 직전의 개리' : '월요일의 개리', 0, 265); c.restore()
  const t = (s, y, z, f, col = '#f5f2ea') => { c.font = (f === I ? '700 ' : '') + z + 'px ' + f; c.fillStyle = col; c.fillText(s, 595, y, 560) }
  t(won ? '개리, AGI에 도달!' : '개리가 올라간 높이', 112, 44, I); t(Math.round(stats.max) + ' m', 270, 168, I, '#ffc93c'); t(rank, 340, 48, I); const s = Math.round(stats.t)
  t(`핥기 ${stats.licks}회 · ${s / 60 | 0}분 ${s % 60}초`, 412, 30, N); t(`추락 ${stats.falls}회 · 최대 낙차 ${Math.round(stats.worst)} m`, 456, 30, N); t(`핥은 비둘기: ${stats.birds}마리`, 500, 30, N); t('개리 대 중력', 588, 34, I); t('Made in AIHubMix Cloud', 626, 24, N)
  $('card').src = o.toDataURL('image/png'); $('end').hidden = false; $('hud').hidden = true; $('say').style.opacity = 0; sayT = 0
}
function begin() { audio(); reset(); mode = 'play'; $('start').hidden = $('end').hidden = true; $('hud').hidden = false; say('바위를 꾹 눌러 혀를 붙이고, 끌어서 올라가세요. 손을 떼면 날아갑니다.', 6) }
$('play').onclick = $('again').onclick = begin; $('quit').onclick = () => finish(false); $('mute').onclick = () => { mute = !mute; $('mute').textContent = mute ? '소리 꺼짐' : '소리 켜짐' }
$('save').onclick = () => { const a = document.createElement('a'); a.href = $('card').src; a.download = 'gary-vs-gravity.png'; a.click() }
$('post').onclick = () => open('https://x.com/intent/post?text=' + encodeURIComponent(`개리가 혀로 ${Math.round(stats.max)} m까지 올라갔고, ${stats.falls}번 떨어졌습니다.\n직급: ${rank}` + (SHARE_URL ? '\n' + SHARE_URL : '')), '_blank', 'noopener')
const cv = $('c'), mv = e => { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; world() }
cv.onpointerdown = e => { if (!e.isPrimary) return; try { cv.setPointerCapture(e.pointerId) } catch { } mv(e); held = true; press() }; cv.onpointermove = e => e.isPrimary && mv(e); cv.onpointerup = e => { if (e.isPrimary) { mv(e); release() } }; cv.onpointercancel = release; cv.oncontextmenu = e => e.preventDefault(); addEventListener('blur', () => release())
let last = 0, acc = 0
function advance(dt) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120 } if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0 }
function hud() { $('h').textContent = Math.max(0, Math.round(p.y - RAD)) + ' m'; $('best').textContent = '최고 ' + Math.round(Math.max(best, stats.max)) + ' m' }
function frame(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!window.__manual) { if (mode != 'end') { world(); if (mode == 'start') { stats.t = 0 } advance(dt); draw(dt); hud() } } requestAnimationFrame(frame) }
setTimeout(async () => {
  await Promise.all([ready(), document.fonts.load('700 30px GaryKorean', '개리 대 중력').catch(() => {})]); buildMountain(scene); buildProps(scene); const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(); es.add(sky); scene.environment = pm.fromScene(es, 0, 1, 2000).texture; scene.environmentIntensity = .62; scene.add(sky)
  gary = new Gary(scene); birds = [0, 1, 2, 3, 4].map(() => ({ o: birdMesh() }))
  pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(360), 3)), new THREE.PointsMaterial({ color: 0x9a8f7e, size: .16, transparent: true, opacity: .7 })); pts.frustumCulled = false; ring = new THREE.Mesh(new THREE.RingGeometry(.13, .2, 28), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, fog: false, toneMapped: false })); ring.renderOrder = 9; scene.add(pts, ring)
  reset(); mode = 'start'; $('load').hidden = true; $('start').hidden = false; requestAnimationFrame(frame)
}, 60)
window.__g = { audio, reset, bus: () => [ac, out], say, set mode(v) { mode = v }, set zone(v) { zone = v },  get p() { return p }, get tg() { return tg }, get stats() { return stats }, get mode() { return mode }, birds: () => birds, cur, cam, dist, ice, REACH, press() { held = true; press() }, release, advance, draw, hud, C, R }
