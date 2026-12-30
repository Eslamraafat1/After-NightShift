"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildProp } from "@/scene/props";
import { bake, random, streetSet } from "@/scene/street";
import { Dust, modelOf, Ready } from "./kit";

export type Stop = "pending" | "confirmed" | "preparing" | "ready" | "road" | "waiting" | "home" | "party" | "off";
type V = [number, number, number]; const damp = THREE.MathUtils.damp; const HOME = 12.4;
/** Where the camera stands at each step, where it looks, and how far the shop's door and the buyer's door are open. */
const plan: Record<Stop, { eye: V; to: V; shop: number; home: number }> = {
  pending: { eye: [3.4, 2.3, 14.5], to: [0.2, 3.5, 0], shop: 0.09, home: 0 }, confirmed: { eye: [2.2, 2.1, 12], to: [0, 3, 0], shop: 0.5, home: 0 }, preparing: { eye: [-1.6, 2.1, 8.6], to: [0.1, 1.9, 0], shop: 0.96, home: 0 }, ready: { eye: [2.1, 1.7, 7.4], to: [0.5, 1.15, 0.8], shop: 0.96, home: 0 },
  road: { eye: [0, 1.9, 9.5], to: [0, 1.7, 2], shop: 0.96, home: 0.1 }, waiting: { eye: [8.4, 2, 9.6], to: [9.6, 1.8, 1], shop: 0.5, home: 0.1 }, home: { eye: [9.4, 2.1, 10.6], to: [11.2, 2.4, 0], shop: 0.5, home: 0.96 }, party: { eye: [9.4, 2.1, 10.6], to: [11.2, 2.4, 0], shop: 0.5, home: 0.96 }, off: { eye: [5.5, 3.4, 18], to: [0.5, 4.2, 0], shop: 0, home: 0 },
};
function Street({ stop, goods }: { stop: Stop; goods: string }) {
  const { gl, scene, size } = useThree(); const back = size.width < size.height * 1.1 ? 1.45 : 1;
  const set = useMemo(() => {
    const s = streetSet({ seed: 4, props: [], tint: "#0c6f64", shutter: 0.9 }, true); bake(s.group, [s.goods, ...s.shutters.map((x) => x.mesh)]);
    const things = goods.split(",").filter(Boolean).slice(0, 3).map((slug, i) => { const m = modelOf(slug)!; const o = bake(buildProp(m[0], m[1], random(5))); o.scale.multiplyScalar(0.52); o.position.set((i - 1) * 1.35, 0.21, 1); s.group.add(o); return o; });
    const parcel = bake(buildProp("box", "#d8361c", random(3))); parcel.scale.multiplyScalar(0.62); s.group.add(parcel); const bike = bake(buildProp("scooter", "#ff6a4d", random(2))); s.group.add(bike); return { ...s, things, parcel, bike };
  }, [goods]);
  const paper = useRef<THREE.InstancedMesh>(null); const lamps = useRef<(THREE.PointLight | null)[]>([]); const q = useRef({ t: 0, shop: 0, home: 0, ride: 0, dark: 0, eye: new THREE.Vector3(6, 5, 24), to: new THREE.Vector3(0, 4, 0), m: new THREE.Matrix4(), e: new THREE.Euler(), k: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(1, 1, 1), mx: 0, side: 0, wide: 0 });
  useEffect(() => {
    scene.background = new THREE.Color("#0a2b30"); scene.fog = new THREE.Fog("#0a2b30", 20, 50); set.shutters.forEach((d) => { d.set(0); d.glow?.color.multiplyScalar(0.05); }); const f = (e: PointerEvent) => { q.current.mx = e.clientX / innerWidth - 0.5; }; addEventListener("pointermove", f, { passive: true });
    const c = new THREE.Color(); for (let i = 0; i < 160; i++) paper.current!.setColorAt(i, c.set(["#ff6a4d", "#ffdf8e", "#4fc3ae", "#a9c7ff", "#f2faf4"][i % 5]!)); return () => { removeEventListener("pointermove", f); set.group.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); };
  }, [scene, set, gl]);
  useFrame(({ camera }, raw) => {
    const s = q.current; const dt = Math.min(raw, 0.05); s.t += dt; const p = plan[stop]; s.shop = damp(s.shop, p.shop, 2.6, dt); s.home = damp(s.home, p.home, 2.6, dt); s.dark = damp(s.dark, stop === "off" ? 1 : 0, 3, dt); set.shutters[2]!.set(s.shop); set.shutters[4]!.set(s.home); set.shutters[4]!.glow?.color.set("#ffd382").multiplyScalar(0.05 + s.home * 0.85);
    const [shop, home, head, moon] = lamps.current; shop!.intensity = s.shop * 90; home!.intensity = s.home * 95; moon!.intensity = 60 - s.dark * 45;
    // Goods come to the counter one by one, then only the parcel is left, then it rides behind the driver.
    const packing = stop === "preparing"; set.things.forEach((o, i) => { const on = packing ? Math.min(1, Math.max(0, s.t * 1.4 - 0.8 - i * 0.5)) : 0; const g = damp(o.scale.y, on * 0.52, 7, dt); o.scale.setScalar(Math.max(0.0001, g)); o.position.y = 0.21 + Math.abs(Math.sin(s.t * 2.4 + i)) * 0.07 * on; o.rotation.y += dt * 0.5; });
    const riding = stop === "road"; const far = 27; if (riding) s.ride += dt * 3.1; const x = riding ? ((s.ride + 3) % far) - 14 : stop === "waiting" || stop === "home" || stop === "party" ? 8.4 : 3.9;
    set.bike.visible = stop !== "off"; set.bike.position.set(x, 0.02 + (riding ? Math.abs(Math.sin(s.t * 13)) * 0.045 : 0), 3); set.bike.rotation.set(0, riding ? 0 : -0.35, riding ? Math.sin(s.t * 3) * 0.015 : 0); head!.position.set(x + 2.2, 1.2, 3.2); head!.intensity = riding ? 26 : 0;
    const at = stop === "ready" ? [0.2, 0.21, 1.15] : stop === "home" || stop === "party" ? [HOME - 0.3, 0.21, 1.2] : null; set.parcel.visible = Boolean(at); if (at) set.parcel.position.set(at[0]!, at[1]!, at[2]!);
    const edge = riding ? Math.min(1, Math.min((s.ride + 3) % far, far - ((s.ride + 3) % far)) / 1.6) : 1; gl.toneMappingExposure = (0.35 + 0.75 * edge) * (1 - s.dark * 0.45); // a short dark between two streets
    s.a.set(p.eye[0] + (riding ? x + 0.6 : 0) + s.mx * 1.2, p.eye[1], p.eye[2] * back); const jump = riding && s.eye.distanceTo(s.a) > 14; s.eye.lerp(s.a, jump ? 1 : 1 - Math.exp(-(riding ? 4 : 1.7) * dt)); s.a.set(p.to[0] + (riding ? x + 0.4 : 0), p.to[1], p.to[2]); s.to.lerp(s.a, jump ? 1 : 1 - Math.exp(-(riding ? 4 : 2) * dt)); camera.position.copy(s.eye); camera.lookAt(s.to);
    // On a wide screen the words stand at one side, so the picture moves over to the other.
    const side = size.width > 1000 ? (document.documentElement.dir === "rtl" ? 0.17 : -0.17) : 0; if (s.side !== side || s.wide !== size.width) { s.side = side; s.wide = size.width; const c = camera as THREE.PerspectiveCamera; if (side) c.setViewOffset(size.width, size.height, size.width * side, 0, size.width, size.height); else c.clearViewOffset(); }
    paper.current!.visible = stop === "party"; if (stop === "party") { for (let i = 0; i < 160; i++) { const h = ((i * 1.37 + 40 - s.t * (0.9 + (i % 7) * 0.12)) % 8 + 8) % 8; s.a.set(HOME - 6 + ((i * 2.61) % 10) + Math.sin(s.t + i) * 0.3, h, 0.8 + ((i * 1.7) % 5)); s.k.setFromEuler(s.e.set(s.t * 2 + i, i, s.t * 1.3 + i * 2)); paper.current!.setMatrixAt(i, s.m.compose(s.a, s.k, s.b)); } paper.current!.instanceMatrix.needsUpdate = true; }
  });
  const lamp = (i: number, p: V, color: string, distance: number) => <pointLight ref={(l) => { lamps.current[i] = l; }} position={p} color={color} distance={distance} decay={1.6} intensity={0} />;
  return <>
    <primitive object={set.group} /><instancedMesh ref={paper} args={[undefined, undefined, 160]} frustumCulled={false} visible={false}><planeGeometry args={[0.13, 0.2]} /><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>
    <hemisphereLight args={["#3a8f8f", "#2a1a10", 0.95]} /><directionalLight position={[-5, 14, 13]} intensity={1.55} color="#ffc987" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={14} shadow-camera-bottom={-10} />
    {lamp(0, [0.4, 3.2, 2.8], "#ffcf80", 13)}{lamp(1, [HOME, 3.2, 2.8], "#ffcf80", 13)}{lamp(2, [0, 1.2, 3], "#fff0c4", 7)}{lamp(3, [6, 8, 8], "#6fc6bd", 30)}<Dust count={50} spread={24} />
  </>;
}
export default function JourneyScene({ stop, goods, active, onReady }: { stop: Stop; goods: string; active: boolean; onReady: () => void }) {
  return <Canvas shadows="percentage" dpr={[1, 1.35]} frameloop={active ? "always" : "demand"} camera={{ fov: 34, near: 0.1, far: 80, position: [6, 5, 24] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true"><Street stop={stop} goods={goods} /><Ready onReady={onReady} /></Canvas>;
}
