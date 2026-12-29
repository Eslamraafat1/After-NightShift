/** Browser side of the turning objects: one prop on nothing, seen from all round, laid out as a strip of frames. */
import * as THREE from "three";
import { buildProp, type PropName } from "../../src/scene/props";
import { random } from "../../src/scene/street";

export interface Turn { prop: PropName; accent: string; frames: number; size: number; seed: number }
export function renderTurn({ prop, accent, frames, size, seed }: Turn): string {
  const over = 2; const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(size * over, size * over, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(); const o = buildProp(prop, accent, random(seed)); const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); const turn = new THREE.Group(); o.position.sub(c); turn.add(o); scene.add(turn);
  const r = b.getSize(new THREE.Vector3()); const reach = Math.hypot(Math.hypot(r.x, r.z), r.y) / 2;
  const light = (color: string, power: number, p: [number, number, number]) => { const l = new THREE.DirectionalLight(color, power); l.position.set(...p); l.castShadow = power > 2; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.001; l.shadow.normalBias = 0.03; Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); scene.add(l); };
  light("#ffd6a0", 3.4, [-4, 5, 5]); light("#6fc6bd", 1.6, [5, 2, -3]); light("#ff9d6a", 0.8, [3, -1, 4]); scene.add(new THREE.HemisphereLight("#cfeaf0", "#3a2415", 0.9));
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); const d = (reach / Math.sin((12 * Math.PI) / 180)) * 1.02; cam.position.set(0, d * 0.3, d * 0.954); cam.lookAt(0, 0, 0);
  const across = Math.ceil(Math.sqrt(frames)); const sheet = document.createElement("canvas"); sheet.width = across * size; sheet.height = Math.ceil(frames / across) * size; const x = sheet.getContext("2d")!; x.imageSmoothingQuality = "high";
  for (let i = 0; i < frames; i++) { turn.rotation.y = (i / frames) * Math.PI * 2 - 0.35; renderer.render(scene, cam); x.drawImage(renderer.domElement, (i % across) * size, Math.floor(i / across) * size, size, size); }
  const url = sheet.toDataURL("image/png"); renderer.dispose(); renderer.forceContextLoss(); return url;
}
(globalThis as unknown as { renderTurn: typeof renderTurn }).renderTurn = renderTurn;
