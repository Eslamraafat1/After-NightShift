"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/routing";
import { money, number } from "@/lib/format";
import { toast } from "@/lib/toast";
import { small, strong, Tabs } from "./ui";

export interface Goods { name: string; image: string | null; /** Empty for a whole store. */ price: number | null; before?: number | null; store: string; link: string }
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** Draws the shareable picture on the seller's own device: product, price, sign and a QR code to their link. */
async function paint(c: HTMLCanvasElement, g: Goods, tall: boolean, locale: Locale, words: { before: string; scan: string; night: string; shelf: string }) {
  const w = 1080; const h = tall ? 1920 : 1080; c.width = w; c.height = h; const x = c.getContext("2d")!; const css = getComputedStyle(document.body); const display = getComputedStyle(document.querySelector("h1") ?? document.body).fontFamily; const text = css.fontFamily; await document.fonts.ready; await Promise.all([document.fonts.load(`80px ${display.split(",")[0]}`, g.name), document.fonts.load(`40px ${text.split(",")[0]}`, g.name)]).catch(() => null);
  const slats = (y0: number, y1: number, colour: string) => { x.fillStyle = colour; x.fillRect(0, y0, w, y1 - y0); for (let y = y0; y < y1; y += 28) { x.fillStyle = "#ffffff18"; x.fillRect(0, y, w, 3); x.fillStyle = "#00000038"; x.fillRect(0, y + 23, w, 5); } };
  x.fillStyle = "#ffdf8e"; x.fillRect(0, 0, w, h); const top = tall ? 420 : 210; const foot = tall ? 1330 : 740; slats(0, top, "#0b6258");
  if (g.image) { const i = await load(g.image); const s = Math.max(w / i.width, (foot - top) / i.height); x.save(); x.beginPath(); x.rect(0, top, w, foot - top); x.clip(); x.drawImage(i, (w - i.width * s) / 2, top + (foot - top - i.height * s) / 2, i.width * s, i.height * s); x.restore(); }
  x.fillStyle = "#071d1e"; x.fillRect(0, foot, w, h - foot); x.fillStyle = "#ffdf8e"; x.fillRect(0, foot, w, 14); x.direction = locale === "ar" ? "rtl" : "ltr"; x.textAlign = "start"; const start = locale === "ar" ? w - 64 : 64;
  const fit = (s: string, size: number, max: number, face: string) => { do { x.font = `${size}px ${face}`; size -= 3; } while (x.measureText(s).width > max && size > 20); };
  x.fillStyle = "#ffdf8e"; x.textAlign = "center"; fit(g.store, tall ? 120 : 88, w - 160, display); x.fillText(g.store, w / 2, top / 2 + 36); x.textAlign = "start";
  x.fillStyle = "#f2faf4"; const line = foot + (tall ? 150 : 105); fit(g.name, tall ? 92 : 66, w - 128, display); const small = `${tall ? 40 : 32}px ${text}`; const below = line + (tall ? 235 : 165);
  if (g.price === null) { x.font = small; fit(words.shelf, tall ? 48 : 38, w - 420, text); x.fillText(words.shelf, start, line + 80); }
  else { x.fillText(g.name, start, line); x.fillStyle = "#ff8a6e"; const price = money(g.price, locale); fit(price, tall ? 130 : 92, w - 420, display); x.fillText(price, start, line + (tall ? 165 : 115)); if (g.before && g.before > g.price) { x.fillStyle = "#c5dad4"; x.font = small; x.fillText(`${words.before} ${money(g.before, locale)}، ${words.night}`, start, below); } }
  const { toCanvas } = await import("qrcode"); const q = document.createElement("canvas"); const size = tall ? 260 : 190; await toCanvas(q, g.link, { width: size, margin: 2, color: { dark: "#071d1e", light: "#f2faf4" } }); const qx = locale === "ar" ? 64 : w - 64 - size; x.drawImage(q, qx, h - size - 56); x.fillStyle = "#c5dad4"; x.font = `${tall ? 34 : 26}px ${text}`; x.fillText(words.scan, start, h - 70); x.fillText(brand.name[locale], start, h - 120);
}
export function ShareKit({ goods }: { goods: Goods }) {
  const t = useTranslations("desk.seller"); const locale = useLocale() as Locale; const canvas = useRef<HTMLCanvasElement>(null); const [shape, setShape] = useState<"post" | "story">("story"); const [n, setN] = useState(0);
  const { name, image, price, before, store, link } = goods; const captions = price === null ? [0, 1].map((i) => t(`storeCaption${i}` as "storeCaption0", { link, store })) : [0, 1, 2, 3].map((i) => t(`caption${i}` as "caption0", { name, price: money(price, locale), link, store }) + (before ? `\n${t("priceTonight")}` : "")); const caption = captions[n]!;
  useEffect(() => { const c = canvas.current; if (c) void paint(c, { name, image, price, before, store, link }, shape === "story", locale, { before: t("before"), scan: t("scan"), night: t("tonightOnly"), shelf: t("shelfLine") }).catch(() => toast(t("paintFailed"), "bad")); }, [name, image, price, before, store, link, shape, locale, t]);
  const blob = () => new Promise<Blob>((ok, no) => canvas.current!.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/jpeg", 0.92)); const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); toast(t("copied")); } catch { toast(t("copyFailed"), "bad"); } };
  const send = async () => { try { const f = new File([await blob()], "after9.jpg", { type: "image/jpeg" }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: caption }); else if (navigator.share) await navigator.share({ text: caption }); else await copy(caption); } catch (e) { if ((e as Error).name !== "AbortError") await copy(caption); } };
  const save = async () => { const a = document.createElement("a"); a.href = URL.createObjectURL(await blob()); a.download = `after9-${shape}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return <div className="grid gap-6 md:grid-cols-[16rem_1fr]"><div><Tabs label={t("shape")} value={shape} onPick={setShape} list={[["story", t("story")], ["post", t("post")]]} /><canvas ref={canvas} role="img" aria-label={t("pictureAlt", { name })} className="mt-3 w-full border-4 border-line" /><button type="button" className={`${small} mt-3 w-full`} onClick={() => void save()}>{t("savePicture")}</button></div>
    <div className="grid content-start gap-4"><div><p className="mb-1 font-semibold">{t("yourLink")}</p><div className="flex gap-2"><input readOnly value={link} dir="ltr" aria-label={t("yourLink")} className="field" onFocus={(e) => e.target.select()} /><button type="button" className={small} onClick={() => void copy(link)}>{t("copy")}</button></div></div>
      <fieldset><legend className="mb-1 font-semibold">{t("captions")}</legend><div className="grid gap-2">{captions.map((c, i) => <label key={i} className="flex cursor-pointer gap-3 border-2 border-line p-3 has-checked:border-tomato"><input type="radio" name="caption" checked={n === i} onChange={() => setN(i)} className="mt-1.5 accent-(--tomato)" /><span className="whitespace-pre-line [overflow-wrap:anywhere]">{c}</span></label>)}</div></fieldset>
      <div className="flex flex-wrap gap-2"><button type="button" className={strong} onClick={() => void send()}>{t("send")}</button><a className={small} href={`https://wa.me/?text=${encodeURIComponent(caption)}`} target="_blank" rel="noopener">{t("whatsapp")}</a><button type="button" className={small} onClick={() => void copy(caption)}>{t("copyText")}</button></div><p className="text-sm text-muted">{t("shareNote", { n: number(brand.attributionDays, locale) })}</p></div></div>;
}
