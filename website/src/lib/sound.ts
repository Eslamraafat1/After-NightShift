"use client";
/** Street sound is synthesised, off by default, and never starts without a tap. */
let ctx: AudioContext | null = null; let bed: { stop(): void } | null = null;
export const soundOn = () => { try { return localStorage.getItem("after9.sound") === "on"; } catch { return false; } };
const audio = () => { ctx ??= new AudioContext(); void ctx.resume(); return ctx; };
function noise(a: AudioContext, seconds: number) { const b = a.createBuffer(1, a.sampleRate * seconds, a.sampleRate); const d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = l * 9; } const s = a.createBufferSource(); s.buffer = b; return s; }
export function click() { if (!soundOn()) return; const a = audio(); const o = a.createOscillator(); const g = a.createGain(); o.type = "square"; o.frequency.setValueAtTime(190, a.currentTime); g.gain.setValueAtTime(0.05, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.22); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.23); }
/** Two notes for a new order. The merchant asked for this by keeping the board open. */
export function chime() { try { const a = audio(); [660, 880].forEach((f, i) => { const o = a.createOscillator(); const g = a.createGain(); const t = a.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.5); }); } catch { /* no audio device */ } }
export function toggleSound(on: boolean) {
  localStorage.setItem("after9.sound", on ? "on" : "off"); bed?.stop(); bed = null; if (!on) return;
  const a = audio(); const s = noise(a, 6); s.loop = true; const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; const g = a.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.16, a.currentTime + 1.5); s.connect(f).connect(g).connect(a.destination); s.start();
  const pass = setInterval(() => { if (document.hidden) return; const o = a.createOscillator(); const e = a.createGain(); const p = a.createStereoPanner(); const t = a.currentTime; o.type = "sawtooth"; o.frequency.setValueAtTime(74, t); o.frequency.linearRampToValueAtTime(96, t + 2); o.frequency.linearRampToValueAtTime(62, t + 5); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.012, t + 2.2); e.gain.linearRampToValueAtTime(0.0001, t + 5); p.pan.setValueAtTime(-1, t); p.pan.linearRampToValueAtTime(1, t + 5); o.connect(e).connect(p).connect(a.destination); o.start(); o.stop(t + 5); }, 17_000);
  bed = { stop() { clearInterval(pass); g.gain.linearRampToValueAtTime(0, a.currentTime + 0.4); s.stop(a.currentTime + 0.5); } };
}
