"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildProp } from "@/scene/props";
import { bake, random, streetSet } from "@/scene/street";
import { Dust, modelOf, Ready } from "./kit";

export interface Front { name: string; goods: string[]; tint: string; board: string; ink: string; glow?: string }
const damp = THREE.MathUtils.damp; const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The seller's name, painted on the board above the door in the site's own sign lettering. */
function signOf({ name, board, ink, glow }: Front) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 280; const x = c.getContext("2d")!; x.fillStyle = board; x.fillRect(0, 0, 2048, 280); x.strokeStyle = ink; x.lineWidth = 10; x.strokeRect(16, 16, 2016, 248);
  const face = getComputedStyle(document.documentElement).getPropertyValue("--font-sign") || getComputedStyle(document.body).getPropertyValue("--f-sign") || "serif"; let s = 190; x.textAlign = "center"; x.textBaseline = "middle"; do { x.font = `${s}px ${face}`; s -= 8; } while (x.measureText(name).width > 1880 && s > 40);
  if (glow) { x.shadowColor = glow; x.shadowBlur = 42; } x.fillStyle = ink; x.fillText(name, 1024, 150); if (glow) x.fillText(name, 1024, 150); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function Street({ front }: { front: Front }) {
  const { gl, scene, size } = useThree(); const tall = size.width < size.height;
  const set = useMemo(() => {
    const s = streetSet({ seed: 8, scooter: true, props: [], tint: front.tint, shutter: 0.9 }, true); bake(s.group, [s.goods, ...s.shutters.map((x) => x.mesh)]); const spots: [number, number, number][] = [[-1.55, 0.95, 0.2], [1.5, 1.05, -0.25], [-2.25, 1.75, 0.35], [2.35, 1.7, -0.3]];
    front.goods.slice(0, 4).forEach((slug, i) => { const m = modelOf(slug); if (!m) return; const o = buildProp(m[0], m[1], random(5)); o.scale.multiplyScalar(0.5); o.position.set(spots[i]![0], 0.21, spots[i]![1]); o.rotation.y = spots[i]![2]; s.goods.add(bake(o)); }); return s;
  }, [front]);
  const sign = useMemo(() => signOf(front), [front]); const spill = useRef<THREE.PointLight>(null); const room = useRef<THREE.PointLight>(null); const lamp = useRef<THREE.SpotLight>(null);
  const q = useRef({ t: 0, up: 0, p: 0, x: 0, y: 0, mx: 0, my: 0, track: null as HTMLElement | null });
  useEffect(() => {
    scene.background = new THREE.Color("#0a2b30"); scene.fog = new THREE.Fog("#0a2b30", 20, 50); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; const s = q.current; s.track = gl.domElement.closest<HTMLElement>("[data-along]"); set.shutters.forEach((d, i) => { d.set(i === 2 ? 0.1 : 0); d.glow?.color.multiplyScalar(0.06); });
    const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; s.mx = e.clientX / innerWidth - 0.5; s.my = e.clientY / innerHeight - 0.5; }; addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); sign.dispose(); set.group.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); };
  }, [gl, scene, set, sign]);
  useFrame(({ camera }, raw) => {
    const s = q.current; const dt = Math.min(raw, 0.05); s.t += dt; s.p = damp(s.p, Number(s.track?.style.getPropertyValue("--p") || 0), 8, dt); s.x = damp(s.x, s.mx, 3, dt); s.y = damp(s.y, s.my, 3, dt);
    // The door lifts by itself to greet the visitor, then the rest of the way as they walk up.
    const up = damp(s.up, Math.max(ease(0.5, 1.8, s.t) * 0.42, ease(0, 0.42, s.p) * 0.97), 6, dt); if (Math.abs(up - s.up) > 0.0004) { set.shutters[2]!.set(up); gl.shadowMap.needsUpdate = true; } s.up = up;
    spill.current!.intensity = up * 80 * (1 - ease(0.3, 0.8, s.p) * 0.9); room.current!.intensity = (16 + up * 58) * (1 - ease(0.1, 0.7, s.p) * 0.72); lamp.current!.intensity = (s.t < 0.9 && Math.sin(s.t * 70) > 0.3 ? 0.2 : 1) * 70 * (1 - ease(0.2, 0.7, s.p));
    const walk = ease(0.12, 1, s.p); const [x0, y0, z0] = tall ? [0.4, 2.5, 19] : [1.6, 2.1, 13.6]; const away = 1 - walk;
    camera.position.set(x0 * away + s.x * (1.6 * away + 0.35), y0 * away + 1.95 * walk + Math.sin(walk * 26) * 0.045 * (walk > 0.02 && walk < 0.98 ? 1 : 0) - s.y * 0.6 * away, z0 * away + 1.25 * walk);
    camera.lookAt((tall ? 0 : -1.6) * away * (document.documentElement.dir === "rtl" ? -1 : 1) + s.x * walk, (tall ? 4.4 : 3.5) * away + 1.75 * walk, -2 * walk);
  });
  return <>
    <primitive object={set.group} /><mesh position={[0, 4.35, 0.375]}><planeGeometry args={[4.9, 0.67]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
    <hemisphereLight args={["#3a8f8f", "#2a1a10", 1.05]} /><directionalLight position={[-9, 14, 13]} intensity={1.7} color="#ffc987" castShadow shadow-mapSize={[1536, 1536]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={14} shadow-camera-bottom={-10} /><directionalLight position={[8, 16, 9]} intensity={0.45} color="#6fc6bd" />
    <spotLight ref={lamp} position={[0, 7.4, 4.6]} angle={0.5} penumbra={0.9} decay={1.5} color="#ffe0a8" target={set.goods} />
    <pointLight ref={spill} position={[0.4, 3.3, 3.1]} color="#ffcf80" distance={14} decay={1.7} /><pointLight ref={room} position={[0.4, 2.7, -0.7]} color="#ffc776" distance={11} decay={1.3} /><Dust count={40} spread={8} />
  </>;
}
export default function FrontScene({ front, active, onReady }: { front: Front; active: boolean; onReady: () => void }) {
  return <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 34, near: 0.1, far: 80, position: [1.6, 2.1, 13.6] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true"><Street front={front} /><Ready onReady={onReady} /></Canvas>;
}
