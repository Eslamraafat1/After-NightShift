import { L, type Both } from "./pick";

export interface Post { slug: string; title: Both; description: Both; tag: Both; published: string; updated: string; minutes: number; image: string }
/** Bodies live in content/blog/<locale>/<slug>.mdx. */
export const posts: Post[] = [
  {
    slug: "first-night",
    title: L("إزاي تعدّي أول ليلة بيع من غير لخبطة؟", "How do you get through your first night of selling?"),
    description: L("خطة ساعة بساعة لأول ليلة: تبيع إيه، تخصم كام، تكتب إيه في الرسالة، وتراجع إيه قبل ما تقفل.", "An hour-by-hour plan for night one: what to sell, how much to discount, what to write and what to check before you close."),
    tag: L("البداية", "Getting started"), published: "2026-12-24", updated: "2026-12-24", minutes: 5, image: "articles/first-night",
  },
  {
    slug: "pricing-margin",
    title: L("إزاي تحدد فرق سعر الناس تدفعه وإنت مرتاح؟", "How do you set a margin that people will pay?"),
    description: L("حسبة الطلب من أوله لآخره، ومقارنة أربع نسب على نفس المنتج، وخمس خطوات تختار بيهم رقمك.", "One order worked out line by line, four margins compared on the same product, and five steps to choosing your number."),
    tag: L("التسعير", "Pricing"), published: "2026-12-24", updated: "2026-12-24", minutes: 5, image: "articles/pricing-margin",
  },
  {
    slug: "product-photos",
    title: L("إزاي تصوّر منتج بالموبايل بالليل؟", "How do you photograph a product with a phone at night?"),
    description: L("نور واحد، وكرتونة بيضا، وأربع صور بترد على أسئلة المشتري قبل ما يسألها.", "One light, a sheet of white card and four photos that answer the buyer before they ask."),
    tag: L("التصوير", "Photos"), published: "2026-12-24", updated: "2026-12-25", minutes: 5, image: "articles/product-photos",
  },
  {
    slug: "neighbourhood-delivery",
    title: L("إزاي توصّل جوه الحي من غير ما تخسر في المشوار؟", "How do you deliver nearby without losing money on the trip?"),
    description: L("ترسم أول نطاق، وتحسب نقطة التعادل للطيّار، وتقفل كاش الليلة صح.", "Draw the first zone, find the break-even point for a rider and close the night's cash correctly."),
    tag: L("التوصيل", "Delivery"), published: "2026-12-24", updated: "2026-12-24", minutes: 5, image: "articles/neighbourhood-delivery",
  },
  {
    slug: "home-packages",
    title: L("إزاي تعمل باكدج للبيت الناس تطلبه؟", "How do you build a home package people want?"),
    description: L("تختار المحتويات، وتسعّرها من التكلفة، وتحسب مخزونها، وتجرّبها في أسبوع.", "Choose the contents, price them from cost, count the stock and test the whole thing in a week."),
    tag: L("العروض", "Offers"), published: "2026-12-24", updated: "2026-12-25", minutes: 5, image: "articles/home-packages",
  },
  {
    slug: "fair-commission",
    title: L("العمولة العادلة شكلها إيه للمحل وللبيّاع؟", "What does a fair commission look like?"),
    description: L("تحسب نسبة المحل يقدر عليها، وتعرف مين بيتحسب له الطلب، وليه العمولة مستوى واحد بس.", "Work out a rate the shop can afford, see who gets credited for a sale and why commission has only one level."),
    tag: L("العمولة", "Commission"), published: "2026-12-24", updated: "2026-12-24", minutes: 5, image: "articles/fair-commission",
  },
  {
    slug: "returns-that-build-trust",
    title: L("إزاي المرتجع يبني ثقة بدل ما يعمل خناقة؟", "How can a return build trust instead of starting a fight?"),
    description: L("سياسة تتكتب في أربع جمل، ومثال محسوب لمرتجع جزئي، ورد جاهز على زبون متعصب.", "A four-sentence policy, a worked partial return and a calm reply for an angry customer."),
    tag: L("المرتجعات", "Returns"), published: "2026-12-24", updated: "2026-12-24", minutes: 5, image: "articles/returns-that-build-trust",
  },
  {
    slug: "quiet-streets",
    title: L("إيه اللي بيتباع لما الشارع يهدى؟", "What sells when the street goes quiet?"),
    description: L("احتياجات كل ساعة، وتجربة صغيرة بتلات أرقام، وإزاي تبيع من غير ما تصحّي العمارة.", "Needs by the hour, a small test with three numbers, and how to sell without waking the building."),
    tag: L("أفكار", "Ideas"), published: "2026-12-24", updated: "2026-12-25", minutes: 5, image: "articles/quiet-streets",
  },
];
