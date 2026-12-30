"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { mat } from "@/scene/props";
import { Dust, modelOf, Ready, useModel } from "./kit";

export interface Hand { spin: number; speed: number; held: boolean; x: number; y: number; hop: number }
const damp = THREE.MathUtils.damp;
/** A cone of light that fades towards the floor and at its edges. */
const beam = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { on: { value: 0 }, tone: { value: new THREE.Color("#ffd28a") } }, vertexShader: "varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec2 v; varying vec3 n, e; uniform float on; uniform vec3 tone; void main(){ float edge = pow(abs(dot(n, e)), 2.2); gl_FragColor = vec4(tone, edge * pow(v.y, 1.6) * .34 * on); }" });

function Stage({ slug, hand }: { slug: string; hand: RefObject<Hand> }) {
  const { size, gl, scene } = useThree(); const model = useModel(slug); const tint = modelOf(slug)![2]; const tall = size.width < size.height * 0.9;
  const table = useRef<THREE.Group>(null); const good = useRef<THREE.Group>(null); const twin = useRef<THREE.Group>(null); const key = useRef<THREE.SpotLight>(null); const arch = useRef<THREE.Mesh>(null); const back = useRef<THREE.PointLight>(null);
  const cone = useMemo(() => beam(), []); const tube = useMemo(() => new THREE.MeshBasicMaterial(), []); const hue = useMemo(() => new THREE.Color(modelOf(slug)![1]).lerp(new THREE.Color("#ffb46a"), 0.35), [slug]);
  const mirror = useMemo(() => model.object.clone(), [model]);
  const s = useRef({ t: 0, y: 1.6, v: 0, turn: -0.9, hop: 0, cx: 0, cy: 0 });
  useEffect(() => { scene.background = new THREE.Color("#04110f"); scene.fog = new THREE.Fog("#04110f", 11, 22); gl.toneMappingExposure = 1.15; return () => { cone.dispose(); tube.dispose(); }; }, [scene, gl, cone, tube]);
  useFrame(({ camera }, raw) => {
    const dt = Math.min(raw, 0.05); const q = s.current; const h = hand.current; q.t += dt;
    // The shop lights catch one after another, the way old tubes do.
    const flick = (from: number) => { const a = q.t - from; return a < 0 ? 0 : a < 0.5 ? (Math.sin(a * 61) + Math.sin(a * 37) > 0.2 ? 0.75 : 0.08) : 1; };
    const main = flick(0.1); const neon = flick(0.55); key.current!.intensity = damp(key.current!.intensity, main * 190, 18, dt); cone.uniforms.on!.value = damp(cone.uniforms.on!.value as number, main, 14, dt); tube.color.copy(hue).multiplyScalar(0.12 + neon * 1.9); back.current!.intensity = 4 + neon * 46;
    // It drops onto the plate, settles, and jumps when it goes into the bag.
    if (h.hop) { h.hop = 0; q.v = 5.4; q.hop = 1; h.speed += 11; }
    q.v -= 15 * dt; q.y += q.v * dt; if (q.y < 0) { q.y = 0; q.v = q.v < -1.2 ? -q.v * 0.34 : 0; }
    if (!h.held) h.speed = damp(h.speed, 0.32, 1.7, dt); h.spin += (h.held ? 0 : h.speed) * dt; q.turn = damp(q.turn, h.spin + scrollY * 0.0022, 9, dt);
    table.current!.rotation.y = q.turn; const squash = q.y === 0 ? 1 : 1 + Math.min(0.08, Math.abs(q.v) * 0.012); good.current!.position.y = 0.36 + q.y; good.current!.scale.set(2 - squash, squash, 2 - squash); twin.current!.position.y = 0.34 - q.y;
    const p = Math.min(1, scrollY / Math.max(1, innerHeight)); q.cx = damp(q.cx, h.x, 3, dt); q.cy = damp(q.cy, h.y, 3, dt);
    const far = (tall ? 9.6 : 8.9) * Math.max(1, model.reach / 1.75) - p * 0.9 + Math.max(0, 1.4 - q.t) * 1.6; const a = q.cx * 0.55; const rise = 2.35 + p * 1.5 - q.cy * 0.9;
    camera.position.set(Math.sin(a) * far, rise, Math.cos(a) * far); camera.lookAt(0, model.height * 0.42 + 0.42, 0);
  });
  return <>
    <hemisphereLight args={["#2f7f7c", "#2a1a10", 0.55]} />
    <spotLight ref={key} position={[-2.6, 7.4, 4.2]} angle={0.42} penumbra={0.85} decay={1.6} intensity={0} color="#ffd6a0" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.03} />
    <directionalLight position={[6, 3, -4]} intensity={1.5} color="#6fc6bd" /><directionalLight position={[3, 2, 7]} intensity={0.55} color="#ffdcb0" />
    <pointLight ref={back} position={[0, 2.4, -2.1]} color={hue} distance={9} decay={1.5} intensity={0} />
    {/* The back of the window: painted boards, a lit arch, and the folded shutter at each side. */}
    <mesh position={[0, 3.6, -3.4]} receiveShadow material={mat.plaster("#0f4650")}><boxGeometry args={[22, 9, 0.3]} /></mesh>
    <mesh ref={arch} position={[0, 0.2, -3.1]} material={tube}><torusGeometry args={[2.75, 0.055, 12, 80, Math.PI]} /></mesh>
    {[-1, 1].map((x) => <mesh key={x} position={[x * 2.75, -0.2, -3.1]} material={tube}><cylinderGeometry args={[0.055, 0.055, 0.9, 12]} /></mesh>)}
    {[-1, 1].flatMap((x) => Array.from({ length: 13 }, (_, i) => <mesh key={`${x}${i}`} position={[x * 5.1, 0.2 + i * 0.42, -2.9]} rotation-x={0.22} material={mat.paint(tint)} castShadow receiveShadow><boxGeometry args={[2.9, 0.36, 0.08]} /></mesh>))}
    <mesh position={[0, 3.9, 0]} rotation-x={0} material={cone}><coneGeometry args={[2.5, 7.4, 48, 1, true]} /></mesh>
    {/* Polished counter: the product stands on its own reflection. */}
    <mesh position={[0, -0.001, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[24, 14]} /><meshStandardMaterial color="#3a2010" roughness={0.42} metalness={0.15} transparent opacity={0.86} /></mesh>
    <group ref={table}>
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow material={mat.wood("#6b3d1e")}><cylinderGeometry args={[2.15, 2.25, 0.18, 72]} /></mesh>
      <mesh position={[0, 0.2, 0]} receiveShadow material={mat.brass()}><cylinderGeometry args={[2.02, 2.08, 0.05, 72]} /></mesh>
      <mesh position={[0, 0.29, 0]} receiveShadow><cylinderGeometry args={[1.92, 1.96, 0.14, 72]} /><meshStandardMaterial color="#0d3b3d" roughness={0.18} metalness={0.35} transparent opacity={0.72} /></mesh>
      {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[Math.cos((i / 24) * 6.283) * 2.13, 0.2, Math.sin((i / 24) * 6.283) * 2.13]} material={mat.glow("#ffe2a6", 1.6)}><sphereGeometry args={[0.035, 8, 6]} /></mesh>)}
      <group ref={good}><primitive object={model.object} /></group><group ref={twin} scale={[1, -1, 1]}><primitive object={mirror} /></group>
    </group>
    <Dust />
  </>;
}
export default function ShowcaseScene({ slug, hand, active, onReady }: { slug: string; hand: RefObject<Hand>; active: boolean; onReady: () => void }) {
  return <Canvas shadows="percentage" dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} camera={{ fov: 30, near: 0.1, far: 40, position: [0, 2.4, 9] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true"><Stage slug={slug} hand={hand} /><Ready onReady={onReady} /></Canvas>;
}
