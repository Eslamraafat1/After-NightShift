"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { bake, streetSet } from "@/scene/street";

const damp = THREE.MathUtils.damp;
/** The live street: neighbours slam shut one after another, then the visitor's lift opens the last door. */
function Street({ lift, onReady }: { lift: RefObject<number>; onReady: () => void }) {
  const { gl, scene, camera, size } = useThree();
  const tall = size.width < size.height;
  const set = useMemo(() => { const s = streetSet({ seed: 4, scooter: true, props: ["lamp", "dominoes", "kanaka"], shutter: 0.5 }, true); bake(s.goods); bake(s.group, [s.goods, ...s.shutters.map((x) => x.mesh)]); return s; }, []);
  const spill = useRef<THREE.PointLight>(null); const room = useRef<THREE.PointLight>(null);
  const state = useRef({ t: 0, up: [0.92, 0.8, 0.95, 0.7, 0.9], x: 0, y: 0, shown: false, moved: 9 });
  useEffect(() => {
    scene.background = new THREE.Color("#0a2b30"); scene.fog = new THREE.Fog("#0a2b30", 20, 52); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;
    const move = (e: PointerEvent) => { state.current.x = e.clientX / innerWidth - 0.5; state.current.y = e.clientY / innerHeight - 0.5; };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); set.group.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); };
  }, [gl, scene, set]);
  useFrame((_, raw) => {
    const s = state.current; const dt = Math.min(raw, 0.05); s.t += dt; const order = [4, 0, 3, 1]; let busy = false;
    set.shutters.forEach((d, i) => {
      let goal: number;
      if (i === 2) goal = s.t < 2.5 ? 0.95 - Math.min(1, s.t / 2.2) * 0.87 : 0.08 + lift.current * 0.88;
      else goal = s.t > 0.35 + order.indexOf(i) * 0.38 ? 0 : s.up[i]!;
      const next = i === 2 ? damp(s.up[i]!, goal, 7, dt) : goal < s.up[i]! ? Math.max(0, s.up[i]! - dt * (1.2 + (1 - s.up[i]!) * 5)) : s.up[i]!; // falls faster the lower it gets
      if (Math.abs(next - s.up[i]!) > 0.0005 || s.t < 0.1) { s.up[i] = next; d.set(next); busy = true; if (d.glow) d.glow.color.set("#ffd382").multiplyScalar(0.06 + next * 0.8); }
    });
    if (busy) gl.shadowMap.needsUpdate = true;
    const o = s.up[2]!; if (spill.current) spill.current.intensity = o * 85; if (room.current) room.current.intensity = 22 + o * 70;
    set.goods.position.z = damp(set.goods.position.z, -1.5 + Math.min(1, o * 1.5) * 1.5, 5, dt);
    const cam = camera as THREE.PerspectiveCamera; const push = o * (tall ? 1.6 : 1.9);
    cam.position.x = damp(cam.position.x, (tall ? 1.4 : 5.8) + s.x * 1.1, 3, dt); cam.position.y = damp(cam.position.y, (tall ? 2.1 : 1.75) - s.y * 0.5, 3, dt); cam.position.z = damp(cam.position.z, (tall ? 21 : 15.2) - push, 3, dt);
    cam.lookAt(tall ? 0.35 : 3.9, tall ? 5.6 : 3.5, 0);
    if (!s.shown) { s.shown = true; onReady(); }
  });
  return (
    <>
      <primitive object={set.group} />
      <hemisphereLight args={["#3a8f8f", "#2a1a10", 1.1]} />
      <directionalLight position={[-9, 14, 13]} intensity={1.9} color="#ffc987" castShadow shadow-mapSize={[1536, 1536]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-12} />
      <directionalLight position={[8, 16, 9]} intensity={0.5} color="#6fc6bd" />
      <pointLight ref={spill} position={[0.4, 3.3, 3.1]} color="#ffcf80" distance={14} decay={1.7} intensity={2} /><pointLight ref={room} position={[0.6, 2.6, -0.9]} color="#ffc776" distance={11} decay={1.3} />
    </>
  );
}
export default function HeroScene({ active, lift, onReady }: { active: boolean; lift: RefObject<number>; onReady: () => void }) {
  const tall = innerWidth < innerHeight;
  return (
    <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 34, near: 0.1, far: 90, position: tall ? [1.4, 2.1, 21] : [5.8, 1.75, 15.2] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true">
      <Street lift={lift} onReady={onReady} />
    </Canvas>
  );
}
