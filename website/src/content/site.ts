import { brand } from "@/config/brand";
import { L, type Both } from "./pick";

/** Every public page, grouped as streets. The menu, the footer, search, the sitemap and llms.txt all read this list. */
interface Street { id: string; tone: string; name: Both; pages: { href: string; name: Both; about: Both }[] }
export const streets: Street[] = [
  { id: "buy", tone: "window", name: L("شارع المشترين", "Buyers' street"), pages: [
    { href: "/market", name: L("السوق", "Market"), about: L("كل المنتجات بسعرها واسم المحل", "Everything on sale, with its price and shop") }, { href: "/tonight", name: L("عروض الليلة", "Tonight's offers"), about: L("الشغال دلوقتي واللي بعده", "Live now and coming next") },
    { href: "/app", name: L("التطبيق", "The app"), about: L(`${brand.name.ar} على الموبايل`, `${brand.name.en} on your phone`) }, { href: "/trust", name: L("حماية المشتري", "Buyer protection"), about: L("المرتجع والبلاغات والممنوعات", "Returns, reports and prohibited goods") },
  ] },
  { id: "sell", tone: "tomato", name: L("شارع البيّاعين", "Sellers' street"), pages: [
    { href: "/sellers", name: L("ابدأ كبيّاع", "Become a seller"), about: L("بيع من غير ما تشتري بضاعة", "Sell without buying stock") }, { href: "/connectors", name: L("الوسيط", "Connectors"), about: L("رشّح خدمة بمبلغ ثابت", "Refer a service for a fixed fee") },
    { href: "/ideas", name: L("٤٠ فكرة ليلية", "40 night ideas"), about: L("حسب ميزانيتك ووقتك", "By budget, skill and time") }, { href: "/how-it-works", name: L("إزاي بتشتغل", "How it works"), about: L("الطلب من تلات شبابيك", "One order through three windows") },
  ] },
  { id: "shops", tone: "shutter", name: L("شارع المحلات", "Shops' street"), pages: [
    { href: "/merchants", name: L("شغّل محلك بالليل", "Run your shop at night"), about: L("عروض ليلية وفريق بيع", "Night offers and a sales force") }, { href: "/pricing", name: L("الأسعار", "Pricing"), about: L("نسبة واحدة وأمثلة محسوبة", "One rate, with worked examples") },
    { href: "/for/restaurants", name: L("خطة لكل نشاط", "A plan per trade"), about: L("تمن أنشطة، ليلة بليلة", "Eight trades, night by night") }, { href: "/blog", name: L("جرنال الليل", "The night paper"), about: L("مقالات عملية للبيع", "Practical articles on selling") },
  ] },
  { id: "help", tone: "rider", name: L("حارة المساعدة", "Help alley"), pages: [
    { href: "/help", name: L("المساعدة", "Help"), about: L("إجابات بالبحث", "Searchable answers") }, { href: "/contact", name: L("كلّمنا", "Contact"), about: L("سيب رسالة تحت الباب", "Slip a note under the shutter") }, { href: "/about", name: L(`عن ${brand.name.ar}`, `About ${brand.name.en}`), about: L("الفكرة والمبادئ", "The idea and its principles") }, { href: "/sign-in", name: L("ادخل حسابك", "Sign in"), about: L("محلك وطلباتك", "Your shop and orders") },
  ] },
];
export const legal = [
  { href: "/privacy", name: L("الخصوصية", "Privacy") }, { href: "/terms", name: L("الشروط", "Terms") }, { href: "/seller-terms", name: L("شروط البيّاعين", "Seller terms") }, { href: "/returns", name: L("المرتجعات", "Returns") }, { href: "/delete-account", name: L("حذف الحساب", "Delete account") },
] as const;
