import * as THREE from 'three'
import { mesh, noise, clamp, lerp, smooth, label } from './world.js'
// Gary: an original character. A wide grey-green bullfrog in an office shirt.
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * Math.min(...r) }
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h) }
const warts = (x, y, z) => Math.max(0, noise(x * 13, y * 13, z * 13) - .25) * .035
function paint(geo) { // mottled skin, pale throat
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), a = new THREE.Color(0x4f5b3c), b = new THREE.Color(0x232b1e), pale = new THREE.Color(0xa9a883), o = new THREE.Color()
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = noise(x * 6, y * 6, z * 6) + noise(x * 15, y * 15, z * 15) * .5; o.copy(a).lerp(b, smooth(.05, .45, s)).lerp(pale, smooth(.1, -.7, n.getY(i)) * .85); c.set([o.r, o.g, o.b], i * 3) }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo
}
export class Gary {
  constructor(scene) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root); this.scene = scene
    const skin = this.skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .8, clearcoatRoughness: .28 }), limb = new THREE.MeshPhysicalMaterial({ color: 0x46523a, roughness: .5, clearcoat: .8, clearcoatRoughness: .3 })
    const cloth = new THREE.MeshStandardMaterial({ color: 0xd9d8d0, roughness: .95 }), red = new THREE.MeshStandardMaterial({ color: 0x7c1d22, roughness: .6, side: THREE.DoubleSide })
    const add = (g, m, par = this.body, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o }
    const B = [[-.8, -.7, -.7], [.8, .8, .8], .034]
    add(paint(mesh((x, y, z) => smin(ell(x, y, z, [0, -.14, 0], [.47, .38, .40]), Math.max(ell(x, y, z, [0, .15, .09], [.50, .19, .44]), y - .2), .09) - warts(x, y, z), ...B).geo), skin)
    add(mesh((x, y, z) => { const w = Math.sin(y * 34 + noise(x * 5, y * 4, z * 5) * 5) * .007 + noise(x * 7, y * 9, z * 7) * .013; return Math.max(ell(x, y, z, [0, -.15, 0], [.515, .405, .445]) + w, y - .035 - z * .05, -.43 - y) }, ...B).geo, cloth)
    // upper head hinges open at the back
    this.head = new THREE.Group(); this.head.position.set(0, .2, -.26); this.body.add(this.head)
    const hg = paint(mesh((x, y, z) => { let d = Math.max(ell(x, y, z, [0, .22, .07], [.51, .2, .47]), .205 - y); for (const s of [-1, 1]) d = smin(d, ell(x, y, z, [s * .25, .39, .1], [.145, .13, .15]), .07); return d - warts(x, y, z) }, ...B).geo); hg.translate(0, -.2, .26); add(hg, skin, this.head)
    const iris = label(256, 256, (c) => { c.fillStyle = '#c99a2e'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { c.fillStyle = Math.random() < .5 ? '#6d4a12' : '#f0ce63'; const a = Math.random() * 7, r = 20 + Math.random() * 90; c.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3, 3) } c.fillStyle = '#050505'; c.beginPath(); c.ellipse(128, 128, 52, 27, 0, 0, 7); c.fill(); c.strokeStyle = '#2a1b06'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke() })
    this.eyes = [-1, 1].map(s => {
      const g = new THREE.Group(); g.position.set(s * .27, .235, .42); this.head.add(g)
      const ball = new THREE.Group(); g.add(ball); add(new THREE.SphereGeometry(.112, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0x9a8a4a, roughness: .15, clearcoat: 1 }), ball)
      add(new THREE.SphereGeometry(.115, 28, 14, 0, Math.PI * 2, 0, .85).rotateX(Math.PI / 2), (() => { iris.center.set(.5, .5); const m = new THREE.MeshPhysicalMaterial({ map: iris, roughness: .08, clearcoat: 1 }); return m })(), ball)
      const cap = ball.children[1].geometry, u = cap.attributes.uv, p = cap.attributes.position; for (let i = 0; i < u.count; i++)u.setXY(i, .5 + p.getX(i) / .18, .5 + p.getY(i) / .18)
      const lid = add(new THREE.SphereGeometry(.125, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), limb, g); return { g, ball, lid, s }
    })
    const mouth = new THREE.MeshPhysicalMaterial({ color: 0x5a1518, roughness: .3, clearcoat: .7 })
    add(new THREE.SphereGeometry(1, 28, 12).scale(.44, .035, .39), mouth, this.body, 0, .2, .09); const roof = add(new THREE.SphereGeometry(1, 28, 12).scale(.44, .03, .4), mouth, this.head, 0, .012, .33); roof.castShadow = false
    // collar, badge
    for (const s of [-1, 1]) { const c = add(new THREE.BoxGeometry(.2, .1, .025), cloth, this.body, s * .11, .035, .475); c.rotation.set(-.35, s * .25, s * -.5) }
    const bt = label(192, 256, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#23568a'; c.fillRect(0, 0, w, 50); c.fillStyle = '#5d6b46'; c.beginPath(); c.ellipse(96, 120, 52, 34, 0, 0, 7); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 44px GaryKorean,system-ui,sans-serif'; c.fillText('개리', 96, 205); c.font = '24px GaryKorean,system-ui,sans-serif'; c.fillText('인턴', 96, 238) })
    const bd = add(new THREE.PlaneGeometry(.13, .175), new THREE.MeshStandardMaterial({ map: bt, roughness: .4 }), this.body, .25, -.12, .43); bd.rotation.set(.1, .5, -.1)
    // tie: five links that swing on their own
    this.tie = [...Array(6)].map(() => ({ p: V(0, 0, 0), o: V(0, 0, 0) })); this.links = [...Array(5)].map((_, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(.075 + i * .014, .118, .018), red); o.castShadow = true; scene.add(o); return o }); add(new THREE.SphereGeometry(.05, 12, 8), red, this.body, 0, .02, .49)
    // limbs: stretched between joints
    const seg = (r0, r1, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 14), m); o.castShadow = true; this.root.add(o); return o }, ball = (r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.castShadow = true; this.root.add(o); return o }
    const paw = (r, l) => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .42, f = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, 8), limb); f.position.set(Math.sin(a) * l * .7, 0, Math.cos(a) * l * .7); f.rotation.set(Math.PI / 2, 0, -a); f.castShadow = true; g.add(f); const t = new THREE.Mesh(new THREE.SphereGeometry(r * 1.5, 8, 6), limb); t.position.set(Math.sin(a) * l * 1.35, 0, Math.cos(a) * l * 1.35); g.add(t) } this.root.add(g); return g }
    this.arms = [-1, 1].map(s => ({ s, a: seg(.095, .085, cloth), e: ball(.088, cloth), b: seg(.06, .045, limb), h: paw(.02, .11), sh: ball(.1, cloth), hand: V(s * .5, -.3, .2) }))
    this.legs = [-1, 1].map(s => ({ s, a: seg(.12, .085, limb), e: ball(.088, limb), b: seg(.075, .045, limb), h: paw(.026, .17), sh: ball(.13, limb), hand: V(s * .4, -.5, .2) }))
    this.tongue = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1).translate(0, .5, 0), new THREE.MeshPhysicalMaterial({ color: 0xc04a5c, roughness: .22, clearcoat: 1 })); this.tip = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), this.tongue.material); for (const o of [this.tongue, this.tip]) { o.castShadow = true; o.visible = false; scene.add(o) }
    this.yaw = .5; this.open = 0; this.lid = .4; this.breath = 0; this.m = new THREE.Matrix4()
  }
  mouth(out) { return out.set(0, .22, .3).applyMatrix4(this.body.matrixWorld) }
  // s: {x,y,rot,vx,vy,ground,mood,look:[x,y],tip:Vector3|null,squash}
  update(s, dt, t) {
    const k = r => 1 - Math.exp(-r * dt), M = s.mood, fall = M == 'scream', laugh = M == 'laugh', flat = M == 'flat'
    this.root.position.set(s.x, s.y, 0); const dir = s.tip ? Math.sign(s.tip.x - s.x) : Math.sign(s.look[0]) || 1; this.yaw = lerp(this.yaw, laugh ? .1 : dir * .62, k(8))
    this.root.rotation.z = s.rot; this.body.rotation.set(flat ? 1.1 : laugh ? -.18 + Math.sin(t * 17) * .03 : 0, this.yaw, 0); this.body.position.y = flat ? -.14 : 0
    const q = s.squash; this.body.scale.set(1 + q * .45, 1 - q * .5 + Math.sin(t * 2.6) * .008, 1 + q * .4)
    const op = fall ? .85 + Math.sin(t * 38) * .07 : laugh ? .55 + Math.abs(Math.sin(t * 13)) * .3 : s.tip ? .42 : M == 'worry' ? .12 : flat ? .06 : 0
    this.open = lerp(this.open, op, k(22)); this.head.rotation.x = -this.open
    this.lid = lerp(this.lid, fall || M == 'worry' ? -.55 : laugh ? .95 : flat ? 1.25 : .34, k(12)); for (const e of this.eyes) { e.lid.rotation.x = this.lid * 1.1 - .12; e.lid.rotation.z = M == 'idle' ? e.s * -.16 : 0; const lx = clamp(s.look[0] * .1, -.5, .5) - this.yaw * .5, ly = clamp(-s.look[1] * .1, -.5, .4); e.ball.rotation.set(fall ? Math.sin(t * 20 + e.s) * .5 : ly, e.s * .22 + lx + (fall ? Math.cos(t * 23) * .4 : 0), 0); const z = fall ? 1.22 : 1; e.g.scale.setScalar(lerp(e.g.scale.x, z, k(14))) }
    this.root.updateMatrixWorld(true)
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), W = (x, y, z) => V(x * cy + z * sy, y, -x * sy + z * cy)
    const limb = (L, root, goal, bend, r, len) => {
      L.hand.lerp(goal, k(r)); const d = L.hand.clone().sub(root), l = d.length(); if (l > len * 1.98) { L.hand.copy(root).addScaledVector(d, len * 1.98 / l) }
      const h = Math.min(l / 2, len * .99), el = root.clone().lerp(L.hand, .5).addScaledVector(bend, Math.sqrt(len * len - h * h)); const put = (o, a, b) => { o.position.copy(a).lerp(b, .5); const v = b.clone().sub(a), n = v.length() || .001; o.scale.y = n; o.quaternion.setFromUnitVectors(V(0, 1, 0), v.divideScalar(n)) }
      put(L.a, root, el); put(L.b, el, L.hand); L.e.position.copy(el); L.sh.position.copy(root); L.h.position.copy(L.hand); return el
    }
    const sw = clamp(s.vx * .04, -.3, .3), up = clamp(-s.vy * .03, -.2, .5)
    for (const L of this.arms) {
      const c = L.s, r = W(c * .43, -.02, .06); let g
      if (fall) g = W(c * (.72 + Math.sin(t * 27 + c) * .14), .45 + Math.sin(t * 31 + c * 2) * .3, .15); else if (laugh) g = c > 0 ? W(.42, .12, .86) : W(-.12, -.2, .56); else if (flat) g = W(c * .72, -.42, .5); else if (s.tip) g = W(c * .58 - sw, .32 + up, .36); else if (!s.ground) g = W(c * .72, .1 + up, .2); else g = W(c * .52, -.45, .3)
      limb(L, r, g, W(c * .8, -.5, -.3).normalize(), fall ? 30 : 11, .33); L.h.rotation.set(laugh || s.tip ? -1 : .3, this.yaw + c * .3, 0)
    }
    for (const L of this.legs) {
      const c = L.s, r = W(c * .27, -.36, -.04); let g
      if (fall) g = W(c * (.5 + Math.sin(t * 24 + c) * .2), -.72 + Math.cos(t * 29 + c * 2) * .16, .2); else if (flat) g = W(c * .6, -.46, -.5); else if (!s.ground) g = W(c * .3 - s.vx * .035, -.86 + clamp(s.vy * -.02, -.05, .2) + Math.sin(t * 5 + c) * .05, .05); else g = W(c * .43, -.48, .14)
      limb(L, r, g, W(c * .75, .55, .4).normalize(), fall ? 30 : 13, .34); L.h.rotation.set(s.ground ? 0 : .9, this.yaw + c * .5, 0)
    }
    // tie
    const an = V(0, 0, .5).applyMatrix4(this.body.matrixWorld), T = this.tie; if (T[0].p.distanceTo(an) > 3) for (const n of T) { n.p.copy(an); n.o.copy(an) }
    const cen = this.root.position; T[0].p.copy(an); for (let i = 1; i < 6; i++) { const n = T[i], v = n.p.clone().sub(n.o).multiplyScalar(.94); n.o.copy(n.p); n.p.add(v); n.p.y -= 14 * dt * dt }
    for (let j = 0; j < 6; j++)for (let i = 1; i < 6; i++) { const a = T[i - 1].p, b = T[i].p, d = b.clone().sub(a), l = d.length() || .001; b.copy(a).addScaledVector(d, .1 / l); const e = b.clone().sub(cen), m = e.length(); if (m < .55) b.copy(cen).addScaledVector(e, .55 / m); if (b.z < .3) b.z = .3 }
    this.links.forEach((o, i) => { const a = T[i].p, b = T[i + 1].p, y = a.clone().sub(b).normalize(), z = a.clone().sub(cen).normalize(), x = y.clone().cross(z).normalize(); z.crossVectors(x, y); o.position.copy(a).lerp(b, .5); o.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)) })
    // tongue
    this.tongue.visible = this.tip.visible = !!s.tip
    if (s.tip) { const a = this.mouth(V(0, 0, 0)), d = s.tip.clone().sub(a), l = d.length() || .01, w = clamp(.17 / Math.sqrt(l + .3), .06, .12); this.tongue.position.copy(a); this.tongue.scale.set(w, l, w); this.tongue.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l)); this.tip.position.copy(s.tip) }
  }
}
