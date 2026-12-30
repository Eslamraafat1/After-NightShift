"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import models from "@/generated/models.json";
import { buildProp, type PropName } from "@/scene/props";
import { bake, random } from "@/scene/street";

type Model = [prop: PropName, accent: string, tint: string];
export const modelOf = (slug: string) => (models as unknown as Record<string, Model>)[slug];
/** The product itself, standing on its base, merged into a handful of draw calls. */
export function useModel(slug: string) {
  const g = useMemo(() => { const [prop, accent] = modelOf(slug)!; const o = bake(buildProp(prop, accent, random(5))); const b = new THREE.Box3().setFromObject(o); const s = b.getSize(new THREE.Vector3()); return { object: o, height: s.y, reach: Math.hypot(s.x, s.z) / 2 }; }, [slug]);
  useEffect(() => () => g.object.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }), [g]);
  return g;
}
/** Dust in the light: a few dozen specks drifting up. */
export function Dust({ count = 70, spread = 7, height = 5, color = "#ffdf9e" }: { count?: number; spread?: number; height?: number; color?: string }) {
  const ref = useRef<THREE.Points>(null);
  const g = useMemo(() => { const r = random(count); const p = new Float32Array(count * 3); for (let i = 0; i < count; i++) p.set([(r() - 0.5) * spread, r() * height, (r() - 0.5) * spread], i * 3); const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(p, 3)); return b; }, [count, spread, height]);
  useEffect(() => () => g.dispose(), [g]);
  useFrame(({ clock }, dt) => { const a = g.getAttribute("position") as THREE.BufferAttribute; const t = clock.elapsedTime; for (let i = 0; i < count; i++) { const y = a.getY(i) + Math.min(dt, 0.05) * (0.08 + (i % 5) * 0.03); a.setY(i, y > height ? 0 : y); a.setX(i, a.getX(i) + Math.sin(t * 0.5 + i) * 0.0015); } a.needsUpdate = true; });
  return <points ref={ref} geometry={g}><pointsMaterial color={color} size={0.035} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}
/** Tells the page the first picture is there, once the graphics card has really drawn it. */
export function Ready({ onReady }: { onReady: () => void }) { const n = useRef(0); useFrame(() => { if (++n.current === 2) onReady(); }); return null; }
/** Gives the graphics memory back when a scene leaves the page. */
export function Release() { const gl = useThree((s) => s.gl); useEffect(() => () => { gl.renderLists.dispose(); }, [gl]); return null; }
