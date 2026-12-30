"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mat } from "@/scene/props";
import { Ready, useModel } from "./kit";

const damp = THREE.MathUtils.damp; const W = 3.3; const D = 2.3; const H = 1.05;
/** One thing falling into the box. It bounces once and leans on the others. */
function Good({ slug, at, shut }: { slug: string; at: number; shut: number }) {
  const m = useModel(slug); const ref = useRef<THREE.Group>(null); const s = useRef({ t: -at * 0.24, y: 6, v: 0, r: 0 });
  const [x, z, turn] = useMemo(() => [((at % 3) - 1) * 0.95, at >= 6 ? 0 : (Math.floor(at / 3) - 0.5) * 0.95, ((at * 37) % 11) / 11 - 0.5], [at]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04); const q = s.current; q.t += dt; const g = ref.current!; if (q.t < 0) { g.visible = false; return; } g.visible = true;
    q.v -= 17 * dt; q.y += q.v * dt; const floor = (at >= 6 ? 0.8 : 0.24) * (1 - shut); if (q.y < floor) { q.y = floor; q.v = q.v < -1.5 ? -q.v * 0.3 : 0; } q.r = damp(q.r, q.y > floor + 0.02 ? q.y * 0.5 : 0, 9, dt);
    const k = 0.56 - shut * 0.24; g.scale.setScalar(k); g.position.set(x, 0.1 + q.y, z); g.rotation.set(q.r * 0.4, turn * 1.6 + q.r, turn * 0.22);
  });
  return <group ref={ref} visible={false}><primitive object={m.object} /></group>;
}
/** An open carton on the counter. `closed` goes from 0 to 1: the flaps come down, then the tape goes on. */
function Carton({ goods, closed }: { goods: string[]; closed: number }) {
  const { size } = useThree(); const spin = useRef<THREE.Group>(null); const flaps = useRef<(THREE.Group | null)[]>([]); const tape = useRef<THREE.Mesh>(null); const shake = useRef({ c: 0, n: goods.length, hit: 0, mx: 0 }); const card = mat.paper("#c99a62"); const inside = mat.paper("#a87b48");
  useEffect(() => { shake.current.hit = 1; shake.current.n = goods.length; }, [goods.length]);
  useEffect(() => { const f = (e: PointerEvent) => { shake.current.mx = e.clientX / innerWidth - 0.5; }; addEventListener("pointermove", f, { passive: true }); return () => removeEventListener("pointermove", f); }, []);
  useFrame(({ clock, camera }, raw) => {
    const dt = Math.min(raw, 0.05); const s = shake.current; s.c = damp(s.c, closed, 4, dt); s.hit = damp(s.hit, 0, 3, dt); const t = clock.elapsedTime; spin.current!.rotation.y = damp(spin.current!.rotation.y, -0.42 + Math.sin(t * 0.35) * 0.12 + s.mx * 0.7, 3, dt); spin.current!.rotation.z = Math.sin(t * 34) * s.hit * 0.012;
    flaps.current.forEach((f, i) => { if (!f) return; const k = Math.min(1, Math.max(0, s.c * 1.5 - (i < 2 ? 0 : 0.35))); const a = (1 - k) * (i === 0 ? 2.75 : 2.3) + Math.sin(t * 1.2 + i) * 0.03 * (1 - k); if (i === 0) f.rotation.x = -a; else if (i === 1) f.rotation.x = a; else if (i === 2) f.rotation.z = a; else f.rotation.z = -a; });
    tape.current!.scale.z = Math.max(0.001, Math.min(1, s.c * 5 - 4)); const wide = size.width / size.height; camera.position.set(0, 5.1, 7 / Math.min(1.15, wide)); camera.lookAt(0, 0.82, 0);
  });
  const wall = (p: [number, number, number], a: [number, number, number]) => <mesh position={p} material={card} castShadow receiveShadow><boxGeometry args={a} /></mesh>;
  return <group ref={spin}>
    <mesh position={[0, 0.05, 0]} material={inside} receiveShadow><boxGeometry args={[W, 0.1, D]} /></mesh>
    {wall([0, H / 2, D / 2], [W, H, 0.07])}{wall([0, H / 2, -D / 2], [W, H, 0.07])}{wall([W / 2, H / 2, 0], [0.07, H, D])}{wall([-W / 2, H / 2, 0], [0.07, H, D])}
    <mesh position={[0.75, 0.5, D / 2 + 0.041]} material={mat.paper("#ffdf8e")}><boxGeometry args={[1.1, 0.62, 0.01]} /></mesh><mesh position={[0.75, 0.5, D / 2 + 0.049]} material={mat.paper("#c42d14")}><boxGeometry args={[0.8, 0.09, 0.01]} /></mesh>
    {/* Two short flaps first, then the two that meet in the middle. */}
    {([[W / 2, 0], [-W / 2, 0]] as const).map(([x], i) => <group key={x} ref={(g) => { flaps.current[i + 2] = g; }} position={[x, H, 0]}><mesh position={[(x > 0 ? -1 : 1) * 0.5, 0, 0]} material={inside} castShadow receiveShadow><boxGeometry args={[1, 0.045, D - 0.1]} /></mesh></group>)}
    {[-1, 1].map((z, i) => <group key={z} ref={(g) => { flaps.current[i] = g; }} position={[0, H + 0.03, (z * D) / 2]}><mesh position={[0, 0, (-z * D) / 4]} material={card} castShadow receiveShadow><boxGeometry args={[W, 0.045, D / 2 - 0.01]} /></mesh></group>)}
    <mesh ref={tape} position={[0, H + 0.062, 0]} material={mat.paper("#e9d2a8")} rotation-y={Math.PI / 2}><boxGeometry args={[0.36, 0.012, W + 0.04]} /></mesh>
    {goods.slice(0, 9).map((g, i) => <Good key={`${g}${i}`} slug={g} at={i} shut={closed} />)}
  </group>;
}
export default function CrateScene({ goods, closed, active, onReady }: { goods: string[]; closed: number; active: boolean; onReady: () => void }) {
  return <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 34, position: [0, 4.3, 7.4] }} gl={{ antialias: true, alpha: true }} aria-hidden="true">
    <hemisphereLight args={["#ffe9c4", "#5a3318", 1]} /><directionalLight position={[-4, 8, 5]} intensity={2.9} color="#ffd6a0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0008} shadow-normalBias={0.03} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} /><directionalLight position={[5, 3, -4]} intensity={1.1} color="#6fc6bd" />
    <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 30]} /><shadowMaterial opacity={0.32} /></mesh><Carton goods={goods} closed={closed} /><Ready onReady={onReady} /></Canvas>;
}
