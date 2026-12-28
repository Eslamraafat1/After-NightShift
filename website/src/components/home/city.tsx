"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { buildProp } from "@/scene/props";
import { bake, random } from "@/scene/street";

const G = 13; const STEP = 3.5; const walls = ["#2b8f8a", "#1f7378", "#3aa392", "#b0553a", "#c2963c", "#3f6cb5", "#e2d6b4"];
/** A closed route on the street grid: straights between corners, so the scooter turns where streets meet. */
const corners: [number, number][] = [[0, 0], [2, 0], [2, 2], [-1, 2], [-1, -2], [4, -2], [4, 4], [-4, 4], [-4, -4], [7, -4], [7, 6]];
function City({ progress, onReady }: { progress: RefObject<number>; onReady: () => void }) {
  const blocks = useRef<THREE.InstancedMesh>(null); const lamps = useRef<THREE.InstancedMesh>(null); const rider = useRef<THREE.Group>(null); const ring = useRef<THREE.Mesh>(null); const disc = useRef<THREE.Mesh>(null); const light = useRef<THREE.PointLight>(null); const p = useRef(0); const side = useRef(0); const shown = useRef(false); useEffect(() => { side.current = innerWidth < 768 ? 0 : document.dir === "rtl" ? 1 : -1; }, []);
  const made = useMemo(() => {
    const r = random(77); const list: { x: number; z: number; w: number; d: number; h: number; c: THREE.Color }[] = [];
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) for (const [dx, dz] of [[-0.56, -0.56], [0.56, -0.56], [-0.56, 0.56], [0.56, 0.56]] as const) { const x = (i - (G - 1) / 2 + 0.5) * STEP + dx; const z = (j - (G - 1) / 2 + 0.5) * STEP + dz; list.push({ x, z, w: 0.92 + r() * 0.16, d: 0.92 + r() * 0.16, h: 0.8 + r() * r() * 2.4, c: new THREE.Color(walls[Math.floor(r() * walls.length)]) }); }
    const curve = new THREE.CurvePath<THREE.Vector3>(); const pts = corners.map(([x, z]) => new THREE.Vector3(x * STEP, 0, z * STEP));
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i]!; const b = pts[i + 1]!; const n = b.clone().sub(a).normalize().multiplyScalar(0.4); const last = i === pts.length - 2; curve.add(new THREE.LineCurve3(i ? a.clone().add(n) : a, last ? b : b.clone().sub(n))); if (!last) { const c = pts[i + 2]!; curve.add(new THREE.QuadraticBezierCurve3(b.clone().sub(n), b, b.clone().add(c.clone().sub(b).normalize().multiplyScalar(0.4)))); } }
    const scooter = bake(new THREE.Group().add(buildProp("scooter", "#ff6a4d", r))); scooter.scale.setScalar(0.6);
    const windows = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [b.c.r, b.c.g, b.c.b])), 3);
    return { list, curve, scooter, windows, m: new THREE.Matrix4(), v: new THREE.Vector3(), look: new THREE.Vector3() };
  }, []);
  useFrame(({ camera }, dt) => {
    p.current = THREE.MathUtils.damp(p.current, progress.current, 4, dt); const t = p.current; const at = made.curve.getPointAt(Math.min(0.999, 0.02 + t * 0.95)); const dir = made.curve.getTangentAt(Math.min(0.999, 0.02 + t * 0.95));
    const radius = t < 0.33 ? 3.4 + t * 6 : t < 0.66 ? 5.4 + (t - 0.33) * 14 : 10 + (t - 0.66) * 20;
    let k = 0;
    made.list.forEach((b, i) => {
      const near = Math.max(0, 1 - Math.hypot(b.x - at.x, b.z - at.z) / 7); const inside = Math.hypot(b.x, b.z) < radius; const h = b.h * (0.2 + (inside ? 0.45 : 0) + near * near * 0.75);
      made.m.makeScale(b.w, h, b.d).setPosition(b.x, h / 2, b.z); blocks.current!.setMatrixAt(i, made.m);
      if (inside && i % 3) { made.m.makeScale(0.24, Math.min(0.4, h * 0.34), 0.02).setPosition(b.x + 0.12, h * 0.62, b.z + b.d / 2 + 0.012); lamps.current!.setMatrixAt(k++, made.m); }
    });
    lamps.current!.count = k; blocks.current!.instanceMatrix.needsUpdate = lamps.current!.instanceMatrix.needsUpdate = true;
    rider.current!.position.copy(at); rider.current!.rotation.y = Math.atan2(-dir.z, dir.x); light.current!.position.set(at.x + dir.x, 1.1, at.z + dir.z);
    ring.current!.scale.setScalar(radius); disc.current!.scale.setScalar(radius);
    const e = 1 - Math.exp(-3.5 * dt); camera.position.lerp(made.v.set(at.x * 0.6 - 3, 11 + t * 11, at.z * 0.6 + 9 + t * 7), e); made.look.lerp(made.v.set(at.x * 0.7 * (1 - t * 0.7) + side.current * (2.6 + t * 3), 0, at.z * 0.7 * (1 - t * 0.7)), e); camera.lookAt(made.look); if (!shown.current) { shown.current = true; onReady(); }
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[90, 90]} /><meshStandardMaterial color="#1a4448" roughness={0.95} /></mesh>
      <instancedMesh ref={blocks} args={[undefined, undefined, made.list.length]} castShadow receiveShadow frustumCulled={false} instanceColor={made.windows}><boxGeometry /><meshStandardMaterial roughness={0.85} /></instancedMesh>
      <instancedMesh ref={lamps} args={[undefined, undefined, made.list.length]} frustumCulled={false}><boxGeometry /><meshBasicMaterial color="#ffd382" /></instancedMesh>
      <mesh ref={disc} rotation-x={-Math.PI / 2} position-y={0.02}><circleGeometry args={[1, 96]} /><meshBasicMaterial color="#ffdf8e" transparent opacity={0.13} depthWrite={false} /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.04}><ringGeometry args={[0.975, 1, 128]} /><meshBasicMaterial color="#ffdf8e" /></mesh>
      <group ref={rider}><primitive object={made.scooter} /></group><pointLight ref={light} color="#ffe2a6" intensity={30} distance={9} decay={1.6} />
      <hemisphereLight args={["#9fdcd6", "#3a2a1c", 1.5]} /><directionalLight position={[-12, 18, 8]} intensity={2.6} color="#ffd9ac" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-24} shadow-camera-right={24} shadow-camera-top={24} shadow-camera-bottom={-24} shadow-bias={-0.0006} />
    </>
  );
}
export default function CityScene({ active, progress, onReady }: { active: boolean; progress: RefObject<number>; onReady: () => void }) {
  return <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 38, position: [-2, 13, 11] }} aria-hidden="true"><color attach="background" args={["#071d1e"]} /><fog attach="fog" args={["#071d1e", 26, 58]} /><City progress={progress} onReady={onReady} /></Canvas>;
}
