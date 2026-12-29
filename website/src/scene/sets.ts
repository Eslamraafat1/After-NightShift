import * as THREE from "three";
import { buildProp, mat, type PropName } from "./props";
import { box, random, streetSet } from "./street";

/** One place in the neighbourhood for each inner page. No lettering anywhere, so a picture may be mirrored for the other reading direction. The subject stands left of centre: Arabic titles sit on the right. */
type V = [number, number, number];
export interface View { eye: V; to: V; fov: number }
export interface Place { group: THREE.Group; wide: View; tall: View; span: number; key?: number; dome?: number; keyAt?: V; aperture?: number; fog?: [number, number] }
const CREAM = "#f3ead2"; const TEAL = "#0c6f64"; const TOMATO = "#d8361c"; const GOLD = "#ffcf66"; const INK = "#0a2a29";
const PICK = [TOMATO, TEAL, GOLD, "#2f5fb8", "#b5472d", "#3f7a45"];

const shape = (g: THREE.BufferGeometry, m: THREE.Material, p: V = [0, 0, 0], q: V = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...q); o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial); return o; };
const cyl = (a: number, b: number, h: number, m: THREE.Material, p?: V, q?: V) => shape(new THREE.CylinderGeometry(a, b, h, 40), m, p, q);
const ball = (r: number, m: THREE.Material, p?: V) => shape(new THREE.SphereGeometry(r, 32, 24), m, p);
const ring = (r: number, t: number, m: THREE.Material, p?: V, q?: V, arc = Math.PI * 2) => shape(new THREE.TorusGeometry(r, t, 20, 72, arc), m, p, q);
const line = (pts: V[], r: number, m: THREE.Material) => shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), 90, r, 10), m);
const prop = (n: PropName, a: string, r: () => number, p: V, s = 1, turn = 0) => { const o = buildProp(n, a, r); o.scale.multiplyScalar(s); o.position.set(...p); o.rotation.y = turn; return o; };
const lamp = (color: string, power: number, reach: number, p: V) => { const l = new THREE.PointLight(color, power, reach, 1.7); l.position.set(...p); return l; };
const bulb = (p: V, s = 1) => new THREE.Group().add(ball(0.13 * s, mat.glow("#fff0c4", 2.2), p), cyl(0.06 * s, 0.06 * s, 0.14 * s, mat.paint(INK), [p[0], p[1] + 0.17 * s, p[2]]));
/** A sagging cable with bulbs. */
function string(a: V, b: V, sag: number, n: number, s = 1) {
  const g = new THREE.Group(); const at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t];
  g.add(line([0, 0.25, 0.5, 0.75, 1].map(at), 0.018, mat.paint(INK))); for (let i = 1; i <= n; i++) { const [x, y, z] = at(i / (n + 1)); g.add(bulb([x, y - 0.2 * s, z], s)); } return g;
}
/** A window with a real frame, sill and sometimes a balcony. */
function pane(g: THREE.Group, x: number, y: number, z: number, lit: number | null, o: { w?: number; h?: number; balcony?: boolean; wash?: () => number } = {}) {
  const { w = 1.35, h = 1.7 } = o; const f = mat.paint("#e6dcc0"); g.add(box(w, h, 0.1, lit === null ? mat.glass() : mat.room(lit % 5), x, y, z));
  for (const e of [-w / 2, 0, w / 2]) g.add(box(0.09, h + 0.1, 0.14, f, x + e, y, z + 0.06)); for (const e of [-h / 2, h / 2]) g.add(box(w + 0.2, 0.1, 0.2, f, x, y + e, z + 0.08));
  if (!o.balcony) return; const b = w + 0.7; g.add(box(b, 0.14, 1, mat.plaster("#8d9a8f"), x, y - h / 2 - 0.12, z + 0.5), box(b, 0.08, 0.08, mat.paint("#123c3a"), x, y - h / 2 + 0.68, z + 0.96));
  for (let k = 0; k <= 10; k++) g.add(box(0.04, 0.76, 0.04, mat.paint("#123c3a"), x - b / 2 + (k * b) / 10, y - h / 2 + 0.3, z + 0.96));
  if (o.wash) for (let k = 0; k < 3; k++) g.add(box(0.42, 0.5 + o.wash() * 0.25, 0.03, mat.cloth(["#ff6a4d", "#ffdf8e", "#a9c7ff", "#f2faf4"][Math.floor(o.wash() * 4)]!), x - 0.55 + k * 0.55, y - h / 2 + 0.36, z + 1.05));
}
const slats = (g: THREE.Group, x: number, w: number, from: number, to: number, z: number, c: string) => { for (let y = from; y < to; y += 0.245) g.add(box(w, 0.225, 0.1, mat.paint(c), x, y + 0.12, z)); };

const places = {
  /** The covered market: two rows of stalls running away under strings of bulbs. */
  market(r) {
    const g = new THREE.Group(); g.add(box(40, 0.4, 70, mat.asphalt(), 0, -0.2, -10)); const goods: PropName[] = ["lamp", "teaGlasses", "basket", "jars", "pot", "tote", "coffeeBag", "kanaka", "puzzle", "blocks", "top", "biscuits", "cushion", "flask", "drawing", "bottle", "yogaMat", "hibiscus"];
    for (const s of [-1, 1]) {
      for (let b = 0; b < 6; b++) { const h = 13 + r() * 5; g.add(box(5, h, 7.8, mat.plaster(["#14525a", "#1a6064", "#104349"][b % 3]!), s * 9.6, h / 2, 8 - b * 8)); for (let f = 0; f < 3; f++) for (const d of [-1.9, 1.9]) g.add(box(0.12, 1.8, 1.4, r() > 0.45 ? mat.room(Math.floor(r() * 5)) : mat.glass(), s * 7.05, 6.6 + f * 2.8, 8 - b * 8 + d)); }
      for (let k = 0; k < 8; k++) {
        const z = 9 - k * 4.4; const x = s * 4.4; const c = PICK[(k * 2 + (s > 0 ? 1 : 0)) % 6]!; g.add(box(2.4, 1.15, 3.9, mat.wood("#8a5a33"), x, 0.58, z), box(2.6, 0.1, 4.1, mat.wood("#b27a45"), x, 1.2, z), box(0.05, 0.8, 3.7, mat.paint(c), x - s * 1.24, 0.6, z));
        for (const d of [-1.95, 1.95]) g.add(cyl(0.06, 0.06, 4, mat.paint("#1c2b2a"), [x - s * 1.2, 2, z + d]), cyl(0.06, 0.06, 4.6, mat.paint("#1c2b2a"), [x + s * 1.2, 2.3, z + d]));
        for (let i = 0; i < 9; i++) { const w = box(3.2, 0.07, 0.455, mat.cloth(i % 2 ? CREAM : c), x - s * 0.15, 4.25, z - 1.82 + i * 0.455); w.rotation.z = s * 0.24; g.add(w); const v = box(0.05, 0.4, 0.455, mat.cloth(i % 2 ? CREAM : c), x - s * 1.7, 3.7, z - 1.82 + i * 0.455); g.add(v); }
        for (let i = 0; i < 3; i++) g.add(prop(goods[Math.floor(r() * goods.length)]!, PICK[Math.floor(r() * 6)]!, r, [x - s * 0.35 + (i % 2) * s * 0.7, 1.25, z - 1.25 + i * 1.25], 0.44, -s * (0.75 + r() * 0.4)));
        g.add(bulb([x - s * 0.6, 3.2, z], 1.2)); if (k < 7) g.add(lamp("#ffc776", 15, 8, [x - s * 1, 2.9, z + 0.3]));
      }
    }
    for (let k = 0; k < 6; k++) g.add(string([-6.8, 7.2, 8 - k * 5.5], [6.8, 7.2, 5 - k * 5.5], 1.3, 9, 1.25));
    g.add(box(15, 9, 0.3, mat.glow("#ffb45e", 1.5), 0, 4.5, -29)); g.add(prop("scooter", "#ff6a4d", r, [-1.1, 0, -1.5], 0.8, -1.1));
    return { group: g, span: 17, key: 0.9, dome: 1.1, fog: [18, 78], wide: { eye: [0.4, 2.35, 16], to: [1.9, 2.9, 0], fov: 38 }, tall: { eye: [0, 2.6, 17], to: [0, 4.6, 0], fov: 50 } };
  },
  /** Roofs under a low moon: water tanks, dishes, washing and a pigeon tower. */
  tonight(r) {
    const g = new THREE.Group(); g.add(ball(4.6, mat.glow("#ffe9b8", 1.15), [-9, 17.5, -34])); for (let i = 0; i < 150; i++) g.add(ball(0.035 + r() * 0.05, mat.glow("#d9efe9", 1.1), [-34 + r() * 68, 13 + r() * 24, -36 - r() * 4]));
    for (let row = 0; row < 6; row++) for (let i = -5; i <= 5; i++) {
      const z = 5 - row * 5.4; const w = 4.4 + r() * 1.6; const x = i * 6.2 + (row % 2) * 3 + r(); const h = 4.6 + r() * 4.4 + row * 0.85 - (row === 0 ? 2.4 : 0); g.add(box(w, h, 4.4, mat.plaster(["#14525a", "#1a6064", "#104349", "#2b4a46"][Math.floor(r() * 4)]!), x, h / 2, z)); const m = mat.plaster("#51605a");
      for (const e of [-1, 1]) g.add(box(0.2, 0.55, 4.4, m, x + e * (w / 2 - 0.1), h + 0.27, z)); g.add(box(w, 0.55, 0.2, m, x, h + 0.27, z + 2.1));
      for (let f = 0; f < 4; f++) for (const e of [-1, 1]) if (h - 1.6 - f * 2.4 > 0.5) pane(g, x + e * w * 0.24, h - 1.6 - f * 2.4, z + 2.2, r() > 0.5 ? Math.floor(r() * 5) : null, { w: 1.1, h: 1.35 });
      const what = Math.floor(r() * 5);
      if (what === 0) g.add(cyl(0.75, 0.75, 1.3, mat.paint("#c9d2cb"), [x, h + 1.4, z]), ...[-0.5, 0.5].map((q) => box(0.1, 0.8, 0.1, mat.paint(INK), x + q, h + 0.4, z)));
      if (what === 1) { const d = shape(new THREE.SphereGeometry(0.8, 28, 14, 0, 6.3, 0, 0.95), mat.paint("#dfe6e0"), [x, h + 1.3, z], [0.9 + Math.PI, 0.4, 0]); (d.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; g.add(d, cyl(0.05, 0.05, 1.2, mat.steel(), [x, h + 0.6, z])); }
      if (what === 2) { g.add(line([[x - w * 0.4, h + 1.6, z + 1], [x, h + 1.4, z + 1], [x + w * 0.4, h + 1.6, z + 1]], 0.02, mat.paint(INK))); for (let k = 0; k < 5; k++) g.add(box(0.5, 0.75, 0.03, mat.cloth(["#ff6a4d", "#ffdf8e", "#a9c7ff", "#f2faf4"][Math.floor(r() * 4)]!), x - w * 0.32 + k * w * 0.16, h + 1.05, z + 1)); for (const e of [-1, 1]) g.add(cyl(0.04, 0.04, 1.6, mat.steel(), [x + e * w * 0.42, h + 0.8, z + 1])); }
      if (what === 3) { g.add(box(1.9, 1.7, 1.7, mat.plaster("#6d6250"), x, h + 0.85, z - 0.6)); pane(g, x, h + 1, z + 0.3, 2, { w: 0.8, h: 0.9 }); }
    }
    for (let k = 0; k < 7; k++) { const y = 6.6 + k * 0.95; for (const e of [-1, 1]) for (const d of [-1, 1]) g.add(box(0.12, 0.95, 0.12, mat.wood("#8a5a33"), -4.2 + e * 0.85, y, -1 + d * 0.85)); g.add(box(1.95, 0.1, 1.95, mat.wood(k % 2 ? TOMATO : GOLD), -4.2, y + 0.46, -1)); for (const e of [-0.5, 0, 0.5]) g.add(box(0.08, 0.8, 0.05, mat.wood("#b27a45"), -4.2 + e, y, -0.12)); }
    g.add(string([-4.2, 12.6, 0], [9, 9.4, 2.5], 1.5, 11, 1.2), lamp("#ffc776", 26, 13, [-3, 9.4, 3.5]), lamp("#ffc776", 20, 12, [5, 8.8, 5]));
    for (const [bx, by, bz, q] of [[-6.6, 14.2, 1, 0.3], [-7.8, 15.3, 0, -0.2], [-2, 15, 1.5, 0.5], [0.4, 13.7, 2, 0.1], [-9.3, 13.8, 1, 0.6]] as const) { const b = new THREE.Group(); b.add(ball(0.16, mat.paper(CREAM), [0, 0, 0])); b.children[0]!.scale.set(2, 0.8, 0.9); for (const s of [-1, 1]) { const w = box(0.34, 0.03, 0.85, mat.paper(CREAM), 0, 0.14, s * 0.42); w.rotation.x = -s * 0.55; b.add(w); } b.position.set(bx, by, bz); b.rotation.set(0.5, q, 0.2); g.add(b); }
    return { group: g, span: 22, key: 0.85, dome: 1.25, keyAt: [-10, 13, -4], fog: [22, 70], wide: { eye: [-1, 10.6, 21], to: [0.8, 10.9, 0], fov: 40 }, tall: { eye: [-4, 11.4, 23], to: [-4.6, 13, 0], fov: 50 } };
  },
  /** Three big windows on one wall: the shop, the seller and the buyer. */
  windows(r) {
    const g = new THREE.Group(); g.add(box(40, 0.4, 20, mat.asphalt(), 0, -0.2, 8)); const wall = mat.plaster("#1a6064"); const rooms: { x: number; c: string; items: [PropName, number, number][] }[] = [{ x: -6.4, c: "#0b6258", items: [["box", -0.9, 0.62], ["lamp", 0.75, 0.62]] }, { x: -0.6, c: "#8c3b26", items: [["phone", -0.5, 0.72], ["espresso", 0.85, 0.5]] }, { x: 5.2, c: "#27508f", items: [["clinicPlant", 0.5, 0.62], ["cushion", -0.8, 0.5]] }];
    g.add(box(30, 2.4, 1, wall, 0, 1.2, 0), box(30, 9, 1, wall, 0, 11.5, 0)); for (const x of [-12, -3.5, 2.3, 11]) g.add(box(x < -4 || x > 3 ? 7.1 : 1.8, 4.6, 1, wall, x, 4.7, 0));
    for (const o of rooms) {
      g.add(box(4.2, 4.8, 0.1, mat.glow("#e79a45", 0.6), o.x, 4.7, -2.6), box(4.2, 0.2, 3, mat.wood("#8a5a33"), o.x, 2.35, -1)); for (const s of [-1, 1]) g.add(box(0.1, 4.8, 3, mat.plaster(o.c), o.x + s * 2.05, 4.7, -1.1)); for (let k = 0; k < 2; k++) { g.add(box(3.6, 0.08, 0.5, mat.wood("#5a3318"), o.x, 4.4 + k * 1.1, -2.3)); for (let i = 0; i < 7; i++) g.add(box(0.28, 0.4 + r() * 0.35, 0.3, mat.paper(PICK[Math.floor(r() * 6)]!), o.x - 1.4 + i * 0.46, 4.7 + k * 1.1, -2.3)); }
      const f = mat.paint(CREAM); for (const s of [-1, 1]) g.add(box(0.26, 4.9, 0.5, f, o.x + s * 2.1, 4.7, 0.42)); for (const s of [-1, 1]) g.add(box(4.6, 0.26, 0.6, f, o.x, 4.7 + s * 2.4, 0.45)); g.add(box(4.8, 0.16, 1.3, mat.plaster("#8d9a8f"), o.x, 2.24, 0.9));
      for (const s of [-1, 1]) for (let i = 0; i < 14; i++) g.add(box(1.5, 0.27, 0.1, mat.paint(o.c), o.x + s * 3, 2.55 + i * 0.32, 0.62));
      o.items.forEach(([n, x, s]) => g.add(prop(n, TOMATO, r, [o.x + x, 2.46, 0.55], s, x > 0 ? -0.2 : 0.25))); g.add(bulb([o.x + 0.3, 6.5, -0.7], 1.4), lamp("#ffc776", 34, 10, [o.x + 0.3, 5.9, 0.2]), lamp("#ffc776", 14, 7, [o.x, 4.4, 2.6]));
    }
    g.add(string([-13, 9.2, 1.6], [13, 9.4, 1.6], 1.1, 15, 1.2), line([[-6.4, 2.5, 1.3], [-3.5, 1.7, 1.7], [-0.6, 2.6, 1.3], [2.3, 1.7, 1.7], [5.2, 2.6, 1.3]], 0.05, mat.cloth("#ff6a4d")));
    return { group: g, span: 13, key: 1.2, dome: 1.1, wide: { eye: [-3.6, 4.6, 17.5], to: [0.6, 5, 0], fov: 40 }, tall: { eye: [-2.6, 5.4, 25], to: [-0.6, 7.4, 0], fov: 43 } };
  },
  /** The shutter is down, light leaks under it, and the phone on the pavement is ringing with orders. */
  shutter(r) {
    const g = new THREE.Group(); g.add(box(50, 0.4, 24, mat.asphalt(), 0, -0.2, 8), box(50, 0.34, 5, mat.plaster("#51605a"), 0, 0.02, 1.6)); const wall = mat.plaster("#14525a");
    for (const x of [-14.2, 9.6]) g.add(box(9, 12, 1, wall, x, 6, -0.2)); g.add(box(40, 6, 1, wall, 0, 10.4, -0.2)); slats(g, -2.3, 14.6, 0.52, 6.7, 0, TEAL); g.add(box(14.6, 0.3, 0.3, mat.glow("#ffd382", 1.7), -2.3, 0.34, -0.12)); for (const s of [-1, 1]) g.add(box(0.5, 7.2, 0.9, mat.paint("#0b6258"), -2.3 + s * 7.5, 3.7, 0.1));
    g.add(box(15.8, 1.7, 0.8, mat.paint("#0b6258"), -2.3, 7.7, 0.4), box(14.8, 1.1, 0.1, mat.paint("#ffdf8e"), -2.3, 7.7, 0.84)); for (let i = 0; i < 17; i++) g.add(ball(0.12, mat.glow("#fff0c4", 1.8), [-9.6 + i * 0.91, 8.72, 0.7]));
    g.add(prop("phone", TOMATO, r, [-5.4, 0.2, 3.2], 1.45, 0.25), prop("box", TOMATO, r, [-2.6, 0.2, 2.7], 0.95, -0.2), prop("box", TEAL, r, [-2.4, 1.24, 2.7], 0.72, 0.25), prop("box", GOLD, r, [-0.7, 0.2, 3.1], 0.7, 0.3), prop("scooter", "#ff6a4d", r, [2.9, 0.2, 3.1], 1.12, -0.35), prop("coffeeBag", "#8c3b26", r, [-7.8, 0.2, 2.4], 0.6, 0.4));
    g.add(lamp("#ffdf8e", 30, 8, [-5.2, 2, 4.6]), lamp("#ffc776", 24, 9, [-2.3, 0.5, 1.4]), lamp("#ffc776", 26, 12, [-2.3, 9.6, 3.4]));
    return { group: g, span: 13, key: 1.15, dome: 1.05, wide: { eye: [-4.6, 2, 16], to: [0, 4, 0], fov: 39 }, tall: { eye: [-4.6, 2.2, 18], to: [-3.2, 5.6, 0], fov: 46 } };
  },
  /** A balcony that is also a shop: a phone, a coffee and a parcel, with the city awake behind. */
  balcony(r) {
    const g = new THREE.Group(); g.add(box(24, 0.4, 7, mat.plaster("#3b5a55"), 0, -0.2, 1)); for (let i = 0; i < 8; i++) for (let k = 0; k < 24; k++) g.add(box(0.96, 0.02, 0.82, mat.glaze((i + k) % 2 ? "#8c3b26" : "#e6d6b4"), -11.5 + k, 0.02, -2 + i * 0.86));
    g.add(box(24, 0.16, 0.26, mat.paint("#123c3a"), 0, 2.5, -2.3), box(24, 0.1, 0.12, mat.paint("#123c3a"), 0, 0.35, -2.3)); for (let k = 0; k < 40; k++) { g.add(box(0.07, 2.2, 0.07, mat.paint("#123c3a"), -11.7 + k * 0.6, 1.4, -2.3)); if (k % 2) g.add(ring(0.24, 0.03, mat.paint("#123c3a"), [-11.4 + k * 0.6, 1.5, -2.3])); }
    for (let row = 0; row < 4; row++) for (let i = -7; i <= 7; i++) { const h = 5 + r() * 9 - row * 0.4; const x = i * 5.2 + r() * 2; const z = -20 - row * 7; const w = 4 + r(); g.add(box(w, 22, 4, mat.plaster(["#0f3f46", "#14525a", "#12343a"][Math.floor(r() * 3)]!), x, h - 11, z)); for (let f = 0; f < 6; f++) for (const e of [-1.2, 0, 1.2]) if (r() > 0.42) g.add(box(0.72, 0.95, 0.1, mat.glow(["#ffc776", "#ffdf8e", "#ff9d5c", "#bfe6dc"][Math.floor(r() * 4)]!, 1.1), x + e, h - 1 - f * 1.75, z + 2.05)); }
    g.add(cyl(1.75, 1.75, 0.14, mat.wood("#b27a45"), [-3, 2.05, 0.8]), cyl(0.12, 0.16, 2, mat.paint(INK), [-3, 1, 0.8]), cyl(0.95, 1, 0.1, mat.paint(INK), [-3, 0.07, 0.8]));
    g.add(prop("phone", TOMATO, r, [-3.75, 2.12, 0.9], 0.62, 0.5), prop("kanaka", "", r, [-2.35, 2.12, 0.25], 0.42, 0.4), prop("espresso", "", r, [-2.5, 2.12, 1.55], 0.3, 0.1), prop("box", TOMATO, r, [-6.4, 0.03, 0.9], 0.95, 0.45), prop("box", TEAL, r, [-6.3, 1.07, 0.85], 0.62, 0.1), prop("lamp", TOMATO, r, [-0.2, 0.03, -0.8], 1.15, 0), prop("clinicPlant", TEAL, r, [3.6, 0.03, -1.1], 0.95, 0));
    g.add(string([-12, 7.4, -1.6], [12, 7.8, -1.6], 1.4, 13, 1.35), lamp("#ffc776", 16, 9, [-0.2, 2.4, 1.9]), lamp("#ffdf8e", 12, 5, [-3.5, 3, 2.2]), lamp("#ffc776", 24, 12, [-4, 6, 1.4]));
    return { group: g, span: 11, key: 0.95, dome: 0.95, aperture: 0.13, wide: { eye: [-3.4, 3.8, 11.5], to: [-0.6, 3.6, 0], fov: 40 }, tall: { eye: [-3.4, 4, 13], to: [-2.9, 5, 0], fov: 50 } };
  },
  /** The basket goes down on its rope, as it always has. */
  basket(r) {
    const g = new THREE.Group(); const wall = mat.plaster("#14525a"); g.add(box(30, 34, 1, wall, 0, 10, -1), box(11, 34, 6, mat.plaster("#104349"), 15, 10, 0)); for (let f = 0; f < 6; f++) for (let k = -3; k <= 2; k++) pane(g, k * 4.1 + 0.4, 1.5 + f * 4.6, -0.45, r() > 0.42 ? Math.floor(r() * 5) : null, { w: 1.7, h: 2.2, balcony: (k + f) % 2 === 0 || r() > 0.72, wash: r() > 0.4 ? r : undefined });
    const x = -3.7; g.add(line([[x, 16.2, 0.5], [x + 0.05, 15.6, 1.9], [x, 12, 2.1], [x + 0.12, 9.8, 2.1]], 0.05, mat.cloth(CREAM))); const b = new THREE.Group(); b.add(prop("basket", TOMATO, r, [0, 0, 0], 1.12, 0.3), prop("coffeeBag", "#8c3b26", r, [-0.35, 1.2, 0.1], 0.46, 0.3), prop("bottle", TEAL, r, [0.5, 1.2, -0.1], 0.5), ring(1.05, 0.05, mat.wood("#a9713e"), [0, 1.65, 0], undefined, Math.PI)); b.position.set(x + 0.12, 7.05, 2.1); b.rotation.z = 0.05; g.add(b);
    g.add(string([-14, 13.6, 2.6], [11, 15, 2.6], 1.8, 12, 1.4), string([-14, 5, 3.4], [11, 3.6, 3.4], 1.4, 12, 1.3), lamp("#ffc776", 44, 9, [x + 1.4, 10, 4.2]), lamp("#ffc776", 26, 9, [4, 5.4, 4]), lamp("#ffc776", 26, 9, [-9, 13, 4]));
    return { group: g, span: 15, key: 1.05, dome: 1.1, wide: { eye: [-3, 6.6, 17.5], to: [0.2, 9.4, 0], fov: 40 }, tall: { eye: [-3, 6.4, 19], to: [-3, 11.4, 0], fov: 47 } };
  },
  /** A brass balance on the counter: goods on one side, coins on the other. */
  scale(r) {
    const g = new THREE.Group(); g.add(box(26, 0.5, 8, mat.wood("#8a5a33"), 0, -0.25, 1), box(26, 14, 0.3, mat.plaster("#12545a"), 0, 5, -4)); for (let k = 0; k < 4; k++) { const y = 1.4 + k * 2.1; g.add(box(26, 0.12, 1, mat.wood("#5a3318"), 0, y, -3.4)); for (let i = 0; i < 26; i++) if (r() > 0.18) { const h = 0.7 + r() * 0.95; const c = PICK[Math.floor(r() * 6)]!; g.add(r() > 0.5 ? box(0.62, h, 0.6, mat.paper(c), -12.4 + i, y + h / 2 + 0.06, -3.4) : cyl(0.3, 0.3, h, mat.glaze(c), [-12.4 + i, y + h / 2 + 0.06, -3.4])); } g.add(box(26, 0.05, 0.05, mat.glow("#ffc776", 1.3), 0, y - 0.1, -2.95)); }
    const s = new THREE.Group(); const tilt = 0.11; s.add(cyl(1.15, 1.35, 0.3, mat.brass(), [0, 0.15, 0]), cyl(0.14, 0.24, 5, mat.brass(), [0, 2.7, 0]), ball(0.34, mat.brass(), [0, 5.35, 0]), cyl(0.1, 0.1, 6.6, mat.brass(), [0, 5, 0], [0, 0, Math.PI / 2 + tilt]));
    for (const e of [-1, 1]) { const px = e * 3.2; const py = 5 + e * 3.2 * tilt; const y = py - 3.1; for (const a of [0.4, 2.5, 4.6]) s.add(line([[px, py, 0], [px + Math.cos(a) * 0.65, (py + y) / 2, Math.sin(a) * 0.65], [px + Math.cos(a) * 1.3, y + 0.1, Math.sin(a) * 1.3]], 0.025, mat.brass())); s.add(cyl(1.4, 0.8, 0.26, mat.brass(), [px, y, 0]), cyl(1.32, 1.32, 0.03, mat.brass(), [px, y + 0.14, 0])); if (e < 0) s.add(prop("box", TOMATO, r, [px, y + 0.15, 0], 0.78, 0.3)); else for (const [cx, cz, n] of [[-0.45, 0.2, 7], [0.3, 0.45, 5], [0.35, -0.35, 9], [-0.4, -0.5, 4]] as const) for (let i = 0; i < n; i++) s.add(cyl(0.32, 0.32, 0.085, mat.brass(), [px + cx + (i % 3) * 0.015, y + 0.2 + i * 0.09, cz])); }
    s.position.set(-3.4, 0, 0.6); s.rotation.y = 0.18; g.add(s, prop("lamp", TOMATO, r, [2.9, 0, -0.9], 1.5), prop("coins", "", r, [0.9, 0, 2.6], 0.62, 0.3), prop("kanaka", "", r, [-8.3, 0, 0.6], 0.9, 0.5)); g.add(lamp("#ffc776", 30, 12, [2.9, 2.6, 2.6]), lamp("#ffc776", 34, 11, [-6, 6.6, 3.6]));
    return { group: g, span: 11, key: 1.5, dome: 0.9, wide: { eye: [-3.4, 3.1, 13], to: [0, 3.4, 0], fov: 39 }, tall: { eye: [-3.4, 3.3, 15.5], to: [-3.2, 5, 0], fov: 46 } };
  },
  /** Three brass padlocks on a chain across the shutter. */
  locks(r) {
    const g = new THREE.Group(); slats(g, 0, 30, -4, 13, 0, TEAL); for (const x of [-9.6, 4.6]) g.add(box(0.6, 18, 0.5, mat.paint("#0b6258"), x, 4, 0.2));
    const lock = (x: number, y: number, s: number, q: number) => { const o = new THREE.Group(); o.add(box(2.5, 2.1, 0.95, mat.brass(), 0, 0, 0), box(2.7, 0.24, 1.05, mat.brass(), 0, 0.86, 0), box(2.7, 0.24, 1.05, mat.brass(), 0, -0.86, 0), ring(0.82, 0.21, mat.steel(), [0, 1.75, 0], undefined, Math.PI), cyl(0.21, 0.21, 0.85, mat.steel(), [-0.82, 1.35, 0]), cyl(0.21, 0.21, 0.85, mat.steel(), [0.82, 1.35, 0]), cyl(0.36, 0.36, 0.08, mat.steel(), [0, 0.1, 0.49], [Math.PI / 2, 0, 0]), cyl(0.15, 0.15, 0.1, mat.paint(INK), [0, 0.18, 0.51], [Math.PI / 2, 0, 0]), box(0.13, 0.42, 0.06, mat.paint(INK), 0, -0.06, 0.53)); for (const a of [-1, 1]) for (const b of [-1, 1]) o.add(ball(0.09, mat.steel(), [a * 1.05, b * 0.55, 0.49])); o.position.set(x, y, 1.05); o.rotation.z = q; o.scale.setScalar(s); return o; };
    const pts: V[] = [[-11, 8.4, 0.62], [-6.4, 7, 0.62], [-2.6, 5.4, 0.62], [1, 3.9, 0.62], [6, 3, 0.62], [12, 3.4, 0.62]]; const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const n = 52; for (let i = 0; i < n; i++) { const p = c.getPointAt(i / n); const t = c.getTangentAt(i / n); const l = ring(0.3, 0.085, mat.steel(), [p.x, p.y, p.z]); l.scale.x = 1.55; l.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, Math.atan2(t.y, t.x)); g.add(l); }
    g.add(lock(-6.4, 4.6, 1.12, 0.05), lock(-2.5, 2.9, 1.2, -0.06), lock(1.2, 1.4, 1.04, 0.04), lamp("#ffc776", 90, 15, [-6.6, 8.4, 6]), lamp("#ffc776", 40, 16, [2.4, 1, 9.5]), ball(0.01, mat.steel(), [r(), 0, 0]));
    return { group: g, span: 13, key: 1.7, dome: 0.8, keyAt: [-8, 12, 9], wide: { eye: [-4.2, 2.6, 14.5], to: [-0.2, 3.9, 0], fov: 38 }, tall: { eye: [-3.6, 2.2, 18.5], to: [-2.6, 5.2, 0], fov: 46 } };
  },
  /** The phone is a building on the street, and its screen is the shop window. */
  phone(r) {
    const g = streetSet({ props: ["box", "basket", "lamp"], seed: 21, shutter: 0.8, tint: TOMATO }).group; const p = new THREE.Group(); p.add(box(4.3, 8.5, 0.55, mat.paint(INK), 0, 4.25, 0), box(3.85, 7.95, 0.05, mat.glow("#ffc776", 0.5), 0, 4.25, 0.29), box(3.5, 1.15, 0.12, mat.paint(TEAL), 0, 7.3, 0.36));
    (["lamp", "kanaka", "dominoes", "coffeeBag"] as const).forEach((n, i) => { const [x, y] = [i % 2 ? 0.9 : -0.9, i < 2 ? 4.55 : 2.2]; p.add(box(1.62, 2.05, 0.1, mat.paper(CREAM), x, y + 0.95, 0.34), box(1.62, 0.1, 0.7, mat.wood("#a8743d"), x, y, 0.66), prop(n, PICK[i]!, r, [x, y + 0.05, 0.7], 0.42, 0.15)); }); p.add(box(3.5, 0.95, 0.12, mat.paint(TOMATO), 0, 1.15, 0.36));
    p.position.set(-3.3, 0.18, 3.9); p.rotation.y = 0.26; g.add(p, prop("scooter", "#ff6a4d", r, [0.9, 0.02, 5.2], 1, -0.5), prop("box", TOMATO, r, [-6.4, 0.18, 4.4], 0.72, 0.4), lamp("#ffdf8e", 30, 12, [-2.2, 4.4, 9]));
    return { group: g, span: 15, key: 1.35, dome: 1.2, fog: [20, 52], wide: { eye: [-3, 2.2, 19], to: [0.6, 5, 0], fov: 36 }, tall: { eye: [-3, 2.3, 22.5], to: [-2.8, 6.6, 0], fov: 42 } };
  },
  /** The street itself, open late. */
  street(r) {
    const g = streetSet({ props: ["box", "lamp", "basket"], seed: 21, shutter: 0.92, scooter: true, tint: TEAL }).group; g.add(string([-16, 8.6, 5], [16, 9.2, 5], 1.6, 17, 1.3), lamp("#ffc776", 50, 12, [0.4, 3.4, 4.4]), ball(0.01, mat.steel(), [r(), 0, 0]));
    return { group: g, span: 17, key: 1.5, dome: 1.25, fog: [22, 56], wide: { eye: [-3.4, 1.9, 19.5], to: [1.6, 5, 0], fov: 40 }, tall: { eye: [-1.6, 2, 21], to: [0.4, 7.4, 0], fov: 48 } };
  },
  /** A front door, a brass letter slot, and notes slipped underneath. */
  door(r) {
    const g = new THREE.Group(); g.add(box(30, 0.4, 14, mat.plaster("#3b5a55"), 0, -0.2, 5)); const wall = mat.plaster("#14525a"); for (const x of [-11.4, 5]) g.add(box(9.6, 14, 1, wall, x, 7, 0)); g.add(box(30, 6, 1, wall, 0, 12, 0)); const x = -3.2; g.add(box(6.6, 0.35, 1.8, mat.plaster("#8d9a8f"), x, 0.06, 0.9));
    const d = mat.paint(TOMATO); g.add(box(4.5, 8, 0.4, d, x, 4.45, -0.1), box(4.5, 0.16, 0.2, mat.glow("#ffd382", 1.7), x, 0.34, 0)); for (const [px, py, w, h] of [[-1, 6.4, 1.6, 2.8], [1, 6.4, 1.6, 2.8], [-1, 2, 1.6, 2.2], [1, 2, 1.6, 2.2]] as const) g.add(box(w, h, 0.12, mat.paint("#b32c17"), x + px, py, 0.16), box(w - 0.35, h - 0.35, 0.1, d, x + px, py, 0.24));
    g.add(box(1.8, 0.62, 0.1, mat.brass(), x, 3.95, 0.24), box(1.35, 0.16, 0.12, mat.paint(INK), x, 3.95, 0.27), cyl(0.2, 0.2, 0.3, mat.brass(), [x + 1.75, 3.9, 0.4], [Math.PI / 2, 0, 0]), ball(0.28, mat.brass(), [x + 1.75, 3.9, 0.66]), ring(0.42, 0.09, mat.brass(), [x, 6.1, 0.36])); for (const s of [-1, 1]) g.add(box(0.5, 8.8, 0.8, mat.paint(CREAM), x + s * 2.5, 4.5, 0.3)); g.add(box(6, 0.6, 1, mat.paint(CREAM), x, 9, 0.4), shape(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 48, 1, false, Math.PI / 2, Math.PI), mat.glow("#ffc776", 0.9), [x, 9.3, 0.3], [Math.PI / 2, 0, 0]));
    const letter = (p: V, q: V, c: string, s = 1) => { const o = new THREE.Group(); o.add(box(1.5 * s, 0.03, s, mat.paper(CREAM), 0, 0, 0), box(0.22 * s, 0.035, 0.24 * s, mat.paper(c), 0.55 * s, 0.01, -0.3 * s)); for (let i = 0; i < 3; i++) o.add(box(0.75 * s, 0.034, 0.05 * s, mat.paper(INK), -0.2 * s, 0.01, (i - 0.6) * 0.17 * s)); o.position.set(...p); o.rotation.set(...q); return o; };
    g.add(letter([x + 0.1, 4, 0.75], [0.3, 0.1, 0], TOMATO, 0.95), letter([x - 1, 0.28, 1.4], [0, 0.5, 0], TEAL), letter([x + 0.6, 0.3, 1.7], [0, -0.35, 0], TOMATO), letter([x + 1.6, 0.04, 3], [0, 0.9, 0], "#2f5fb8"), letter([x - 2.2, 0.04, 3.1], [0, -0.8, 0], GOLD), prop("clinicPlant", TEAL, r, [x - 5, 0, 1.6], 1.25), prop("basket", TOMATO, r, [x + 4.4, 0, 1.6], 0.9, 0.4));
    for (const s of [-1, 1]) g.add(box(0.5, 0.9, 0.5, mat.paint(INK), x + s * 3.7, 6.5, 0.8), box(0.36, 0.62, 0.52, mat.glow("#ffe2a6", 1.7), x + s * 3.7, 6.5, 0.82), lamp("#ffc776", 34, 9, [x + s * 3.5, 6.2, 2.2])); g.add(lamp("#ffd382", 16, 6, [x, 0.6, 1.6]));
    return { group: g, span: 11, key: 1.1, dome: 1.05, wide: { eye: [-3.6, 3, 14.5], to: [0.2, 4.3, 0], fov: 39 }, tall: { eye: [-3.4, 3, 18], to: [-3.2, 6, 0], fov: 46 } };
  },
  /** A stockroom packed to the ceiling. The page lights it with a torch. */
  store(r) {
    const g = new THREE.Group(); g.add(box(40, 0.4, 14, mat.wood("#5a3318"), 0, -0.2, 3), box(40, 20, 0.3, mat.plaster("#1c5f57"), 0, 8, -1.6)); const all: PropName[] = ["lamp", "basket", "pot", "jars", "kanaka", "coffeeBag", "bottle", "grinder", "tote", "tshirt", "hoodie", "flask", "dumbbells", "yogaMat", "chess", "dominoes", "backgammon", "blocks", "top", "ludo", "box", "keys", "coins", "phone", "teaGlasses", "cushion", "nightLight", "sewing", "laptop", "pottery", "roller", "puzzle", "cards", "press", "hibiscus", "massageBall"]; let n = 0;
    for (let row = 0; row < 5; row++) { const y = 0.5 + row * 2.75; g.add(box(34, 0.16, 2, mat.wood("#8a5a33"), 0, y, -0.4)); for (let i = -7; i <= 7; i++) { g.add(prop(all[n++ % all.length]!, PICK[Math.floor(r() * 6)]!, r, [i * 2.25 + (r() - 0.5) * 0.3, y + 0.08, 0 - r() * 0.3], 0.74, (r() - 0.5) * 0.7)); } } for (let i = -4; i <= 4; i++) g.add(box(0.2, 14, 2.1, mat.wood("#6d4526"), i * 4.5 + 1.12, 7, -0.4));
    g.add(lamp("#ffe2b0", 80, 24, [-4, 8, 9]), lamp("#ffe2b0", 80, 24, [7, 5, 9]));
    return { group: g, span: 17, key: 2.2, dome: 1.2, wide: { eye: [0, 6.2, 19], to: [0, 6.4, 0], fov: 36 }, tall: { eye: [0, 6.4, 19], to: [0, 6.6, 0], fov: 42 } };
  },
  /** The late kiosk: papers in stacks, papers on a string. */
  kiosk(r) {
    const g = new THREE.Group(); g.add(box(50, 0.4, 24, mat.asphalt(), 0, -0.2, 6)); for (let i = -4; i <= 4; i++) { const h = 13 + r() * 5; g.add(box(6, h, 4, mat.plaster(["#14525a", "#1a6064", "#104349"][(i + 6) % 3]!), i * 6.1, h / 2, -9)); for (let f = 0; f < 4; f++) for (const s of [-1, 1]) pane(g, i * 6.1 + s * 1.4, 2.6 + f * 3, -6.95, r() > 0.5 ? Math.floor(r() * 5) : null); }
    const page = (p: V, q: V, s = 1, c = TOMATO) => { const o = new THREE.Group(); o.add(box(1.5 * s, 2 * s, 0.03, mat.paper(CREAM), 0, 0, 0), box(1.25 * s, 0.24 * s, 0.035, mat.paper(INK), 0, 0.78 * s, 0.005), box(1.25 * s, 0.7 * s, 0.035, mat.paper(c), 0, 0.22 * s, 0.005)); for (let i = 0; i < 6; i++) for (const e of [-1, 1]) o.add(box(0.56 * s, 0.035 * s, 0.035, mat.paper(INK), e * 0.34 * s, (-0.28 - i * 0.11) * s, 0.005)); o.position.set(...p); o.rotation.set(...q); return o; };
    const x = -3; g.add(box(8.6, 0.3, 3.6, mat.wood("#5a3318"), x, 0.15, 0), box(8.6, 2.1, 0.3, mat.paint(TEAL), x, 1.2, 1.5), box(9, 0.18, 1.7, mat.wood("#b27a45"), x, 2.3, 1.5), box(8.4, 5.4, 0.2, mat.glow("#e79a45", 0.5), x, 4.6, -1.5)); for (const s of [-1, 1]) g.add(box(0.3, 7.4, 3.4, mat.paint(TEAL), x + s * 4.3, 3.8, 0)); for (let k = 0; k < 3; k++) { g.add(box(8.2, 0.1, 0.8, mat.wood("#5a3318"), x, 3 + k * 1.4, -1.1)); for (let i = 0; i < 14; i++) g.add(box(0.12 + r() * 0.24, 0.85 + r() * 0.25, 0.6, mat.paper(PICK[Math.floor(r() * 6)]!), x - 3.8 + i * 0.58, 3.5 + k * 1.4, -1.1)); }
    for (let i = 0; i < 15; i++) { const w = box(0.64, 0.08, 3.4, mat.cloth(i % 2 ? CREAM : TOMATO), x - 4.5 + i * 0.64, 7.5, 1.6); w.rotation.x = 0.26; g.add(w, box(0.64, 0.5, 0.05, mat.cloth(i % 2 ? CREAM : TOMATO), x - 4.5 + i * 0.64, 6.85, 3.24)); }
    g.add(line([[x - 4.2, 6.3, 2], [x, 5.95, 2.1], [x + 4.2, 6.3, 2]], 0.03, mat.paint(INK))); for (let i = 0; i < 4; i++) g.add(page([x - 3 + i * 2, 4.95, 2.05], [0.03, 0, (i % 2 ? 1 : -1) * 0.04], 0.95, PICK[(i * 2) % 6]!)); for (const [sx, n, c] of [[-3.3, 9, TOMATO], [-1.4, 14, TEAL], [0.6, 6, GOLD], [2.5, 11, "#2f5fb8"]] as const) { for (let i = 0; i < n; i++) g.add(box(1.5, 0.075, 1.15, mat.paper(i % 2 ? CREAM : "#e4d9bd"), x + sx + (i % 3) * 0.03, 2.44 + i * 0.08, 1.5)); const top = page([x + sx, 2.44 + n * 0.08, 1.5], [-Math.PI / 2, 0, 0.06], 0.6, c); g.add(top); }
    for (const [bx, bz, n] of [[2.8, 3.6, 16], [4.6, 3, 9], [-8.4, 3.4, 12]] as const) { for (let i = 0; i < n; i++) g.add(box(1.9, 0.1, 1.4, mat.paper(i % 2 ? CREAM : "#e4d9bd"), bx + (i % 3) * 0.04, 0.05 + i * 0.105, bz)); g.add(box(0.1, n * 0.106 + 0.04, 1.46, mat.cloth(TOMATO), bx, (n * 0.105) / 2, bz), page([bx, n * 0.106 + 0.02, bz], [-Math.PI / 2, 0, 0.05], 0.72, TEAL)); }
    g.add(bulb([x - 1.6, 6.2, 0.6], 1.6), bulb([x + 1.8, 6.2, 0.6], 1.6), lamp("#ffc776", 34, 13, [x, 4.6, 5.4]), lamp("#ffc776", 24, 9, [3.4, 3.6, 5]));
    return { group: g, span: 13, key: 1.2, dome: 1.1, fog: [20, 50], wide: { eye: [-3.6, 3, 16], to: [0, 4.2, 0], fov: 38 }, tall: { eye: [-3, 3.2, 20], to: [-2.6, 6, 0], fov: 45 } };
  },
  /** A card table seen from above, mid-game. */
  table(r) {
    const g = new THREE.Group(); g.add(box(50, 0.4, 40, mat.wood("#3a1f10"), 0, -3.4, 0), cyl(8.6, 8.6, 0.5, mat.wood("#7a4a26"), [0, -0.3, 0]), cyl(8, 8, 0.52, mat.cloth("#1f6a47"), [0, -0.28, 0]));
    const card = (x: number, z: number, q: number, c: string, y = 0) => { const o = new THREE.Group(); o.add(box(1.5, 0.035, 2.15, mat.paper(CREAM), 0, 0, 0), box(1.24, 0.04, 1.88, mat.paper(c), 0, 0.002, 0), box(0.5, 0.045, 0.5, mat.paper(GOLD), 0, 0.004, 0)); o.children[2]!.rotation.y = Math.PI / 4; o.position.set(x, 0.02 + y, z); o.rotation.y = q; return o; };
    for (let i = 0; i < 9; i++) { const a = -0.8 + i * 0.2; g.add(card(-3.6 + Math.sin(a) * 4, 3.2 - Math.cos(a) * 3.4, -a, PICK[i % 6]!, i * 0.035)); } for (let i = 0; i < 16; i++) g.add(card(1.8 + (i % 3) * 0.02, -3.4, 0.35 + (i % 4) * 0.02, TEAL, i * 0.045)); g.add(card(4.2, -1.2, -0.5, TOMATO), card(5, 1.2, 0.7, "#2f5fb8"), card(-6.2, -2.4, 0.9, GOLD));
    const tile = (x: number, z: number, q: number) => { const o = new THREE.Group(); o.add(box(0.72, 0.2, 1.42, mat.glaze(CREAM), 0, 0.1, 0), box(0.6, 0.02, 0.04, mat.paint(INK), 0, 0.21, 0)); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) o.add(cyl(0.065, 0.065, 0.02, mat.paint(INK), [k % 2 ? 0.17 : -0.17, 0.21, s * 0.36 + (k > 1 ? 0.15 : -0.15)])); o.position.set(x, 0, z); o.rotation.y = q; return o; };
    for (let i = 0; i < 6; i++) g.add(tile(0.4 + i * 1.02, 3.7 + Math.sin(i * 0.9) * 0.5, Math.PI / 2 + Math.cos(i * 0.9) * 0.3)); g.add(prop("teaGlasses", "", r, [-1.6, 0, -4.8], 0.8, 0.3), prop("coins", "", r, [-6, 0, 1.2], 0.66, 0.5), prop("kanaka", "", r, [5.6, 0, -4], 0.95, 0.5), prop("espresso", "", r, [3.9, 0, 5.2], 0.6, -0.3), prop("top", TOMATO, r, [-6.4, 0, 3.8], 0.6, 0));
    g.add(lamp("#ffd9a0", 150, 17, [-1.5, 7.6, 0.5]));
    return { group: g, span: 11, key: 1, dome: 0.65, keyAt: [-5, 13, 4], aperture: 0.1, wide: { eye: [0.4, 12.4, 9.6], to: [1.5, 0, 0], fov: 42 }, tall: { eye: [-1.6, 15.5, 11.5], to: [-1.6, 0, -2.6], fov: 48 } };
  },
  /** The counter at closing: the bag is packed and the till roll is still curling. */
  counter(r) {
    const g = new THREE.Group(); g.add(box(26, 0.5, 8, mat.wood("#8a5a33"), 0, -0.25, 1), box(26, 14, 0.3, mat.plaster("#5b2b22"), 0, 5, -4)); for (let k = 0; k < 3; k++) { const y = 2.2 + k * 2.2; g.add(box(26, 0.12, 1, mat.wood("#5a3318"), 0, y, -3.4)); for (let i = 0; i < 24; i++) if (r() > 0.22) { const h = 0.7 + r() * 0.95; g.add(box(0.66, h, 0.6, mat.paper(PICK[Math.floor(r() * 6)]!), -12 + i * 1.05, y + h / 2 + 0.06, -3.4)); } }
    g.add(prop("tote", "", r, [-4.6, 0, 0.6], 1.5, 0.2), prop("box", TOMATO, r, [-1.4, 0, 0], 1.12, -0.15), prop("box", TEAL, r, [-1.3, 1.24, 0], 0.8, 0.2), prop("coffeeBag", "#8c3b26", r, [-7.6, 0, 0.1], 0.95, 0.35), prop("lamp", TOMATO, r, [2.6, 0, -1], 1.4), prop("coins", "", r, [0.7, 0, 2.4], 0.5, 0.2)); const paper = new THREE.PlaneGeometry(1.5, 7, 1, 60); const at = paper.attributes.position!; for (let i = 0; i < at.count; i++) { const v = (at.getY(i) + 3.5) / 7; at.setXYZ(i, at.getX(i), v > 0.75 ? 0.03 + Math.sin((v - 0.75) * 12) * 0.5 : 0.03 + Math.sin(v * 9) * 0.05, 3.6 - v * 4.6); } paper.computeVertexNormals(); const m = mat.paper("#fbf5e2"); m.side = THREE.DoubleSide; const roll = shape(paper, m, [-3, 0.02, 0.4], [0, 0.25, 0]); g.add(roll, lamp("#ffc776", 30, 12, [2.6, 2.4, 2.6]), lamp("#ffc776", 40, 12, [-6, 6.4, 4]));
    return { group: g, span: 11, key: 1.5, dome: 0.9, wide: { eye: [-3, 3.6, 12], to: [0, 2.5, 0], fov: 38 }, tall: { eye: [-3, 3.8, 15], to: [-2.8, 3.4, 0], fov: 45 } };
  },
} satisfies Record<string, (r: () => number) => Place>;
export type PlaceName = keyof typeof places;
export const buildPlace = (n: PlaceName, seed: number): Place => places[n](random(seed));
