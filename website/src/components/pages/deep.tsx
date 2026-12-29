"use client";
import { useEffect, useRef } from "react";
import { Near } from "../near";

const vertex = "attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }";
/** The camera moves over a finished picture: near parts travel further than far ones, and warm lights breathe. */
const fragment = `precision highp float; varying vec2 v; uniform sampler2D c, d; uniform vec2 fit, m; uniform float z, t;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = vec2(v.x, 1. - v.y) - .5; q *= fit; vec2 p = q;
  for (int i = 0; i < 7; i++) { float n = texture2D(d, p + .5).r; p = (q + m * (n - .3)) / (1. + z * (.62 + .42 * n)); }
  p = clamp(p + .5, .001, .999); vec3 k = texture2D(c, p).rgb;
  float warm = smoothstep(.12, .55, k.r - k.b) * smoothstep(.45, .95, k.r); vec2 cell = floor(p * vec2(9., 6.)); float s = h(cell); warm *= smoothstep(.5, .1, length(fract(p * vec2(9., 6.)) - .5)); // soft pools of light, no edges
  k *= 1. + warm * (.12 * sin(t * (.7 + s * 1.7) + s * 40.) - .22 * step(.985, h(cell + floor(t * 5.))) * step(.8, s));
  gl_FragColor = vec4(k, 1.);
}`;
/** Near things spread a little and every edge becomes a slope, so a moving camera stretches the picture there instead of tearing it. */
const soften = (i: HTMLImageElement) => {
  const c = document.createElement("canvas"); const s = 128 / Math.max(i.naturalWidth, i.naturalHeight); c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s); const x = c.getContext("2d")!;
  x.drawImage(i, 0, 0, c.width, c.height); x.globalCompositeOperation = "lighten"; for (let k = 0; k < 8; k++) x.drawImage(i, Math.cos(k * 0.785) * 2.5, Math.sin(k * 0.785) * 2.5, c.width, c.height);
  const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const y = o.getContext("2d")!; y.drawImage(c, 0, 0); let n = 1;
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { y.globalAlpha = 1 / ++n; y.drawImage(c, a, b); } return o;
};
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function Canvas({ active, onReady }: { active: boolean; onReady: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null); const live = useRef(active); const ready = useRef(onReady); const wake = useRef(() => {});
  useEffect(() => { live.current = active; ready.current = onReady; if (active) wake.current(); });
  useEffect(() => {
    const el = ref.current!; const home = el.closest<HTMLElement>("[data-deep-home]")!; const gl = el.getContext("webgl", { alpha: false, antialias: false }); if (!gl) return;
    let frame = 0; let gone = false; let shown = ""; let size = [1, 1]; let ratio = 1; let born = 0; const aim = { x: 0, y: 0 }; const now = { x: 0, y: 0, z: 0 };
    const make = (type: number, source: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); return s; };
    const p = gl.createProgram()!; gl.attachShader(p, make(gl.VERTEX_SHADER, vertex)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return; gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["c", "d", "fit", "m", "z", "t"].map((n) => [n, gl.getUniformLocation(p, n)]));
    const texture = (unit: number, i: TexImageSource) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, x); };
    /** The poster in use, wide or tall, and its map. */
    const pick = async () => {
      const holder = [...home.querySelectorAll<HTMLElement>("[data-deep]")].find((x) => x.offsetWidth); const img = holder?.querySelector("img"); if (!holder || !img || shown === holder.dataset.deep) return; const name = holder.dataset.deep!; shown = name;
      try { await img.decode().catch(() => undefined); const [c, d] = await Promise.all([load(img.currentSrc || img.src), load(`/depth/${name}.webp`)]); if (gone || shown !== name) return; texture(0, c); texture(1, soften(d)); size = [c.naturalWidth, c.naturalHeight]; gl.uniform1i(u.c!, 0); gl.uniform1i(u.d!, 1); born ||= performance.now(); measure(); draw(performance.now()); ready.current(); go(); } catch { shown = ""; }
    };
    const measure = () => { const s = Math.min(devicePixelRatio, 1.5); el.width = Math.max(1, Math.round(el.clientWidth * s)); el.height = Math.max(1, Math.round(el.clientHeight * s)); gl.viewport(0, 0, el.width, el.height); const box = el.width / el.height; ratio = size[0]! / size[1]!; gl.uniform2f(u.fit!, box > ratio ? 1 : box / ratio, box > ratio ? ratio / box : 1); };
    const draw = (at: number) => {
      const age = Math.min(1, (at - born) / 1600); const ease = age * age * (3 - 2 * age); const b = home.getBoundingClientRect(); const along = Math.min(1, Math.max(0, -b.top / Math.max(1, b.height * 0.8))); const drift = at / 1000;
      now.x += (aim.x - now.x) * 0.06; now.y += (aim.y - now.y) * 0.06; now.z += (along - now.z) * 0.14;
      gl.uniform2f(u.m!, (now.x * 0.05 + Math.sin(drift * 0.35) * 0.012) * ease, (now.y * 0.035 + Math.cos(drift * 0.28) * 0.007) * ease); gl.uniform1f(u.z!, (0.085 + now.z * 0.5) * ease); gl.uniform1f(u.t!, drift); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (at: number) => { frame = 0; if (gone || !live.current || !born) return; draw(at); frame = requestAnimationFrame(loop); }; const go = () => { if (!frame && !gone && born) frame = requestAnimationFrame(loop); }; wake.current = go;
    const flip = () => (getComputedStyle(el.parentElement!.closest("[data-flip]") ?? el).scale.startsWith("-1") ? -1 : 1); let side = flip();
    const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; const b = home.getBoundingClientRect(); aim.x = ((e.clientX - b.left) / b.width - 0.5) * -2 * side; aim.y = (e.clientY / innerHeight - 0.5) * -2; };
    const watch = new ResizeObserver(() => { side = flip(); measure(); void pick(); if (born) draw(performance.now()); }); watch.observe(el); home.addEventListener("pointermove", move, { passive: true }); void pick();
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); home.removeEventListener("pointermove", move); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 size-full" />;
}
/** Lies over the picture it belongs to. Phones and laptops that cannot carry it, and visitors who want no motion, keep the picture. */
export function Deep() { return <Near className="absolute inset-0">{(active, ready) => <Canvas active={active} onReady={ready} />}</Near>; }
