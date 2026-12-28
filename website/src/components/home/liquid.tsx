"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useRef, useState } from "react";
import * as THREE from "three";

const fragment = `varying vec2 v; uniform float t, slosh, aspect; uniform vec4 stops; uniform vec3 a, b, c, d;
float wave(float x, float k){ return sin(x * 7. + t * 1.7 + k * 2.1) * .006 + sin(x * 13. - t * 2.3 + k) * .004 + (x - .5) * slosh * .16 + sin(x * 9. + t * 7.) * abs(slosh) * .02; }
float glass(vec2 p, float inset){ float w = mix(.27, .4, smoothstep(0., 1., p.y)) - inset; float side = smoothstep(.004, -.004, abs(p.x - .5) - w); return side * smoothstep(inset + .035, inset + .043, p.y) * smoothstep(.985, .977, p.y); }
void main(){
  vec2 p = v; float outer = glass(p, 0.); float inner = glass(p, .022); float w = mix(.27, .4, smoothstep(0., 1., p.y)) - .022; float s = (p.x - .5) / w;
  float y = (p.y - .06) / .84; vec4 e = stops + vec4(wave(p.x, 0.), wave(p.x, 1.), wave(p.x, 2.), wave(p.x, 3.));
  float aa = .004; vec3 col = a; col = mix(col, b, smoothstep(e.x - aa, e.x + aa, y)); col = mix(col, c, smoothstep(e.y - aa, e.y + aa, y)); col = mix(col, d, smoothstep(e.z - aa, e.z + aa, y));
  float lines = 0.; lines += smoothstep(.012, .0, abs(y - e.x)); lines += smoothstep(.012, .0, abs(y - e.y)); lines += smoothstep(.012, .0, abs(y - e.z)); col += lines * .16;
  float shade = sqrt(max(0., 1. - s * s)); col *= .62 + .46 * shade; col += pow(max(0., 1. - abs(s + .62) * 5.), 2.) * .34; col += pow(max(0., 1. - abs(s - .74) * 9.), 2.) * .2;
  float bub = 0.; for (int i = 0; i < 14; i++) { float f = float(i); vec2 q = vec2(.5 + (fract(sin(f * 12.9) * 437.) - .5) * w * 1.7, .07 + mod(fract(sin(f * 7.7) * 911.) + t * (.03 + .02 * fract(f * .37)), 1.) * e.w * .84); vec2 dd = (p - q) * vec2(aspect, 1.); bub += smoothstep(.0085, .006, length(dd)) * .22; } col += bub;
  float full = inner * smoothstep(e.w + aa, e.w - aa, y);
  float top = inner * smoothstep(.02, .0, abs(y - e.w)) * .5; vec3 rim = vec3(.75, .95, .92); float wall = outer - inner; float al = max(full, wall * .5); vec3 o = mix(rim * (.5 + .5 * shade), col, full); o += top; o += inner * (1. - full) * pow(max(0., 1. - abs(s + .7) * 6.), 2.) * .5; al = max(al, inner * .07);
  gl_FragColor = vec4(o * al, al);
  #include <colorspace_fragment>
}`;
const levels = (shares: number[]) => { let sum = 0; return shares.map((n) => (sum += n)) as [number, number, number, number]; };
/** Pours in as the visitor arrives; already full when it takes over from the picture in front of their eyes. */
function Glass({ shares, full, onReady }: { shares: number[]; full: boolean; onReady: () => void }) {
  const { size } = useThree(); const m = useRef<THREE.ShaderMaterial>(null); const s = useRef({ v: 0, x: 0, shown: false });
  const [uniforms] = useState(() => ({ t: { value: 0 }, slosh: { value: 0 }, aspect: { value: 1 }, stops: { value: new THREE.Vector4(...(full ? levels(shares) : [0, 0, 0, 0])) }, a: { value: new THREE.Color("#0f8a7c") }, b: { value: new THREE.Color("#7fa6ee") }, c: { value: new THREE.Color("#ffd36b") }, d: { value: new THREE.Color("#ff5a3a") } }));
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05); const u = m.current!.uniforms as typeof uniforms; const goal = levels(shares); const e = u.stops.value.toArray(); let push = 0;
    const next = e.map((x, i) => { const n = THREE.MathUtils.damp(x, goal[i]!, 5, dt); push += n - x; return n; }); u.stops.value.fromArray(next);
    s.current.v += (-s.current.x * 60 - s.current.v * 3.2) * dt + push * 1.6; s.current.x += s.current.v * dt; u.slosh.value = THREE.MathUtils.clamp(s.current.x, -1, 1); u.t.value += dt; u.aspect.value = size.width / size.height; if (!s.current.shown) { s.current.shown = true; onReady(); }
  });
  return <mesh frustumCulled={false}><planeGeometry args={[2, 2]} /><shaderMaterial ref={m} transparent premultipliedAlpha uniforms={uniforms} vertexShader="varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }" fragmentShader={fragment} /></mesh>;
}
export default function Liquid({ active, shares, onReady }: { active: boolean; shares: number[]; onReady: () => void }) {
  return <Canvas dpr={[1, 1.5]} frameloop={active ? "always" : "demand"} gl={{ alpha: true, antialias: false }} aria-hidden="true"><Glass shares={shares} full={active} onReady={onReady} /></Canvas>;
}
