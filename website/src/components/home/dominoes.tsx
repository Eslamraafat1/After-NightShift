"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";

const N = 46; const KEY = [0, 11, 22, 34, 45]; const tones = ["#ff6a4d", "#ffdf8e", "#4fc3ae", "#a9c7ff", "#ff6a4d"];
const at = (i: number) => { const x = (i - N / 2) * 0.62; return { x, z: Math.sin(i * 0.23) * 2.3, turn: -Math.atan2(Math.cos(i * 0.23) * 2.3 * 0.23, 0.62) }; };
/** Precomputed: each piece starts when the one before reaches it, speeds up as it falls, and rests on its neighbour. */
const lean = (i: number, t: number) => { const own = t * (N + 7) - i; if (own <= 0) return 0; const max = i === N - 1 ? Math.PI / 2 : 1.13; const f = Math.min(1, own / 3.4); return max * f * f * (1 + 0.06 * Math.sin(f * Math.PI)); };
function Run({ progress, onReady }: { progress: RefObject<number>; onReady: () => void }) {
  const plain = useRef<THREE.InstancedMesh>(null); const pips = useRef<THREE.InstancedMesh>(null); const keys = useRef<(THREE.Group | null)[]>([]); const smooth = useRef(0); const shown = useRef(false);
  const m = useMemo(() => ({ base: new THREE.Matrix4(), tip: new THREE.Matrix4(), out: new THREE.Matrix4(), shift: new THREE.Matrix4(), scale: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  useFrame(({ camera }, dt) => {
    smooth.current = THREE.MathUtils.damp(smooth.current, progress.current, 7, dt); const t = smooth.current; let n = 0; let dot = 0;
    for (let i = 0; i < N; i++) {
      const a = at(i); const key = KEY.indexOf(i); const h = key < 0 ? 1.5 : 2.05;
      m.base.makeRotationY(a.turn).setPosition(a.x, 0, a.z); m.tip.makeTranslation(0.13, 0, 0).multiply(m.shift.makeRotationZ(-lean(i, t))).multiply(m.out.makeTranslation(-0.13, h / 2, 0)); m.base.multiply(m.tip);
      if (key >= 0) { const g = keys.current[key]; if (g) { g.matrixAutoUpdate = false; g.matrix.copy(m.base); } continue; }
      plain.current!.setMatrixAt(n++, m.base);
      for (const [y, z] of [[0.42, -0.2], [0.42, 0.2], [i % 2 ? -0.38 : -0.24, i % 3 ? 0 : -0.2], [-0.52, 0.2]] as const) { m.out.copy(m.base).multiply(m.shift.makeTranslation(-0.135, y, z)); pips.current!.setMatrixAt(dot++, m.out); }
    }
    plain.current!.instanceMatrix.needsUpdate = pips.current!.instanceMatrix.needsUpdate = true;
    const lead = Math.min(N - 1, t * (N + 2)); const a = at(lead); const k = 1 - Math.exp(-5 * dt);
    camera.position.lerp(m.p.set(a.x - 4.6, 2.5 + Math.sin(t * 3) * 0.6, a.z + 6.4), k); m.look.lerp(m.p.set(a.x + 1.3, 0.75, a.z), k); camera.lookAt(m.look); if (!shown.current) { shown.current = true; onReady(); }
  });
  return (
    <>
      <instancedMesh ref={plain} args={[undefined, undefined, N - KEY.length]} castShadow receiveShadow frustumCulled={false}><boxGeometry args={[0.24, 1.5, 0.82]} /><meshStandardMaterial color="#f3ead2" roughness={0.3} /></instancedMesh>
      <instancedMesh ref={pips} args={[undefined, undefined, (N - KEY.length) * 4]} frustumCulled={false}><sphereGeometry args={[0.075, 10, 8]} /><meshStandardMaterial color="#071d1e" /></instancedMesh>
      {KEY.map((_, i) => <group key={i} ref={(g) => { keys.current[i] = g; }}><RoundedBox args={[0.36, 2.05, 1.25]} radius={0.06} castShadow><meshStandardMaterial color={tones[i]} roughness={0.35} /></RoundedBox></group>)}
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[90, 60]} /><meshStandardMaterial color="#9a5630" roughness={0.72} /></mesh>
      <hemisphereLight args={["#cfeae6", "#5a2c14", 1.1]} /><directionalLight position={[-6, 11, 7]} intensity={2.8} color="#ffd9a0" castShadow shadow-mapSize={[2048, 1024]} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0005} />
    </>
  );
}
export default function Dominoes({ active, progress, onReady }: { active: boolean; progress: RefObject<number>; onReady: () => void }) {
  useEffect(() => () => THREE.Cache.clear(), []);
  return <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 40, position: [-19, 2.6, 7] }} aria-hidden="true"><color attach="background" args={["#0a2b30"]} /><fog attach="fog" args={["#0a2b30", 12, 30]} /><Run progress={progress} onReady={onReady} /></Canvas>;
}
