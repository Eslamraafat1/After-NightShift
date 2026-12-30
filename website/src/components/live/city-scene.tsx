"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { districts, nearNile, nile, plot } from "@/lib/city";
import { Ready } from "./kit";

export interface Run { id: string; status: string; from: [number, number]; /** Missing where whoever looks may not know it. */ to: [number, number] | null }
export interface Beam { id: string; x: number; z: number; color: string }
export interface View { turn: number; push: number; held: boolean; tilt: number }
export interface CityProps {
  /** Orders by district id. */ heat: Record<string, number>; shops: { lat: number; lng: number }[]; runs: Run[]; beams: Beam[]; view: RefObject<View>; labels: RefObject<Map<string, HTMLElement>>; onPoint: (id: string | null) => void; active: boolean; onReady: () => void; /** The colour of the sky and of what is far. */ sky: string; /** A shop to stand over, closer than usual. */ focus?: [lat: number, lng: number];
}
const damp = THREE.MathUtils.damp;
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const fogged = `float far = smoothstep(17.0, 44.0, vFar); `;

/** Every house is one box; the windows are drawn by the graphics card, and how many are lit is the number of orders. */
const houses = {
  vertexShader: `attribute float aLit; attribute float aSeed; uniform float uRise; varying vec2 vWall; varying float vLit; varying float vSeed; varying float vFar; varying vec3 vN; varying float vUp;
    void main() { vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); float up = clamp(uRise * 1.7 - aSeed * .7, 0., 1.); up = 1. - pow(1. - up, 3.); vec3 p = position; p.y *= max(up, .001);
      vWall = abs(normal.x) > .5 ? vec2(p.z * s.z, p.y * s.y) : vec2(p.x * s.x, p.y * s.y); vUp = p.y * s.y; vLit = aLit; vSeed = aSeed; vN = normalize(mat3(instanceMatrix) * (normal / s)); vec4 v = modelViewMatrix * instanceMatrix * vec4(p, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uSky; varying vec2 vWall; varying float vLit; varying float vSeed; varying float vFar; varying vec3 vN; varying float vUp;
    float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() { float side = max(dot(vN, normalize(vec3(-.5, .75, .45))), 0.); vec3 c = mix(vec3(.006, .028, .034), vec3(.026, .092, .1), side) * (.7 + vSeed * .6);
      if (vN.y < .5) { vec2 g = vWall / vec2(.105, .15); vec2 cell = floor(g); vec2 f = fract(g); float pane = step(.24, f.x) * step(f.x, .76) * step(.26, f.y) * step(f.y, .78); float r = h(cell + vSeed * 91.7); float on = step(r, vLit) * step(.04, vUp); float blink = .82 + .18 * sin(uTime * (.4 + r * 1.3) + r * 40.); vec3 warm = mix(vec3(1., .74, .33), vec3(1., .9, .66), h(cell + 7.3)); if (h(cell + 3.1) > .93) warm = vec3(.45, .85, .95);
        c = mix(c, c * .5, pane * .7); c += warm * pane * on * blink * 1.5; c += vec3(1., .5, .16) * exp(-vUp * 4.) * (.03 + vLit * .62); }
      else c += vec3(.008, .024, .026) + vec3(.2, .1, .03) * vLit * vLit; ${fogged} c = mix(c, uSky, far); gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
    }`,
};
const ground = {
  vertexShader: `varying vec2 vAt; varying float vFar; void main() { vAt = position.xy; vec4 v = modelViewMatrix * vec4(position, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `uniform vec3 uSky; varying vec2 vAt; varying float vFar; float line(float x, float w) { float f = abs(fract(x) - .5); return smoothstep(.5 - w, .5, f); }
    void main() { vec2 p = mat2(.94, .34, -.34, .94) * vAt; float fade = 1. - smoothstep(10., 26., length(vAt)); float road = max(line(p.x * .55, .018), line(p.y * .55, .018)) * .55 + max(line(p.x * 2.2, .03), line(p.y * 2.2, .03)) * .14; vec3 c = vec3(.012, .045, .05) + vec3(.95, .55, .2) * road * .34 * fade; ${fogged} gl_FragColor = vec4(mix(c, uSky, far), 1.);
#include <colorspace_fragment>
    }`,
};
const water = {
  vertexShader: `varying vec2 vUv; varying float vFar; varying vec2 vAt; void main() { vUv = uv; vAt = position.xz; vec4 v = modelViewMatrix * vec4(position, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uSky; varying vec2 vUv; varying float vFar; varying vec2 vAt; void main() { float w = sin(vAt.y * 9. + uTime * 1.1 + sin(vAt.x * 5. + uTime * .6) * 1.6) * sin(vAt.x * 13. - uTime * .7); float bank = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x); vec3 c = mix(vec3(.07, .16, .15), vec3(.03, .17, .21), bank) + vec3(1., .78, .42) * smoothstep(.72, 1., w) * .42 * bank + vec3(.3, .75, .8) * smoothstep(.2, 1., w) * .07; ${fogged} gl_FragColor = vec4(mix(c, uSky, far), 1.);
#include <colorspace_fragment>
    }`,
};
const thread = {
  vertexShader: `varying float vU; void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float uAt; uniform vec3 uColor; varying float vU; void main() { float tail = smoothstep(uAt - .38, uAt, vU) * step(vU, uAt); gl_FragColor = vec4(uColor, .16 + tail * .9);
#include <colorspace_fragment>
    }`,
};
const shine = {
  vertexShader: `varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 uColor; uniform float uLife; varying float vY; void main() { float a = pow(1. - vY, 1.6) * uLife; gl_FragColor = vec4(uColor, a * .85);
#include <colorspace_fragment>
    }`,
};
/** A soft round light, drawn once. */
let dot: THREE.Texture | null = null;
const glow = () => { if (dot) return dot; const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(0.25, "#ffffff90"); g.addColorStop(1, "#ffffff00"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (dot = new THREE.CanvasTexture(c)); };
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

function build() {
  const r = dice(909); const list: { x: number; z: number; w: number; d: number; h: number; turn: number; home: number }[] = [];
  // Each district is a knot of tall houses, with low ones filling the space between.
  districts.forEach((d, home) => { for (let i = 0; i < 17; i++) { const a = r() * Math.PI * 2; const far = Math.sqrt(r()) * 0.92; const x = d.x + Math.cos(a) * far; const z = d.z + Math.sin(a) * far; if (nearNile(x, z) < 0.4) continue; list.push({ x, z, w: 0.16 + r() * 0.16, d: 0.16 + r() * 0.16, h: (0.42 + r() * r() * 1.5) * (1.25 - far * 0.5), turn: 0.35, home }); } });
  for (let i = 0; i < 1500; i++) { const a = r() * Math.PI * 2; const far = Math.pow(r(), 0.7) * 16.5; const x = Math.cos(a) * far; const z = Math.sin(a) * far; if (nearNile(x, z) < 0.5) continue; list.push({ x, z, w: 0.14 + r() * 0.24, d: 0.14 + r() * 0.24, h: 0.08 + r() * 0.24 * (1.3 - far / 18), turn: 0.35, home: -1 }); }
  return list;
}
const riverbed = () => { const curve = new THREE.CatmullRomCurve3(nile.map(([x, z]) => new THREE.Vector3(x, 0, z))); const n = 140; const p: number[] = []; const u: number[] = []; const idx: number[] = []; for (let i = 0; i <= n; i++) { const at = curve.getPoint(i / n); const t = curve.getTangent(i / n); const w = 0.36; p.push(at.x - t.z * w, 0.012, at.z + t.x * w, at.x + t.z * w, 0.012, at.z - t.x * w); u.push(0, i / n, 1, i / n); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g; };

function City({ heat, shops, runs, beams, view, labels, onPoint, sky, focus }: Omit<CityProps, "active" | "onReady">) {
  const { size, scene } = useThree(); const mesh = useRef<THREE.InstancedMesh>(null); const halos = useRef<THREE.InstancedMesh>(null);
  const list = useMemo(build, []); const river = useMemo(riverbed, []); const top = Math.max(1, ...Object.values(heat));
  const mats = useMemo(() => { const far = { value: new THREE.Color(sky) }; const time = { value: 0 }; const m = (s: { vertexShader: string; fragmentShader: string }, more = {}, over: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ ...s, uniforms: { uSky: far, uTime: time, ...more }, ...over }); const rise = { value: 0 }; return { time, rise, houses: m(houses, { uRise: rise }), ground: m(ground), water: m(water, {}, { side: THREE.DoubleSide }) }; }, [sky]); const stand = useMemo(() => (focus ? plot(...focus) : null), [focus?.[0], focus?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps -- two numbers, not the array around them
  const lit = useMemo(() => ({ now: new Float32Array(list.length), aim: new Float32Array(list.length) }), [list]); const s = useRef({ turn: 0.5, push: 1, tilt: 0, cx: null as number | null, cz: null as number | null, side: 9, wide: 0, v: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(), glow: districts.map(() => 0) });
  useEffect(() => {
    scene.background = new THREE.Color(sky); const o = new THREE.Object3D(); const seed = new Float32Array(list.length); const r = dice(77);
    list.forEach((b, i) => { o.position.set(b.x, 0, b.z); o.rotation.y = b.turn; o.scale.set(b.w, b.h, b.d); o.updateMatrix(); mesh.current!.setMatrixAt(i, o.matrix); seed[i] = r(); });
    const g = mesh.current!.geometry; g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1)); g.setAttribute("aLit", new THREE.InstancedBufferAttribute(lit.now, 1)); mesh.current!.instanceMatrix.needsUpdate = true; mesh.current!.frustumCulled = false;
    const c = new THREE.Color("#ffb45a"); districts.forEach((_, i) => halos.current!.setColorAt(i, c));
    return () => { river.dispose(); mats.houses.dispose(); mats.ground.dispose(); mats.water.dispose(); };
  }, [list, lit, river, mats, scene, sky]);
  useEffect(() => { list.forEach((b, i) => { const n = b.home < 0 ? 0 : (heat[districts[b.home]!.id] ?? 0); lit.aim[i] = b.home < 0 ? 0.07 : n ? 0.34 + 0.56 * Math.sqrt(n / top) : 0.09; }); }, [heat, top, list, lit]);
  useFrame(({ camera }, raw) => {
    const k = s.current; const dt = Math.min(raw, 0.05); const v = view.current; mats.time.value += dt; mats.rise.value = Math.min(1, mats.rise.value + dt / 2.6);
    let changed = false; for (let i = 0; i < lit.now.length; i++) { const d = lit.aim[i]! - lit.now[i]!; if (Math.abs(d) > 0.002) { lit.now[i]! += d * Math.min(1, dt * 1.6); changed = true; } } if (changed) mesh.current!.geometry.getAttribute("aLit").needsUpdate = true;
    districts.forEach((d, i) => { const n = heat[d.id] ?? 0; k.glow[i] = damp(k.glow[i]!, n ? 1.3 + 2.6 * Math.sqrt(n / top) : 0, 2, dt); const w = k.glow[i]! * (1 + Math.sin(mats.time.value * 1.3 + i) * 0.04) + 0.0001; k.m.makeRotationX(-Math.PI / 2).scale(k.v.set(w, w, 1)).setPosition(d.x, 0.03, d.z); halos.current!.setMatrixAt(i, k.m); }); halos.current!.instanceMatrix.needsUpdate = true;
    if (!v.held) v.turn += dt * 0.035; k.turn = damp(k.turn, v.turn, 5, dt); k.push = damp(k.push, v.push, 3, dt); k.tilt = damp(k.tilt, v.tilt, 3, dt); const narrow = size.width < 700; const near = stand ? (shops.length === 1 ? 0.66 : 0.8) : 1; const [tx, tz] = stand ?? [0, 0]; k.cx = k.cx === null ? tx : damp(k.cx, tx, 1.5, dt); k.cz = k.cz === null ? tz : damp(k.cz, tz, 1.5, dt); const { cx, cz } = k; const far = (narrow ? 21 : 14.5) * near * k.push + (1 - mats.rise.value) ** 2 * 14; camera.position.set(cx + Math.sin(k.turn) * far, far * (0.5 + k.tilt * 0.12), cz + Math.cos(k.turn) * far); camera.lookAt(cx, narrow ? -1.5 : 0.2, cz); camera.updateMatrixWorld();
    // The words stand at the start of a wide screen and the paper tape at its end, so the city sits a little to the middle and low.
    if (k.wide !== size.width) { k.wide = size.width; (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, 0, narrow ? 0 : size.height * -0.05, size.width, size.height); }
    const used: [number, number][] = []; labels.current.forEach((el, id) => { const d = districts.find((x) => x.id === id); if (!d) return; k.v.set(d.x, 1.25, d.z).project(camera); const x = ((k.v.x + 1) / 2) * size.width; const y = ((1 - k.v.y) / 2) * size.height; const strong = el.dataset.on !== undefined; const clash = !strong && used.some(([a, b]) => Math.abs(a - x) < 104 && Math.abs(b - y) < 38); const rtl = document.documentElement.dir === "rtl"; const start = rtl ? size.width - x : x; const end = size.width - start; const out = x < 60 || x > size.width - 60 || y < 40 || y > size.height * 0.76 || (narrow ? y < size.height * 0.5 : (start < 440 && y < size.height * 0.56) || (end < 400 && y < size.height * 0.7)); if (!clash && !out) used.push([x, y]); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; el.style.opacity = clash || out ? "0" : "1"; el.style.visibility = clash || out ? "hidden" : "visible"; });
  });
  const point = (p: THREE.Vector3) => { let best: string | null = null; let far = 1.15; for (const d of districts) { const x = Math.hypot(d.x - p.x, d.z - p.z); if (x < far) { far = x; best = d.id; } } onPoint(best); };
  return <>
    <mesh rotation-x={-Math.PI / 2} material={mats.ground} onPointerMove={(e) => { if (e.pointerType !== "touch") point(e.point); }} onClick={(e) => point(e.point)} onPointerLeave={() => onPoint(null)}><planeGeometry args={[110, 110]} /></mesh>
    <mesh geometry={river} material={mats.water} />
    <instancedMesh ref={mesh} args={[undefined, undefined, list.length]} material={mats.houses} raycast={() => null}><boxGeometry args={[1, 1, 1]} onUpdate={(g) => { if (!g.userData.up) { g.translate(0, 0.5, 0); g.userData.up = true; } }} /></instancedMesh>
    <instancedMesh ref={halos} args={[undefined, undefined, districts.length]} frustumCulled={false} raycast={() => null}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={glow()} opacity={0.62} {...additive} /></instancedMesh>
    <Kiosks shops={shops} big={Boolean(stand) && shops.length === 1} />{runs.map((r) => <Trip key={r.id} run={r} />)}{beams.map((b) => <Flash key={b.id} beam={b} />)}<Stars />
  </>;
}
/** The shops that are open to orders: a small lit stall each. */
function Kiosks({ shops, big }: { shops: CityProps["shops"]; big: boolean }) {
  const at = useMemo(() => shops.map((s) => plot(s.lat, s.lng)), [shops]);
  return <>{at.map(([x, z], i) => <group key={i} scale={big ? 2.6 : 1} position={big ? [x, 0, z] : [x + ((i % 3) - 1) * 0.12, 0, z + ((i % 2) - 0.5) * 0.16]}><mesh position-y={0.11} raycast={() => null}><boxGeometry args={[0.2, 0.22, 0.16]} /><meshBasicMaterial color="#ffd98a" /></mesh><mesh position-y={0.25} raycast={() => null}><boxGeometry args={[0.28, 0.05, 0.24]} /><meshBasicMaterial color="#ff6a4d" /></mesh><sprite position-y={0.2} scale={1.1} raycast={() => null}><spriteMaterial map={glow()} color="#ffcf80" opacity={0.6} {...additive} /></sprite></group>)}</>;
}
const paint: Record<string, string> = { pending: "#ffdf8e", confirmed: "#4fc3ae", preparing: "#4fc3ae", ready: "#4fc3ae", out_for_delivery: "#a9c7ff" };
/** An order under way. On the road it is a light running along its thread; before that, a ring beats at the shop's door. */
function Trip({ run }: { run: Run }) {
  const riding = run.status === "out_for_delivery" && run.to !== null; const color = paint[run.status] ?? "#ffdf8e"; const head = useRef<THREE.Sprite>(null); const ring = useRef<THREE.Mesh>(null); const at = useRef<number | null>(null);
  const way = useMemo(() => { const [ax, az] = plot(...run.from); const [bx, bz] = plot(...(run.to ?? run.from)); const far = Math.hypot(ax - bx, az - bz); const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax, 0.2, az), new THREE.Vector3((ax + bx) / 2, 0.9 + far * 0.42, (az + bz) / 2), new THREE.Vector3(bx, 0.15, bz)); return { curve, tube: new THREE.TubeGeometry(curve, 48, 0.022, 5), mat: new THREE.ShaderMaterial({ ...thread, uniforms: { uAt: { value: 0 }, uColor: { value: new THREE.Color("#a9c7ff") } }, ...additive }) }; }, [run.from, run.to]); useEffect(() => () => { way.tube.dispose(); way.mat.dispose(); }, [way]);
  useFrame(({ clock }, raw) => { const t = clock.elapsedTime; if (riding) { at.current = ((at.current ?? (run.id.charCodeAt(0) % 10) / 10) + Math.min(raw, 0.05) * 0.16) % 1.3; const u = Math.min(1, at.current); way.mat.uniforms.uAt!.value = at.current; if (head.current) { way.curve.getPoint(u, head.current.position); (head.current.material as THREE.SpriteMaterial).opacity = at.current > 1 ? Math.max(0, 1 - (at.current - 1) * 4) : 1; } } else if (ring.current) { const p = (t * 0.55 + (run.id.charCodeAt(1) % 10) / 10) % 1; ring.current.scale.setScalar(0.25 + p * 0.85); (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9; } });
  const [x, z] = plot(...run.from);
  return riding ? <><mesh geometry={way.tube} material={way.mat} raycast={() => null} /><sprite ref={head} scale={0.62} raycast={() => null}><spriteMaterial map={glow()} color="#e6efff" {...additive} /></sprite></> : <mesh ref={ring} position={[x, 0.06, z]} rotation-x={-Math.PI / 2} raycast={() => null}><ringGeometry args={[0.8, 0.92, 40]} /><meshBasicMaterial color={color} {...additive} /></mesh>;
}
/** Something happened here, a moment ago: a column of light over the district. */
function Flash({ beam }: { beam: Beam }) {
  const ref = useRef<THREE.Group>(null); const life = useRef(0); const color = useMemo(() => new THREE.Color(beam.color), [beam.color]); const mat = useMemo(() => new THREE.ShaderMaterial({ ...shine, uniforms: { uColor: { value: color }, uLife: { value: 0 } }, side: THREE.DoubleSide, ...additive }), [color]); useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, dt) => { life.current += Math.min(dt, 0.05); const t = life.current; const v = Math.min(1, t * 4) * Math.max(0, 1 - Math.max(0, t - 1.6) / 2.4); mat.uniforms.uLife!.value = v; const g = ref.current; if (!g) return; g.visible = v > 0.001; g.children[0]!.scale.set(1 - Math.min(0.6, t * 0.12), Math.min(1, t * 2.6), 1 - Math.min(0.6, t * 0.12)); g.children[1]!.scale.setScalar(0.2 + t * 1.5); ((g.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = v * 0.8; });
  return <group ref={ref} position={[beam.x, 0.04, beam.z]}><mesh material={mat} raycast={() => null}><cylinderGeometry args={[0.1, 0.24, 7, 20, 1, true]} onUpdate={(g) => { if (!g.userData.up) { g.translate(0, 3.5, 0); g.userData.up = true; } }} /></mesh><mesh rotation-x={-Math.PI / 2} raycast={() => null}><ringGeometry args={[0.86, 0.95, 48]} /><meshBasicMaterial color={beam.color} {...additive} /></mesh></group>;
}
function Stars() {
  const g = useMemo(() => { const r = dice(5); const p = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { const a = r() * Math.PI * 2; const y = 2 + r() * r() * 34; p.set([Math.cos(a) * 58, y, Math.sin(a) * 58], i * 3); } const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(p, 3)); return b; }, []); useEffect(() => () => g.dispose(), [g]);
  return <points geometry={g} raycast={() => null}><pointsMaterial color="#cfe6e0" size={1.6} sizeAttenuation={false} transparent opacity={0.6} depthWrite={false} /></points>;
}
export default function CityScene({ active, onReady, ...rest }: CityProps) {
  return <Canvas flat dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 38, near: 0.1, far: 120, position: [9, 12, 20] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true"><City {...rest} /><Ready onReady={onReady} /></Canvas>;
}
