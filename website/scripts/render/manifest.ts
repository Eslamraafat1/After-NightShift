import { seedCategories, seedMerchants } from "../seed-data";
import type { PropName } from "../../src/scene/props";
import type { Shot } from "./stage";

export interface ManifestItem extends Shot { file: string; alt: { ar: string; en: string }; prompt: string }
const STYLE = "Handmade miniature Egyptian street set, painted metal, plaster and paper, warm window light against deep teal night, tomato accents, cinematic low camera, no text, no logos, no real brands.";
export const slugify = (x: string) => x.toLowerCase().replace(/\(demo\)/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** In the order of the seed products. */
const productProps: Record<string, PropName[]> = {
  retail: ["lamp", "blanket", "teaGlasses", "cushion", "jars", "nightLight", "tray", "socket", "basket", "pot"], restaurants: ["koshary", "chicken", "bechamel", "hawawshi", "mahshi", "soup", "kofta", "breakfast", "pudding", "salads"],
  cafes: ["coffeeBag", "coffeeBag", "kanaka", "cafeKit", "bottle", "grinder", "espresso", "hibiscus", "biscuits", "press"], fashion: ["tshirt", "linenShirt", "pyjama", "scarf", "tote", "hoodie", "trousers", "socks", "headscarf", "overshirt"],
  gyms: ["yogaMat", "bands", "rope", "dumbbells", "massageBall", "flask", "disc", "towel", "ankle", "roller"], clinics: ["clinicChair", "clinicLamp", "clinicBook", "clinicPlant", "clinicToys", "clinicLamp", "clinicPlant", "clinicBook", "clinicChair", "clinicBook"],
  training: ["sewing", "phoneCamera", "barista", "calligraphy", "wiring", "laptop", "leather", "talk", "pottery", "pricing"], gaming: ["dominoes", "cards", "backgammon", "chess", "trivia", "puzzle", "blocks", "top", "ludo", "drawing"],
};
const accents = ["#d8361c", "#0c6f64", "#e2a21f", "#2f5fb8", "#b5472d", "#3f7a45"];
const trade: Record<string, { props: PropName[]; tint: string; ar: string; en: string }> = {
  retail: { props: ["lamp", "basket", "pot"], tint: "#0c6f64", ar: "محل أدوات منزلية", en: "homeware shop" }, restaurants: { props: ["koshary", "pot", "box"], tint: "#a8351f", ar: "مطعم", en: "restaurant" }, cafes: { props: ["espresso", "kanaka", "coffeeBag"], tint: "#7a4a26", ar: "قهوة", en: "café" }, fashion: { props: ["tshirt", "tote", "blanket"], tint: "#2f5fb8", ar: "محل لبس", en: "clothing shop" },
  gyms: { props: ["dumbbells", "yogaMat", "flask"], tint: "#3a6b45", ar: "جيم", en: "gym" }, clinics: { props: ["clinicPlant", "clinicChair"], tint: "#4b8f8a", ar: "عيادة", en: "clinic" }, training: { props: ["sewing", "laptop"], tint: "#967a34", ar: "مركز تدريب", en: "training centre" }, gaming: { props: ["dominoes", "blocks", "cards"], tint: "#7a2f45", ar: "محل ألعاب", en: "games shop" },
};
const items: Omit<ManifestItem, "prompt">[] = [];
const street = (id: string, file: string, ar: string, en: string, o: Partial<Shot>) => items.push({ id, file, kind: "street", width: 1600, height: 1000, seed: 11, props: [], alt: { ar, en }, ...o });

for (const day of [false, true]) for (const tall of [false, true]) street(`hero${tall ? "-tall" : ""}${day ? "-day" : ""}`, `hero/${tall ? "tall" : "wide"}-${day ? "day" : "night"}`, day ? "نفس الشارع الصبح" : "شارع مصري بالليل، وباب محل مرفوع نصه والنور طالع منه", day ? "The same street in the morning" : "An Egyptian street at night with one shutter half raised and light spilling out", { day, width: tall ? 900 : 1920, height: tall ? 1600 : 1080, props: ["lamp", "dominoes", "kanaka"], scooter: true, shutter: 0.5, seed: 4, camera: "hero" });
Object.entries(trade).forEach(([k, t], i) => street(`industry-${k}`, `industries/${k}`, `${t.ar} فاتح بعد ٩ بالليل`, `A ${t.en} still trading after nine`, { props: t.props, tint: t.tint, shutter: 0.8, camera: "close", seed: 30 + i * 13 }));
seedCategories.forEach(([slug, ar, en], i) => { const m = seedMerchants[i]!; const p = productProps[m.industry]!; items.push({ id: `category-${slug}`, file: `categories/${slug}`, kind: "product", width: 1200, height: 900, seed: 70 + i * 5, props: ["clinics", "training"].includes(m.industry) ? [p[0]!] : [p[0]!, p[2]!], accent: accents[(i + 1) % 6], alt: { ar: `رف من قسم ${ar}`, en: `A shelf from ${en}` } }); });
for (const m of seedMerchants) m.items.forEach(([en, ar], i) => items.push({ id: `product-${slugify(en)}`, file: `products/${slugify(en)}`, kind: "product", width: 1000, height: 1000, seed: 100 + i * 17 + m.slug.length * 3, props: [productProps[m.industry]![i]!], accent: accents[(i + m.slug.length) % 6], tint: accents[(i + 3) % 6], alt: { ar: `${ar}، مجسم مصغّر`, en: `${en}, miniature model` } }));
street("ending-closed", "home/closed", "الشارع مقفول والأنوار مطفية", "The street closed and dark", { width: 1800, height: 1000, seed: 8, shutter: 0, dead: true });
street("ending-open", "home/open", "نفس الشارع والمحل مفتوح والسكوتر واقف", "The same street with the shop open and a scooter waiting", { width: 1800, height: 1000, seed: 8, shutter: 0.92, scooter: true, props: ["box", "lamp", "coffeeBag"] });
street("city", "home/city", "الشارع من بعيد بالليل", "The street from further away at night", { height: 1000, seed: 21, shutter: 0.7, camera: "wide", scooter: true, props: ["box"] });
street("morning", "home/morning", "الشارع الصبح والأبواب مرفوعة", "The street in the morning with shutters up", { width: 1800, height: 1000, seed: 8, shutter: 0.95, day: true, props: ["breakfast", "teaGlasses"] });
const ideas: [string, string, string, PropName[]][] = [["home", "أفكار من البيت", "Ideas from home", ["phone", "coins"]], ["food", "أفكار أكل", "Food ideas", ["koshary", "box"]], ["services", "أفكار خدمات", "Service ideas", ["talk", "keys"]], ["games", "أفكار لعب", "Game ideas", ["cards", "dominoes"]], ["crafts", "أفكار شغل يدوي", "Craft ideas", ["signBrush", "leather"]], ["learning", "أفكار تعليم", "Learning ideas", ["laptop", "calligraphy"]]];
ideas.forEach(([k, ar, en, props], i) => items.push({ id: `idea-${k}`, file: `ideas/${k}`, kind: "product", width: 1200, height: 900, seed: 300 + i * 9, props, accent: accents[i], alt: { ar, en } }));
const articles: [string, string, string, Partial<Shot>][] = [["first-night", "أول ليلة بيع", "A first night of selling", { props: ["phone", "box", "coins"], shutter: 0.65 }], ["pricing-margin", "حساب هامش الربح", "Working out a margin", { kind: "product", props: ["pricing", "coins"] }], ["product-photos", "تصوير المنتج بالموبايل", "Photographing products by phone", { kind: "product", props: ["phoneCamera"] }], ["neighbourhood-delivery", "توصيل جوّه الحي", "Delivery inside the neighbourhood", { props: ["box"], scooter: true, camera: "top", shutter: 0.8 }], ["home-packages", "باكدج للبيت", "A package for home", { kind: "product", props: ["box", "cafeKit"] }], ["fair-commission", "عمولة عادلة", "Fair commission", { kind: "product", props: ["coins", "keys"] }], ["returns-that-build-trust", "مرتجع يبني ثقة", "Returns that build trust", { props: ["box", "keys"], shutter: 0.4, camera: "close" }], ["quiet-streets", "شارع هادي بعد ٩", "A quiet street after nine", { props: [], shutter: 0.12, camera: "wide" }]];
articles.forEach(([k, ar, en, o], i) => street(`article-${k}`, `articles/${k}`, ar, en, { width: 1400, height: 900, seed: 400 + i * 21, accent: accents[i % 6], ...o }));

export const manifest: ManifestItem[] = items.map((i) => ({ ...i, prompt: `${STYLE} Subject: ${i.alt.en}. ${i.day ? "Morning light." : "Night."}` }));
