import type { industryEnum } from "@/db/schema";

type Industry = (typeof industryEnum.enumValues)[number];
/** [english, arabic, price in EGP, terms: m = margin, c = commission] */
type Row = [string, string, number, "m" | "c"];
export interface SeedMerchant {
  slug: string; industry: Industry; en: string; ar: string; aboutEn: string; aboutAr: string;
  areaEn: string; area: string; lat: number; lng: number; category: string; kind: "goods" | "food" | "service"; items: Row[];
}

export const seedCategories: [string, string, string][] = [
  ["home", "البيت", "Home"], ["meals", "أكل", "Meals"], ["coffee", "قهوة", "Coffee"], ["fashion", "لبس", "Fashion"],
  ["fitness", "رياضة", "Fitness"], ["clinics", "عيادات", "Clinics"], ["courses", "كورسات", "Courses"], ["games", "ألعاب", "Games"],
];

/** Fictional demo suppliers. Every row they create is marked `isDemo`. */
export const seedMerchants: SeedMerchant[] = [
  { slug: "demo-beit-nour", industry: "retail", en: "Beit Nour (demo)", ar: "بيت نور (تجريبي)", aboutEn: "Lamps, storage and small things a home runs out of at night.", aboutAr: "أباجورات وتنظيم وحاجات البيت اللي بتخلص بالليل.",
    areaEn: "Shubra", area: "شبرا", lat: 30.078, lng: 31.245, category: "home", kind: "goods", items: [
      ["Brass reading lamp", "أباجورة نحاس للقراية", 420, "m"], ["Cotton throw blanket", "بطانية قطن خفيفة", 380, "m"], ["Six tea glasses", "طقم ٦ كوبايات شاي", 165, "m"],
      ["Linen cushion cover", "كيس مخدة كتان", 140, "m"], ["Stackable spice jars", "برطمانات بهارات فوق بعض", 210, "m"], ["Rechargeable night light", "لمبة سهّاري بالشحن", 190, "m"],
      ["Wooden serving tray", "صينية تقديم خشب", 260, "m"], ["Four-socket extension", "مشترك ٤ مخارج", 175, "c"], ["Folding laundry basket", "سبت غسيل بيتطبق", 230, "m"], ["Enamel cooking pot", "حلة صاج مينا", 495, "m"]] },
  { slug: "demo-tabliya", industry: "restaurants", en: "Tabliya (demo)", ar: "طبلية (تجريبي)", aboutEn: "Home-style family trays, cooked to order.", aboutAr: "صواني بيتي للعيلة، بتتعمل ساعة الطلب.",
    areaEn: "Rod El Farag", area: "روض الفرج", lat: 30.081, lng: 31.236, category: "meals", kind: "food", items: [
      ["Family koshary tray", "صينية كشري عائلي", 185, "c"], ["Chicken and rice tray", "صينية فراخ ورز", 390, "c"], ["Macarona bechamel", "مكرونة بشاميل", 240, "c"], ["Hawawshi, four pieces", "حواوشي ٤ قطع", 220, "c"],
      ["Mixed mahshi box", "علبة محشي مشكل", 260, "c"], ["Lentil soup for four", "شوربة عدس لأربعة", 120, "c"], ["Grilled kofta kilo", "كيلو كفتة مشوية", 480, "c"], ["Late breakfast box", "بوكس فطار متأخر", 155, "c"],
      ["Rice pudding, six cups", "رز بلبن ٦ أكواب", 150, "c"], ["Oriental salad set", "تشكيلة سلطات", 95, "c"]] },
  { slug: "demo-kanaka", industry: "cafes", en: "Kanaka (demo)", ar: "كنكة (تجريبي)", aboutEn: "Fresh roast and café kits for the balcony.", aboutAr: "بن طازة وعدة قهوة كاملة للبلكونة.",
    areaEn: "Dokki", area: "الدقي", lat: 30.038, lng: 31.212, category: "coffee", kind: "goods", items: [
      ["Turkish blend, 250 g", "بن تركي محوّج ٢٥٠ جم", 145, "m"], ["Light roast, 250 g", "بن فاتح ٢٥٠ جم", 140, "m"], ["Copper kanaka", "كنكة نحاس", 230, "m"], ["Home café kit", "عدة قهوة البيت", 520, "m"], ["Cold brew bottle", "إزازة كولد برو", 95, "c"],
      ["Hand grinder", "مطحنة يدوي", 460, "m"], ["Espresso cups, pair", "فنجانين إسبريسو", 130, "m"], ["Hibiscus blend", "كركديه أسواني", 85, "m"], ["Date biscuits box", "علبة بسكوت تمر", 110, "m"], ["French press", "فرنش برس", 340, "m"]] },
  { slug: "demo-khayt", industry: "fashion", en: "Khayt (demo)", ar: "خيط (تجريبي)", aboutEn: "Everyday cotton, cut and sewn locally.", aboutAr: "قطن يومي، متفصّل ومتخيّط محلي.",
    areaEn: "Nasr City", area: "مدينة نصر", lat: 30.056, lng: 31.33, category: "fashion", kind: "goods", items: [
      ["Heavy cotton T-shirt", "تيشيرت قطن تقيل", 290, "m"], ["Relaxed linen shirt", "قميص كتان واسع", 460, "m"], ["Home pyjama set", "بيجامة بيت", 420, "m"], ["Knitted scarf", "كوفية تريكو", 180, "m"], ["Canvas tote bag", "شنطة قماش", 150, "m"],
      ["Everyday hoodie", "هودي يومي", 560, "m"], ["Wide trousers", "بنطلون واسع", 480, "m"], ["Socks, five pairs", "٥ أجواز شرابات", 140, "m"], ["Printed headscarf", "طرحة مطبوعة", 170, "m"], ["Denim overshirt", "قميص جينز تقيل", 620, "m"]] },
  { slug: "demo-nafas", industry: "gyms", en: "Nafas (demo)", ar: "نَفَس (تجريبي)", aboutEn: "Small evening classes and home training gear.", aboutAr: "حصص مسائية صغيرة وأدوات تمرين للبيت.",
    areaEn: "Heliopolis", area: "مصر الجديدة", lat: 30.09, lng: 31.322, category: "fitness", kind: "goods", items: [
      ["Non-slip exercise mat", "مات تمرين ثابتة", 330, "m"], ["Resistance bands", "أساتك مقاومة", 220, "m"], ["Skipping rope", "حبل نط", 90, "m"], ["Pair of 5 kg dumbbells", "دمبلز ٥ كيلو جوز", 540, "m"], ["Massage ball", "كورة مساج", 80, "m"],
      ["Steel water bottle", "إزازة مية ستانلس", 210, "m"], ["Balance disc", "قرص توازن", 260, "m"], ["Cotton gym towel", "فوطة جيم قطن", 95, "m"], ["Ankle weights", "أوزان رجل", 280, "m"], ["Foam roller", "فوم رولر", 310, "m"]] },
  { slug: "demo-maweed", industry: "clinics", en: "Maweed Clinics (demo)", ar: "عيادات موعد (تجريبي)", aboutEn: "Evening appointment booking. Appointments only.", aboutAr: "حجز مواعيد مسائية. مواعيد فقط.",
    areaEn: "Mohandessin", area: "المهندسين", lat: 30.055, lng: 31.2, category: "clinics", kind: "service", items: [
      ["General check-up appointment", "موعد كشف باطنة", 350, "c"], ["Dental check appointment", "موعد كشف أسنان", 300, "c"], ["Eye test appointment", "موعد قياس نظر", 250, "c"], ["Skin clinic appointment", "موعد جلدية", 400, "c"], ["Children's clinic appointment", "موعد أطفال", 320, "c"],
      ["Physiotherapy appointment", "موعد علاج طبيعي", 380, "c"], ["Nutrition appointment", "موعد تغذية", 280, "c"], ["Ear, nose and throat appointment", "موعد أنف وأذن", 360, "c"], ["Orthopaedic appointment", "موعد عظام", 420, "c"], ["Follow-up appointment", "موعد استشارة متابعة", 150, "c"]] },
  { slug: "demo-sanaa", industry: "training", en: "Sanaa (demo)", ar: "صنعة (تجريبي)", aboutEn: "Hands-on evening workshops, in person.", aboutAr: "ورش مسائية بإيدك، حضور.",
    areaEn: "Downtown", area: "وسط البلد", lat: 30.047, lng: 31.239, category: "courses", kind: "service", items: [
      ["Sewing for beginners", "خياطة للمبتدئين", 650, "c"], ["Phone photography", "تصوير بالموبايل", 450, "c"], ["Barista basics", "أساسيات الباريستا", 700, "c"], ["Arabic calligraphy", "خط عربي", 500, "c"], ["Home electrics safety", "كهربا البيت بأمان", 400, "c"],
      ["Spreadsheet evenings", "إكسل بالليل", 550, "c"], ["Leather wallet workshop", "ورشة محفظة جلد", 600, "c"], ["English speaking circle", "دايرة محادثة إنجليزي", 350, "c"], ["Pottery taster", "تجربة فخار", 480, "c"], ["Small business pricing", "تسعير المشروع الصغير", 420, "c"]] },
  { slug: "demo-dosh", industry: "gaming", en: "Dosh Games (demo)", ar: "دوش للألعاب (تجريبي)", aboutEn: "Board games, cards and toys for a full house.", aboutAr: "بورد جيمز وكوتشينة ولعب للبيت المليان.",
    areaEn: "Abbassia", area: "العباسية", lat: 30.067, lng: 31.276, category: "games", kind: "goods", items: [
      ["Double-six dominoes", "دومينو أصلي", 160, "m"], ["Playing cards, two decks", "كوتشينة دستتين", 90, "m"], ["Wooden backgammon", "طاولة خشب", 690, "m"], ["Folding chess set", "شطرنج بيتطبق", 340, "m"], ["Family trivia game", "لعبة أسئلة للعيلة", 250, "m"],
      ["500-piece puzzle", "بازل ٥٠٠ قطعة", 210, "m"], ["Building blocks tub", "علبة مكعبات", 295, "m"], ["Wooden spinning top", "نحلة خشب", 45, "m"], ["Ludo and ladders", "ليدو والسلم والتعبان", 120, "m"], ["Drawing party game", "لعبة رسم للجماعة", 230, "m"]] },
];

/** Printed in the handover, so it is only for a database that nobody else can reach. */
export const PUBLISHED_PASSWORD = "after9-demo-2026";
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || PUBLISHED_PASSWORD;
export const demoPeople = [
  { key: "buyer", name: "Mona (demo buyer)", roles: ["buyer"] }, { key: "seller", name: "Hoda (demo seller)", roles: ["buyer", "seller"] },
  { key: "seller2", name: "Karim (demo connector)", roles: ["seller"] }, { key: "merchant", name: "Samir (demo merchant)", roles: ["merchant"] },
  { key: "staff", name: "Aya (demo staff)", roles: ["merchant"] }, { key: "rider", name: "Ziad (demo rider)", roles: ["rider"] },
  { key: "support", name: "Demo support", roles: ["support"] }, { key: "finance", name: "Demo finance", roles: ["finance"] }, { key: "admin", name: "Demo admin", roles: ["admin"] },
] as const;
