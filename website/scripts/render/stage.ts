/** Browser side of the image pipeline: a miniature Egyptian street, lit and accumulated over many passes. */
import * as THREE from "three";
import { buildProp, mat } from "../../src/scene/props";
import { box, random, streetSet, type StreetPlan } from "../../src/scene/street";

export interface Shot extends StreetPlan {
  id: string; width: number; height: number; kind: "product" | "street"; camera?: "low" | "wide" | "close" | "top" | "hero"; passes?: number;
}
function productSet(shot: Shot, r: () => number) {
  const g = new THREE.Group();
  g.add(box(14, 9, 0.4, mat.plaster(shot.day ? "#cfe0d6" : ["#12545a", "#0f4650", "#1c5f57", "#5b2b22"][Math.floor(r() * 4)]!), 0, 3.6, -2.6)); // wall
  g.add(box(14, 0.36, 6, mat.wood("#8a5a33"), 0, -0.18, 0)); // counter
  // A lit window behind, off to one side, so every product sits against a warm shape.
  const side = r() > 0.5 ? 1 : -1;
  const frame = mat.paint("#0c6f64");
  g.add(box(3.1, 3.9, 0.12, mat.room(shot.seed % 5), side * 1.15, 2.75, -2.38));
  for (const dx of [-1.6, 0, 1.6]) g.add(box(0.14, 4.1, 0.3, frame, side * 1.15 + dx, 2.75, -2.28));
  for (const dy of [-2, 0.1, 2]) g.add(box(3.34, 0.14, 0.3, frame, side * 1.15, 2.75 + dy, -2.28));
  for (let i = 0; i < 9; i++) g.add(box(3.2, 0.26, 0.16, mat.paint(shot.tint ?? "#0c6f64"), -side * 2.9, 0.9 + i * 0.31, -2.3)); // folded shutter
  shot.props.forEach((name, i) => { const p = buildProp(name, shot.accent ?? "#d8361c", r); if (shot.props.length > 1) p.scale.multiplyScalar(0.86); p.position.x += (i - (shot.props.length - 1) / 2) * 2.35; p.position.z += i % 2 ? 0.35 : 0; g.add(p); });
  return g;
}

export function renderShot(shot: Shot): string {
  const r = random(shot.seed);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setSize(shot.width, shot.height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const night = !shot.day;
  scene.background = new THREE.Color(night ? "#0a2b30" : "#bfe0dc");
  const street = shot.kind === "street";
  if (street) scene.fog = new THREE.Fog(night ? "#0a2b30" : "#bfe0dc", 20, 52);
  scene.add(street ? streetSet(shot).group : productSet(shot, r));

  const cam = new THREE.PerspectiveCamera(street ? 34 : 27, shot.width / shot.height, 0.1, 120);
  const wide = shot.width / shot.height;
  const views = {
    low: { at: [2.2, 1.5, 16.5 / Math.min(1.25, Math.max(0.8, wide / 1.4))], to: [0.3, 3.7, 0] }, wide: { at: [-5.5, 5.4, 22], to: [0, 5.1, 0] }, hero: wide > 1 ? { at: [5.8, 1.75, 15.2], to: [3.9, 3.5, 0] } : { at: [1.4, 2.1, 21], to: [0.35, 5.6, 0] }, close: { at: [-2.2, 1.9, 9.4], to: [0.2, 1.9, 0] }, top: { at: [0.5, 14, 15], to: [0, 1.5, 0.5] },
  }[shot.camera ?? "low"];
  const eye = street ? new THREE.Vector3(...(views.at as [number, number, number])) : new THREE.Vector3((r() - 0.5) * 2.2, 2.35, 9);
  const target = street ? new THREE.Vector3(...(views.to as [number, number, number])) : new THREE.Vector3(0, 1.22, 0);

  const span = street ? 15 : 5;
  const light = (color: string, power: number) => {
    const l = new THREE.DirectionalLight(color, power);
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03;
    Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 70 });
    l.target.position.copy(target); scene.add(l, l.target); return l;
  };
  const key = light(night ? "#ffc987" : "#fff1d6", night ? (street ? 1.5 : 2.5) : 2.7);
  const dome = light(night ? "#6fc6bd" : "#cfeaf0", night ? 1.25 : 1.3);
  scene.add(new THREE.HemisphereLight(night ? "#2f7f7c" : "#e8f6f2", night ? "#2a1a10" : "#a58f6c", night ? 0.42 : 0.7));
  if (street) { const spill = new THREE.PointLight("#ffcf80", (shot.shutter ?? 0.55) * 30, 14, 1.7); spill.position.set(0.4, 3.3, 3.1); scene.add(spill); }
  const keyAt = street ? new THREE.Vector3(-9, 11, 13) : new THREE.Vector3(-5, 6.4, 5.4);

  // Accumulate linear light: jittered key (soft shadow), random dome light (ambient occlusion), lens (depth of field), subpixel (antialiasing).
  const size = [shot.width, shot.height] as const;
  const frame = new THREE.WebGLRenderTarget(...size, { type: THREE.HalfFloatType, samples: 2 });
  const sum = new THREE.WebGLRenderTarget(...size, { type: THREE.FloatType, depthBuffer: false });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = (m: THREE.ShaderMaterial) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; };
  const vertexShader = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const add = quad(new THREE.ShaderMaterial({ uniforms: { t: { value: frame.texture } }, vertexShader, fragmentShader: "varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(6.)), 1.); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
  renderer.autoClear = false;
  renderer.setRenderTarget(sum); renderer.setClearColor(0, 1); renderer.clear();
  const passes = shot.passes ?? 72;
  const forward = target.clone().sub(eye).normalize();
  const right = forward.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(forward);
  const aperture = street ? 0.075 : 0.085;
  for (let i = 0; i < passes; i++) {
    const [u, v] = [(i + 0.5) / passes, (i * 0.61803398875) % 1]; // evenly spread samples
    const a = v * Math.PI * 2;
    const lens = Math.sqrt(u) * aperture;
    cam.position.copy(eye).addScaledVector(right, Math.cos(a) * lens).addScaledVector(up, Math.sin(a) * lens);
    cam.setViewOffset(...size, r() - 0.5, r() - 0.5, ...size); cam.lookAt(target);
    key.position.copy(target).add(keyAt).add(new THREE.Vector3(Math.cos(a), Math.sin(a), Math.sin(a * 2)).multiplyScalar(Math.sqrt(u) * (street ? 1.5 : 1.15)));
    const y = 0.12 + 0.88 * ((i * 0.7548776662) % 1);
    const s = Math.sqrt(1 - y * y);
    dome.position.copy(target).add(new THREE.Vector3(Math.cos(a) * s, y, Math.abs(Math.sin(a)) * s + 0.12).multiplyScalar(street ? 26 : 12));
    renderer.setRenderTarget(frame); renderer.setClearColor(scene.background as THREE.Color, 1); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(sum); renderer.render(add, quadCam);
  }
  const grade = quad(new THREE.ShaderMaterial({
    uniforms: { t: { value: sum.texture }, n: { value: 1 / passes }, px: { value: new THREE.Vector2(1 / shot.width, 1 / shot.height) }, exposure: { value: night ? 1.18 : 0.98 } }, vertexShader, depthTest: false,
    fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float n, exposure; uniform vec2 px;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){
        vec3 c = texture2D(t, v).rgb * n; vec3 glow = vec3(0.); float w = 0.;
        for (int i = 0; i < 40; i++) { float f = float(i); float a = f * 2.39996; float r = sqrt(f + .5) * 9.; vec3 s = texture2D(t, v + vec2(cos(a), sin(a)) * r * px).rgb * n; float k = exp(-f * .05); glow += max(s - .72, 0.) * k; w += k; }
        c += glow / w * .55; c *= exposure; float lum = dot(c, vec3(.3,.6,.1)); c = mix(c * vec3(.86, .97, 1.28), c, smoothstep(.02, .4, lum));
        c *= 1. - .3 * smoothstep(.35, .95, length((v - .5) * vec2(1.05, 1.)));
        c = pow(aces(c), vec3(1. / 2.2));
        c += (hash(gl_FragCoord.xy) - .5) * .028;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(grade, quadCam);
  const url = renderer.domElement.toDataURL("image/png");
  frame.dispose(); sum.dispose(); renderer.dispose(); renderer.forceContextLoss();
  return url;
}
(globalThis as unknown as { renderShot: typeof renderShot }).renderShot = renderShot;
