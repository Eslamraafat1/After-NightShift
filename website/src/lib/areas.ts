/** Greater Cairo by district, each with a centre point: delivery is priced from it until a map pin is available. To open in a new place, add its districts here and run `npm run sync:app`. */
export const cities = [{ id: "Cairo", ar: "القاهرة", en: "Cairo" }, { id: "Giza", ar: "الجيزة", en: "Giza" }, { id: "Qalyubia", ar: "القليوبية", en: "Qalyubia" }] as const;
export type City = (typeof cities)[number]["id"];
const place = <I extends string, A extends string, E extends string>(id: I, city: City, ar: A, en: E, lat: number, lng: number) => ({ id, city, ar, en, lat, lng });
export const areas = [
  place("shubra", "Cairo", "شبرا", "Shubra", 30.078, 31.245), place("rod", "Cairo", "روض الفرج", "Rod El Farag", 30.081, 31.236), place("abbassia", "Cairo", "العباسية", "Abbassia", 30.067, 31.276),
  place("downtown", "Cairo", "وسط البلد", "Downtown", 30.047, 31.239), place("garden", "Cairo", "جاردن سيتي", "Garden City", 30.035, 31.231), place("sayeda", "Cairo", "السيدة زينب", "Sayeda Zeinab", 30.032, 31.24),
  place("manial", "Cairo", "المنيل", "Manial", 30.021, 31.226), place("zamalek", "Cairo", "الزمالك", "Zamalek", 30.063, 31.22), place("old-cairo", "Cairo", "مصر القديمة", "Old Cairo", 30.007, 31.23),
  place("mokattam", "Cairo", "المقطم", "Mokattam", 30.013, 31.295), place("kobba", "Cairo", "حدائق القبة", "Hadayek El Kobba", 30.084, 31.283), place("zeitoun", "Cairo", "الزيتون", "Zeitoun", 30.105, 31.307),
  place("matariya", "Cairo", "المطرية", "Matariya", 30.121, 31.313), place("ain-shams", "Cairo", "عين شمس", "Ain Shams", 30.131, 31.32), place("marg", "Cairo", "المرج", "El Marg", 30.152, 31.336),
  place("heliopolis", "Cairo", "مصر الجديدة", "Heliopolis", 30.09, 31.322), place("nasr", "Cairo", "مدينة نصر", "Nasr City", 30.056, 31.33), place("fifth", "Cairo", "التجمع الخامس", "Fifth Settlement", 30.005, 31.426),
  place("rehab", "Cairo", "الرحاب", "Rehab City", 30.061, 31.491), place("madinaty", "Cairo", "مدينتي", "Madinaty", 30.095, 31.638), place("shorouk", "Cairo", "الشروق", "El Shorouk", 30.147, 31.627),
  place("dar-el-salam", "Cairo", "دار السلام", "Dar El Salam", 29.986, 31.246), place("basateen", "Cairo", "البساتين", "Basateen", 29.988, 31.268), place("maadi", "Cairo", "المعادي", "Maadi", 29.96, 31.26), place("helwan", "Cairo", "حلوان", "Helwan", 29.85, 31.334),
  place("dokki", "Giza", "الدقي", "Dokki", 30.038, 31.212), place("mohandessin", "Giza", "المهندسين", "Mohandessin", 30.055, 31.2), place("agouza", "Giza", "العجوزة", "Agouza", 30.055, 31.212), place("imbaba", "Giza", "إمبابة", "Imbaba", 30.082, 31.211),
  place("giza", "Giza", "ميدان الجيزة", "Giza Square", 30.015, 31.212), place("faisal", "Giza", "فيصل", "Faisal", 30.003, 31.166), place("haram", "Giza", "الهرم", "Haram", 29.994, 31.158), place("hadayek-ahram", "Giza", "حدائق الأهرام", "Hadayek El Ahram", 29.968, 31.099),
  place("october", "Giza", "السادس من أكتوبر", "6th of October", 29.972, 30.941), place("zayed", "Giza", "الشيخ زايد", "Sheikh Zayed", 30.045, 30.98),
  place("shubra-kheima", "Qalyubia", "شبرا الخيمة", "Shubra El Kheima", 30.128, 31.242), place("obour", "Qalyubia", "العبور", "Obour City", 30.21, 31.465),
] as const;

/** Suppliers store the area as typed; show the translated name when it is a known one. */
export const areaName = (area: string, locale: "ar" | "en") => areas.find((a) => a.ar === area || a.en === area)?.[locale] ?? area;
export const cityName = (city: string, locale: "ar" | "en") => cities.find((c) => c.id === city || c.ar === city)?.[locale] ?? city;
/** The words a map app needs to find a door: street, district and city, as people write them there. */
export const mapQuery = (a: { line: string; area: string; city: string }) => [a.line, areaName(a.area, "ar"), cityName(a.city, "ar")].filter(Boolean).join("، ");
