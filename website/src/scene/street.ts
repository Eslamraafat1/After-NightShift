import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildProp, mat, type PropName } from "./props";

export const random = (start: number) => { let seed = Math.imul(start + 1, 2654435761) >>> 0; return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; };
export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };


export interface StreetPlan { props: PropName[]; tint?: string; accent?: string; seed: number; day?: boolean; dead?: boolean; scooter?: boolean; /** 0 = shutter down, 1 = fully up. */ shutter?: number }
export interface Shutter { mesh: THREE.InstancedMesh; set(up: number): void; glow: THREE.MeshBasicMaterial | null }
/** Slats travel up and gather behind the sign board, as a real roller does. */
function roller(x: number, paint: THREE.Material): Shutter {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(4.7, 0.236, 0.1), paint, 14); const m = new THREE.Matrix4();
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, glow: null, set(up) { for (let i = 0; i < 14; i++) mesh.setMatrixAt(i, m.makeTranslation(x, Math.min(0.33 + i * 0.245 + up * 3.42, 3.96 + i * 0.01), 0.02 - (up ? i * 0.0004 : 0))); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); } };
}
/** The same street for rendered stills and for the live hero. Live: neighbours get a dimmable room so their lights can die. */
export function streetSet(shot: StreetPlan, live = false) {
  const r = random(shot.seed); const shutters: Shutter[] = []; const goods = new THREE.Group();
  const inside = random(shot.seed + 99); // separate, so opening a shop never reshuffles the street
  const g = new THREE.Group();
  const walls = shot.day ? ["#d9e6dc", "#e8dcc4", "#c5dcd3"] : ["#14525a", "#1a6064", "#104349"];
  g.add(box(60, 0.4, 30, mat.asphalt(), 0, -0.2, 6));
  g.add(box(60, 0.3, 2.6, mat.plaster(shot.day ? "#b9b3a2" : "#51605a"), 0, 0.06, 1.1)); // pavement
  for (let b = -2; b <= 2; b++) {
    const x = b * 6.2;
    const main = b === 0;
    const h = 15 + r() * 4;
    const wall = mat.plaster(walls[(b + 5) % 3]!);
    g.add(box(6.1, h - 3.75, 5, wall, x, 3.75 + (h - 3.75) / 2, -2.7));
    for (const s of [-1, 1]) g.add(box(0.72, 3.8, 5, wall, x + s * 2.69, 1.9, -2.7));
    // Shopfront: recessed room, painted sign board with no lettering, slatted shutter.
    const ajar = r() > 0.72; const up = main ? shot.shutter ?? 0.55 : ajar && !shot.dead ? 0.12 : 0;
    const paint = mat.paint(main ? shot.tint ?? "#0c6f64" : ["#0c6f64", "#8c3b26", "#2f5fb8", "#967a34"][Math.floor(r() * 4)]!);
    const door = roller(x, paint); door.set(up); shutters.push(door); g.add(door.mesh);
    if (live && !main) { door.glow = mat.glow("#ffd382", 0.8).clone() as THREE.MeshBasicMaterial; g.add(box(4.7, 3.5, 0.1, door.glow, x, 1.95, -0.18)); } else if (up > 0 || live) { // a real room: warm wall, stocked shelves, counter and a bulb
      g.add(box(4.8, 3.8, 0.1, mat.glow("#e79a45", main ? 0.62 : 0.4), x, 1.9, -2.5), box(4.8, 0.08, 2.6, mat.wood("#8a5a33"), x, 0.2, -1.3));
      for (let k = 0; k < 3; k++) {
        const y = 0.95 + k * 0.92; g.add(box(4.5, 0.07, 0.5, mat.wood("#5a3318"), x, y, -2.15));
        for (let i = 0; i < 11; i++) { if (inside() < 0.12) continue; const hh = 0.28 + inside() * 0.42; const tone = ["#d8361c", "#0c6f64", "#ffcf66", "#f3ead2", "#2f5fb8", "#b5472d"][Math.floor(inside() * 6)]!; const px = x - 2.05 + i * 0.41; if (inside() > 0.45) g.add(box(0.26 + inside() * 0.1, hh, 0.26, mat.paper(tone), px, y + 0.035 + hh / 2, -2.1)); else { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, hh, 20), mat.glaze(tone)); j.position.set(px, y + 0.035 + hh / 2, -2.1); j.castShadow = true; g.add(j); } }
      }
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), mat.glow("#fff0c4", 2.4)); bulb.position.set(x + 0.7, 3.05, -1.1); g.add(bulb, box(0.02, 0.7, 0.02, mat.paint("#0a1717"), x + 0.7, 3.5, -1.1));
      const l = new THREE.PointLight("#ffc776", main ? 34 : 12, 9, 1.7); l.position.set(x + 0.6, 2.7, -0.9); g.add(l);
    } else g.add(box(4.7, 3.5, 0.1, mat.paint("#0a1717"), x, 1.95, -0.18));
    for (const s of [-1, 1]) g.add(box(0.26, 3.9, 0.5, paint, x + s * 2.5, 2.05, 0.05));
    g.add(box(5.3, 0.95, 0.36, paint, x, 4.35, 0.12)); g.add(box(4.9, 0.62, 0.06, mat.paint(main ? "#ffdf8e" : "#cfc6a8"), x, 4.35, 0.33));
    if (main && (up > 0.3 || live)) shot.props.forEach((name, i) => { const p = buildProp(name, shot.accent ?? "#d8361c", inside); p.scale.multiplyScalar(0.62); p.position.set(x + (i - (shot.props.length - 1) / 2) * 1.3, 0.22, 0.95 + (i % 2) * 0.35); goods.add(p); });
    for (let f = 0; f < 3; f++) for (const s of [-1, 1]) {
      const [wx, wy] = [x + s * 1.45, 6.9 + f * 3];
      const lit = r() > (shot.dead ? 0.9 : shot.day ? 0.94 : 0.5);
      g.add(box(1.35, 1.7, 0.1, lit ? mat.room((b + f + s + 9) % 5) : mat.glass(), wx, wy, -0.16));
      for (const e of [-0.72, 0, 0.72]) g.add(box(0.09, 1.8, 0.14, mat.paint("#e6dcc0"), wx + e, wy, -0.1));
      for (const e of [-0.88, 0.88]) g.add(box(1.55, 0.1, 0.18, mat.paint("#e6dcc0"), wx, wy + e, -0.08));
      if (r() > 0.45) { // balcony with railings and washing
        g.add(box(1.95, 0.12, 0.9, mat.plaster("#8d9a8f"), wx, wy - 1, 0.3)); g.add(box(1.95, 0.07, 0.07, mat.paint("#123c3a"), wx, wy - 0.3, 0.72));
        for (let k = 0; k < 10; k++) g.add(box(0.035, 0.68, 0.035, mat.paint("#123c3a"), wx - 0.9 + k * 0.2, wy - 0.64, 0.72));
        if (r() > 0.5) for (let k = 0; k < 3; k++) g.add(box(0.36, 0.5 + r() * 0.2, 0.03, mat.cloth(["#ff6a4d", "#ffdf8e", "#a9c7ff", "#f2faf4"][Math.floor(r() * 4)]!), wx - 0.5 + k * 0.5, wy - 0.62, 0.84));
      } else if (r() > 0.6) g.add(box(0.8, 0.46, 0.46, mat.paint("#c9d2cb"), wx, wy - 1.16, 0.16)); // air conditioner
    }
  }
  for (const x of [-7.4, 7.1]) { g.add(box(0.1, 6, 0.1, mat.paint("#1c2b2a"), x, 3, 2.3)); g.add(box(0.9, 0.1, 0.2, mat.paint("#1c2b2a"), x + 0.4, 5.95, 2.3)); g.add(box(0.42, 0.08, 0.22, mat.glow("#ffe2a6", 1.2), x + 0.72, 5.87, 2.3)); }
  if (shot.scooter) { const s = buildProp("scooter", shot.accent ?? "#ff6a4d", r); s.scale.multiplyScalar(0.92); s.position.set(3.9, 0.02, 2.5); s.rotation.y = -0.3; g.add(s); }
  g.add(goods);
  return { group: g, shutters, goods };
}


/** Merge every static mesh that shares a material: hundreds of draw calls become a few dozen. */
export function bake(root: THREE.Object3D, keep: THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(); const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); const gone: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (keep.includes(o)) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) {
      const source = o.geometry as THREE.BufferGeometry; const g = source.index ? source.toNonIndexed() : source.clone();
      for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n);
      g.applyMatrix4(inverse.clone().multiply(o.matrixWorld)); const m = o.material as THREE.Material; by.set(m, [...(by.get(m) ?? []), g]); gone.push(o); source.dispose();
    }
    o.children.forEach(walk);
  };
  walk(root); gone.forEach((o) => o.removeFromParent());
  for (const [m, list] of by) { const merged = new THREE.Mesh(mergeGeometries(list), m); merged.castShadow = merged.receiveShadow = !(m instanceof THREE.MeshBasicMaterial); root.add(merged); list.forEach((g) => g.dispose()); }
  return root;
}
