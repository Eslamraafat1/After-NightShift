import { brand } from "@/config/brand";
import { L, type Both } from "./pick";

export type HelpTopic = "buying" | "selling" | "shops" | "money" | "account";
export interface HelpArticle { slug: string; q: Both; a: Both; body: Both; topic: HelpTopic }

const ar = (n: number) => n.toLocaleString("ar-EG");
const cap = brand.fees.marginCapBps / 100;
const fee = brand.fees.platformBps / 100;
const feeOf = (price: number) => (price * brand.fees.platformBps) / 10_000;
const days = brand.attributionDays;
const back = brand.returnDays;
/** Paragraphs and lists, joined as Markdown blocks. */
const md = (...blocks: string[]) => blocks.join("\n\n");

export const help: HelpArticle[] = [
  /* ---------- buying ---------- */
  {
    slug: "place-an-order", topic: "buying",
    q: L("أطلب إزاي؟ ولازم أعمل حساب؟", "How do I order, and do I need an account?"),
    a: L(
      "حط اللي عايزه في الشنطة، اختار منطقتك، اكتب عنوانك، واختار الدفع. مش لازم حساب. قبل ما تأكد هتشوف السعر النهائي والتوصيل واسم كل محل وسياسة المرتجع بتاعته. بعد التأكيد هتفتح لك صفحة تتبع، احفظ لينكها عشان ترجع لها في أي وقت.",
      "Add what you want to the bag, choose your area, write your address and pick how to pay. You do not need an account. Before confirming you see the final price, the delivery fee, each supplying shop and its return policy. Afterwards a tracking page opens. Save its link, because that is how you get back to it.",
    ),
    body: L(
      md(
        "## خطوة بخطوة",
        "1. افتح [السوق](/market) أو [عروض الليلة](/tonight) واختار المنتج والمقاس أو النوع.\n2. من الشنطة، راجع الكميات واسم كل محل.\n3. اختار المنطقة. التوصيل بيتحسب ساعتها، ولو المحل مش بيوصّل لك هتعرف قبل ما تأكد.\n4. اكتب الاسم والموبايل والعنوان، وزوّد علامة مميزة لو البيت صعب يتلاقى.\n5. اختار كاش عند الاستلام، أو الدفع أونلاين لو ظاهر لك. لو في محل مبيقبلش كاش، اختيار الكاش بيتقفل لوحده.",
        "## طلبت من محلين",
        "كل محل بيجهّز ويوصّل لوحده، فالشنطة بتتقسم لأكتر من طلب، وكل طلب له توصيل وصفحة تتبع.",
        "## السعر اتغير وأنا بأكد",
        "ممكن عرض ليلي يخلص وإنت بتكتب العنوان. لو الإجمالي بقى مختلف عن اللي شفته، الطلب مش هيتأكد غير لما تراجع الرقم الجديد وتوافق عليه.",
        "الحساب مفيد لو عايز تحفظ عناوينك وتشوف طلباتك القديمة وتكتب تقييم.",
      ),
      md(
        "## Step by step",
        "1. Open the [market](/market) or [tonight's offers](/tonight) and choose a product and its option.\n2. In the bag, check quantities and which shop supplies each item.\n3. Choose your area. Delivery is worked out then, and if a shop does not reach you, you find out before confirming.\n4. Enter your name, phone and address. Add a landmark if your building is hard to find.\n5. Choose cash on delivery, or online payment if you see it. If a shop does not take cash, the cash option switches itself off.",
        "## Ordering from two shops",
        "Each shop packs and delivers separately, so the bag splits into more than one order, each with its own delivery fee and tracking page.",
        "## The price changed while I was confirming",
        "A night offer can end while you are typing your address. If the total no longer matches the one you saw, the order is not placed until you have looked at the new figure and accepted it.",
        "An account is useful if you want saved addresses, a list of past orders and the ability to write reviews.",
      ),
    ),
  },
  {
    slug: "delivery-fee-and-area", topic: "buying",
    q: L("التوصيل بكام؟ وليه المحل مش بيوصل لي؟", "How much is delivery, and why can't a shop reach me?"),
    a: L(
      "كل محل بيرسم نطاقات التوصيل بتاعته، ولكل نطاق سعر وحد أدنى للطلب. إحنا بنقيس منطقتك على النطاقات دي ونختار لك الأرخص اللي طلبك يغطيه. لو منطقتك بره كل النطاقات، المحل ده مش هيقدر يوصّل لك دلوقتي، وهتعرف قبل ما تأكد.",
      "Each shop draws its own delivery zones, and every zone has a fee and a minimum order. We match your area to those zones and give you the cheapest one your order qualifies for. If your area falls outside all of them, that shop cannot deliver to you for now, and checkout says so before you confirm.",
    ),
    body: L(
      md(
        "## رسايل ممكن تقابلك",
        "- **المحل مش بيوصّل للمنطقة دي:** عنوانك بره نطاقاته. جرّب نفس المنتج عند محل أقرب من [السوق](/market).\n- **ناقص مبلغ عشان المحل يوصّل لك:** إنت جوه النطاق، بس طلبك أقل من الحد الأدنى. زوّد حاجة من نفس المحل، والمنتجات من محل تاني مبتتحسبش.",
        "## المسافة بتتقاس إزاي؟",
        "على الموقع، المسافة بتتحسب لنص المنطقة اللي اخترتها من القايمة، مش لباب البيت بالظبط. لو إنت على حدود منطقتين، اختار اللي بيتك فيها فعلًا، لأن الطيّار هيمشي على العنوان اللي كتبته.",
        "## التوصيل بيتدفع كام مرة؟",
        "مرة لكل محل، لأن كل محل بيبعت مشوار لوحده. لو عايز توفّر، اجمع طلبك من محل واحد.",
        "## هيوصل إمتى؟",
        "المحل هو اللي بيجهّز ويحدد. صفحة التتبع بتوريك الحالة أول بأول، من تأكيد المحل لحد ما الطيّار ينزل.",
      ),
      md(
        "## Messages you may see",
        "- **The shop does not deliver to this area:** you are outside its zones. Look for something similar from a nearer shop in the [market](/market).\n- **You are short of the minimum:** you are inside a zone, but the order is too small for it. Add something from the same shop. Items from other shops do not count towards it.",
        "## How is distance measured?",
        "On the website it is measured to the centre of the area you choose from the list, not to your exact door. If you live on the edge of two areas, choose the one your building is really in, because the rider follows the address you write.",
        "## How many times do I pay for delivery?",
        "Once per shop, because each shop sends its own trip. To keep it down, collect your order from one shop.",
        "## When will it arrive?",
        "The shop prepares the order and decides. The tracking page shows each stage as it happens, from the shop's confirmation to the rider setting off.",
      ),
    ),
  },
  {
    slug: "track-an-order", topic: "buying",
    q: L("أتابع طلبي إزاي؟ وإيه كود الاستلام؟", "How do I track my order, and what is the delivery code?"),
    a: L(
      "افتح صفحة التتبع اللي ظهرت لك بعد الطلب. هتلاقي فيها حالة الطلب ووقت كل خطوة. لما الطيّار يتحرك هيظهر لك كود من أربع أرقام. قوله للطيّار وهو على الباب والطلب قدامك، لأنه الدليل إن الطلب وصل للشخص الصح. متقولوش قبل كده لحد.",
      "Open the tracking page that appeared after you ordered. It shows the current status and the time of each step. When the order goes out for delivery, a four-digit code appears. Read it to the rider at the door once your order is in front of you. It is the proof that the right person received it.",
    ),
    body: L(
      md(
        "## الحالات بالترتيب",
        "1. **مستني المحل يأكد**\n2. **المحل أكّد**\n3. **بيتجهز**\n4. **جاهز للطيّار**\n5. **في السكة ليك**\n6. **وصل**\n7. **خلص على خير**، يعني مدة المرتجع انتهت",
        "## حافظ على اللينك والكود",
        "لينك التتبع خاص بيك. أي حد معاه اللينك يقدر يشوف حالة الطلب، ويقدر يلغيه في الأول، فمتنشروش. والكود يتقال على الباب بس، مش في رسالة ولا في مكالمة من بدري.",
        "## شايف مكان الطيّار؟",
        "لو الطيّار مشغّل مشاركة المكان، بنستقبله طول ما طلبك في السكة بس، وبيتمسح لما التوصيل يخلص.",
        "## التوصيل ما كملش",
        "ده معناه إن الطيّار ما قدرش يسلّم. المحل يقدر يبعته تاني أو يلغيه. لو ملكش رد، [كلّمنا](/contact) واكتب كود الطلب.",
      ),
      md(
        "## The stages in order",
        "1. **Waiting for the shop to confirm**\n2. **Confirmed**\n3. **Being prepared**\n4. **Ready for the rider**\n5. **On its way**\n6. **Delivered**\n7. **Completed**, which means the return window has closed",
        "## Keep the link and the code to yourself",
        "The tracking link is private. Anyone who has it can see the order's status and can cancel it in the early stages, so do not post it. The code is for the door only, never for a message or a call earlier in the evening.",
        "## Can I see where the rider is?",
        "If the rider shares their position, we accept it only while your order is on the road, and it is removed when the delivery ends.",
        "## The delivery did not go through",
        "That means the rider could not hand it over. The shop can send it out again or cancel it. If you hear nothing, [contact us](/contact) and include the order code.",
      ),
    ),
  },
  {
    slug: "cancel-an-order", topic: "buying",
    q: L("أقدر ألغي الطلب لحد إمتى؟", "How late can I cancel an order?"),
    a: L(
      "تقدر تلغي بنفسك من صفحة التتبع طول ما الطلب مستني التأكيد أو المحل أكّده ولسه مبدأش يجهّز. أول ما التجهيز يبدأ، زرار الإلغاء بيختفي، والإلغاء يبقى عن طريق المحل أو الدعم. لو كنت دافع أونلاين، المبلغ كله بما فيه التوصيل بيدخل في رد الفلوس.",
      "You can cancel from the tracking page while the order is waiting for confirmation, or confirmed but not yet being prepared. Once preparation starts, the button disappears and only the shop or support can cancel. If you paid online, the full amount including delivery is queued for a refund.",
    ),
    body: L(
      md(
        "## خطوات الإلغاء",
        "1. افتح لينك التتبع.\n2. دوس «الغي الطلب» لو لسه ظاهر.\n3. الحالة هتبقى «اتلغى»، والقطعة ترجع لمخزون المحل.",
        "## طلبت من كذا محل",
        "كل محل له طلب لوحده. إلغاء واحد مبيلغيش الباقي، فافتح صفحة كل طلب.",
        "## الفلوس بترجع إمتى؟",
        "الرد بيتبعت لمزوّد الدفع على نفس الطريقة اللي دفعت بيها. الوقت بعد كده في إيد المزوّد والبنك، ومش هنوعدك بعدد أيام إحنا مش متحكمين فيه.",
        "## طلب أونلاين اتلغى لوحده",
        "لما تختار الدفع أونلاين، القطع بتتحجز لك ١٥ دقيقة. لو الدفع مكملش، الحجز بيتفك والطلب بيتلغي عشان غيرك يقدر يشتري. تقدر تطلب تاني عادي.",
        "المحل كمان يقدر يلغي، مثلًا لو القطعة طلعت تالفة. هتلاقي الحالة على نفس الصفحة.",
      ),
      md(
        "## How to cancel",
        "1. Open your tracking link.\n2. Press the cancel button if it is still there.\n3. The status changes to cancelled and the items return to the shop's stock.",
        "## I ordered from several shops",
        "Each shop has its own order. Cancelling one leaves the others running, so open each page.",
        "## When does the money come back?",
        "The refund is sent to the payment provider for the same method you used. After that the timing is up to the provider and your bank, and we will not promise a number of days we do not control.",
        "## My online order cancelled itself",
        "When you choose to pay online, the items are held for you for 15 minutes. If payment does not go through, the hold is released and the order is cancelled so somebody else can buy them. You are welcome to order again.",
        "A shop can cancel too, for instance when an item turns out to be damaged. You will see it on the same page.",
      ),
    ),
  },
  {
    slug: "return-an-item", topic: "buying",
    q: L("أرجّع منتج إزاي؟ وهيرجع لي كام؟", "How do I return something, and how much do I get back?"),
    a: L(
      `اطلب المرتجع قبل التاريخ المكتوب في صفحة التتبع، وحدد القطع والسبب. المدة المعتادة ${ar(back)} يوم من التسليم، والمدة المكتوبة وقت طلبك هي اللي بتمشي. لو المحل قبل، بيرجع لك اللي دفعته في القطع المرتجعة. توصيل المشوار الأول مبيرجعش تلقائي. وصوّر القطعة قبل ما ترجّعها.`,
      `Ask for the return before the date shown on your tracking page, and say which items and why. The usual window is ${back} days from delivery, and the terms shown when you ordered are the ones that apply. If the shop accepts, you get back what you paid for those items. The original delivery fee is not refunded automatically.`,
    ),
    body: L(
      md(
        "## قبل ما تبدأ",
        "- راجع سياسة المحل المكتوبة في طلبك.\n- في منتجات مبترجعش، زي الأكل الطازة أحيانًا، وده بيبقى متحدد على المنتج.\n- صوّر القطعة، خصوصًا لو فيها عيب.",
        "## بيحصل إيه بعد الطلب؟",
        "1. المحل يوصله إشعار.\n2. تتفقوا على رجوع القطعة.\n3. المحل يستلمها ويراجعها، ويقبل أو يرفض.\n4. بعد القبول، رد الفلوس يبدأ.",
        "## رجّعت جزء من الطلب",
        "عادي. بيرجع لك تمن القطع اللي رجّعتها بس. ولو كان في خصم على الطلب، بيتحسب نصيبها من اللي دفعته فعلًا.",
        "## الفلوس بترجع إزاي؟",
        "لو دفعت أونلاين، بترجع بنفس الطريقة. لو كاش، المحل بيرجّعها لك كاش.",
        "لو المحل رفض ومش مقتنع، [كلّمنا](/contact) ومعاك الصور وكود الطلب. التفاصيل الكاملة في [صفحة المرتجعات](/returns).",
      ),
      md(
        "## Before you start",
        "- Read the shop's policy on your order.\n- Some items cannot be returned, fresh food for example, and that is set on the product.\n- Take photos, especially if something is faulty.",
        "## What happens next?",
        "1. The shop is notified.\n2. You agree how the item travels back.\n3. The shop receives and checks it, then accepts or rejects.\n4. Once accepted, the refund begins.",
        "## Returning part of an order",
        "That is fine. You get back the price of the items you return. If the order had a discount, each item's refund is based on what you really paid for it.",
        "## How is the money returned?",
        "If you paid online, it goes back the same way. If you paid cash, the shop returns the cash.",
        "If the shop says no and you disagree, [contact us](/contact) with your photos and the order code. The full wording is on the [returns page](/returns).",
      ),
    ),
  },
  /* ---------- selling ---------- */
  {
    slug: "start-selling", topic: "selling",
    q: L("أبدأ أبيع إزاي من غير بضاعة؟", "How do I start selling without stock?"),
    a: L(
      "اعمل حساب، وافق على شروط البيّاعين، واختار اسم ولينك لمحلك. بعدها ضيف منتجات من المحلات الموجودة، وحدد فرقك في اللي يسمح بكده، وشارك اللينك. فتح المحل ببلاش، والبضاعة والتجهيز والتوصيل والمرتجع كلهم على المحل اللي بيورّد. إنت عليك الاختيار والكلام الأمين.",
      "Create an account, accept the seller terms and choose a name and link for your store. Then add products from the shops already here, set your margin where it is allowed, and share the link. Opening a store is free. The supplying shop holds the stock, packs, delivers and handles returns.",
    ),
    body: L(
      md(
        "## أول نص ساعة",
        "1. اختار اسم سهل يتقال في التليفون، ولينك بالإنجليزي من حروف وأرقام وشرطة.\n2. ضيف تلات منتجات بس، تعرف تتكلم عنهم.\n3. اكتب كلمتين عن محلك بجد. المحل اللي فيه تعريف أصلي من ١٦٠ حرف أو أكتر بس هو اللي بنسمح لمحركات البحث تفهرسه.\n4. افتح «المشاركة» وانسخ لينك محلك كله، أو لينك منتج واحد. البيعة بتتسجل لك من اللينكات دي.\n5. ابعته لناس ممكن تحتاجه، بالاسم.",
        "## مسؤول عن إيه؟",
        "عن كلامك. وصف المنتج بأمانة، ومتوعدش بحاجة المحل مقالهاش، ومتستعملش صور أو علامات مش من حقك.",
        "## هكسب كام؟",
        "محدش يقدر يوعدك. ممكن متبيعش خالص. احسب على أرقامك في [حاسبة الأسعار](/pricing)، وابدأ من غير ما تدفع في حاجة. ولو حد طلب منك فلوس عشان «يدخّلك»، ده مش إحنا. بلّغنا من [صفحة التواصل](/contact).",
      ),
      md(
        "## Your first half hour",
        "1. Pick a name that is easy to say on the phone, and a link made of letters, numbers and hyphens.\n2. Add only three products, ones you can talk about.\n3. Write a real introduction. We only let search engines index stores with an original introduction of 160 characters or more.\n4. Open Share kit and copy the link of your whole store, or the link of one product. Sales are credited to you through these links.\n5. Send it personally to people who may need it.",
        "## What am I responsible for?",
        "Your words. Describe things honestly, promise nothing the shop has not promised, and do not use photos or brands you have no right to use.",
        "## How much will I earn?",
        "Nobody can promise you a figure, and you may sell nothing. Run your own numbers in the [pricing calculator](/pricing) and start without paying for anything. If someone asks you for money to be let in, that is not us. Tell us through the [contact page](/contact).",
      ),
    ),
  },
  {
    slug: "margin-or-commission", topic: "selling",
    q: L("إيه الفرق بين «فرق السعر» و«العمولة»؟", "What is the difference between margin and commission?"),
    a: L(
      `في فرق السعر، إنت بتزوّد على سعر المحل لحد السقف المكتوب، وأقصاه ${ar(cap)}٪، والزيادة ليك. في العمولة، السعر ثابت والمحل بيدّيك نسبة منه. النظام بيحدده المحل على كل منتج، ومكتوب قبل ما تضيفه، فمش هتتفاجئ بعد ما تبيع. وفي الحالتين المشتري بيشوف سعر نهائي واحد.`,
      `With margin, you add to the shop's price up to the limit shown, never more than ${cap}%, and the extra is yours. With commission, the price is fixed and the shop pays you a share of it. The shop picks one system per product, and you can see it before you list, so there are no surprises after a sale.`,
    ),
    body: L(
      md(
        "## مثال على منتج سعر المحل فيه ٢٠٠ جنيه",
        "| | فرق ١٥٪ | عمولة ١٠٪ |\n|---|---|---|\n| المشتري يدفع في المنتج | ٢٣٠ | ٢٠٠ |\n| نصيبك | ٣٠ | ٢٠ |\n| نصيبك طالع من | المشتري | المحل |",
        "الأرقام مثال، والتوصيل بيتحسب لوحده.",
        "## لو في عرض ليلي؟",
        "النسبتين بيتحسبوا على سعر الليل. لو الـ ٢٠٠ بقت ١٦٠، الفرق ١٥٪ يبقى ٢٤ والعمولة ١٠٪ تبقى ١٦. لما العرض يخلص، كل حاجة ترجع لوحدها.",
        "## أختار أنهي؟",
        "- العمولة أسهل في الأكل والحاجات اللي سعرها معروف.\n- فرق السعر أنسب لما إنت بتزوّد قيمة: اختيار، تنسيق، مساعدة في المقاس.",
        "وفي الحالتين نصيبك بيفضل معلّق لحد التسليم ونهاية مدة المرتجع. اقرا [إزاي تحدد فرق السعر](/blog/pricing-margin) قبل ما تطلع على السقف.",
      ),
      md(
        "## An example product at EGP 200 from the shop",
        "| | 15% margin | 10% commission |\n|---|---|---|\n| Buyer pays for the item | 230 | 200 |\n| Your share | 30 | 20 |\n| Your share comes from | The buyer | The shop |",
        "These are example figures, and delivery is separate.",
        "## What about a night offer?",
        "Both are worked out on the night price. If 200 becomes 160, a 15% margin is 24 and a 10% commission is 16. When the offer ends, everything returns to normal by itself.",
        "## Which should I choose?",
        "- Commission is easier for food and anything with a well-known price.\n- Margin suits products where you add something: choosing, matching, helping with size.",
        "Either way, your share stays pending until delivery and the end of the return window. Read [how to set a margin](/blog/pricing-margin) before you go straight to the limit.",
      ),
    ),
  },
  {
    slug: "sale-not-credited", topic: "selling",
    q: L("ليه في بيعة متسجلتش باسمي؟", "Why wasn't a sale credited to me?"),
    a: L(
      `البيعة بتتسجل لآخر لينك صالح المشتري فتحه خلال ${ar(days)} أيام قبل الطلب، بشرط إنه وافق إن الموقع يفتكر اللينك، والمنتج لسه في محلك. لو رفض، أو دخل بنفسه، أو فتح لينك بيّاع تاني بعدك، مش هتتسجل لك. وسبب كل قرار محفوظ.`,
      `A sale goes to the last valid link the buyer opened in the ${days} days before ordering, provided they agreed to let the site remember it and the product is still in your store. If they declined, came directly or opened another seller's link after yours, it is not credited to you. The reason is recorded for every order.`,
    ),
    body: L(
      md(
        "## أشهر الأسباب",
        "- **المشتري رفض الحفظ.** من غير موافقته مفيش رقم زائر، ومفيش بيّاع بياخد نصيب. حقه، ومحدش يضغط عليه.\n- **غيّر الجهاز أو المتصفح.** فتح اللينك على الموبايل وطلب من اللابتوب.\n- **اللينك لمنتج تاني.** لينك المنتج بيغطي المنتج ده بس. ولينك محلك كله بيغطي كل منتج موجود فيه.\n- **شلت المنتج من محلك** قبل ما الطلب يتعمل.\n- **عدّى أكتر من " + ar(days) + " أيام** على آخر مرة فتح اللينك.",
        "## أعمل إيه؟",
        "[ابعت لنا](/contact) اسم المنتج ووقت الطلب بالتقريب. الدعم بيقدر يشوف سبب القرار. متبعتش رقم المشتري ولا عنوانه.",
        "## اشتريت من لينكي",
        "الطلب بيمشي، بس بيتعلّم عليه عشان شخص يراجعه. مفيش مصادرة تلقائية. نفس الكلام لو في طلبات كتير من نفس الرقم أو العنوان.",
      ),
      md(
        "## The usual reasons",
        "- **The buyer declined.** Without their agreement there is no visitor id, so no seller earns a share. That is their right, and nobody should push them.\n- **They changed device or browser.** They opened the link on a phone and ordered from a laptop.\n- **The link was for another product.** A product link covers that product only. The link of your whole store covers every product that is in it.\n- **You removed the product** from your store before the order.\n- **More than " + days + " days passed** since they last opened your link.",
        "## What can I do?",
        "[Write to us](/contact) with the product name and roughly when the order was placed. Support can see why the decision was made. Please do not send the buyer's phone or address.",
        "## I bought through my own link",
        "The order goes ahead, but it is flagged for a person to review. Nothing is confiscated automatically. The same applies when many orders come from one phone or address.",
      ),
    ),
  },
  {
    slug: "refer-a-customer", topic: "selling",
    q: L("أرشّح زبون لخدمة إزاي؟", "How do I refer a customer to a service?"),
    a: L(
      "خد موافقة الشخص الأول إن حد يكلمه. بعدها اختار نشاط بيقبل ترشيحات، واكتب اسمه ورقمه ومحتاج إيه. المبلغ الثابت بيتسجل على الترشيح وقت ما تبعته، ومبيتحسبش إلا لو النشاط أكّد إن الشغل تم. مفيش نصيب على الترشيح نفسه. ولازم يبقى عندك محل بيّاع الأول.",
      "First get the person's agreement to be contacted. Then choose a business that accepts referrals and enter their name, phone and what they need. The fixed fee is recorded when you send it, and it counts only if the business confirms the job. There is nothing to earn for sending a name alone. You need a seller store first.",
    ),
    body: L(
      md(
        "## الترشيح بيمشي إزاي؟",
        "1. **اتبعت:** وصل للنشاط.\n2. **اتكلموا:** النشاط تواصل مع الشخص.\n3. **اتأكد:** الشغل تم والمبلغ اتحسب.\n4. **اترفض:** ولازم النشاط يكتب السبب.",
        "## مش موافق على الرفض؟",
        "اعمل اعتراض واكتب اللي عندك. موظف من عندنا بيقراه ويقرر. جهّز دليل بسيط، زي تاريخ المكالمة أو رسالة اتفاق، من غير ما تنشر كلام خاص.",
        "## الموافقة مش شكليات",
        "إنت بتدّي رقم إنسان لحد تاني. اسأله بوضوح: «تحب المركز ده يكلمك بخصوص الكورس؟». لو قال لأ أو سكت، يبقى لأ. ومتبعتش بيانات طبية ولا تفاصيل حساسة في خانة الاحتياج.",
        "المبلغ بيختلف من نشاط للتاني، وفي أنشطة مبتقبلش ترشيحات أصلًا. التفاصيل في [صفحة الوسيط](/connectors).",
      ),
      md(
        "## What happens to a referral?",
        "1. **Sent:** the business has it.\n2. **Contacted:** they have spoken to the person.\n3. **Confirmed:** the job went ahead and the fee counts.\n4. **Declined:** the business has to give a reason.",
        "## Don't agree with a decline?",
        "Open a dispute and explain. A member of our team reads it and decides. Keep simple evidence, such as the date of a call or a message where it was agreed, without publishing anybody's private conversation.",
        "## Consent is not a formality",
        "You are handing one person's number to another. Ask plainly: “Would you like this centre to call you about the course?” If they say no, or say nothing, the answer is no. Never put medical information or sensitive details in the description of what they need.",
        "The fee differs from one business to another, and some do not take referrals at all. See the [connectors page](/connectors).",
      ),
    ),
  },
  /* ---------- shops ---------- */
  {
    slug: "open-your-shop", topic: "shops",
    q: L("أسجّل محلي إزاي؟ ومحتاج إيه؟", "How do I register my shop, and what do I need?"),
    a: L(
      "قدّم طلب فيه اسم المحل وتعريفه بالعربي والإنجليزي، ونشاطه، ورقمه، ومكانه، وسياسة المرتجع. حد من الإدارة بيراجع الطلب قبل ما المحل يظهر. كل منتج كمان بيتراجع قبل ما ينزل، فجهّز بضاعتك قبل أول ليلة بيوم أو أكتر. ولو نشاطك عيادة، هتنزّل مواعيد بس.",
      "Send an application with the shop's name and description in Arabic and English, its trade, phone, location and return policy. A person on our side reviews it before the shop appears. Every product is reviewed before going live as well, so prepare your listings a day or more before your first night.",
    ),
    body: L(
      md(
        "## بعد الموافقة",
        "1. ضيف منتجات بصور حقيقية وأسعار ومخزون.\n2. اختار نظام البيّاعين لكل منتج: فرق سعر أو عمولة.\n3. ارسم نطاق توصيل واحد على الأقل. من غيره محدش هيقدر يأكد طلب.\n4. ضيف الطيّارين والموظفين. لازم يبقى عندهم حساب، والطيّار رقمه متأكد.\n5. جدول أول عرض ليلي.",
        "## البضاعة كتير",
        "ارفع ملف CSV لحد ١٠٠٠ صف في المرة. جرّبه كاختبار الأول. لو في صف غلط، مفيش حاجة بتتحفظ، وبنقول لك رقم الصف والعمود والسبب.",
        "## العيادات",
        "العيادات بتنزّل مواعيد بس. لا أدوية ولا منتجات ولا وعود بنتيجة علاج.",
        "## إيه اللي ممنوع؟",
        "البضاعة الممنوعة بتتشال، والمحل ممكن يتوقف. القايمة في [صفحة الأمان](/trust). وتراخيص نشاطك ومواعيد شغلك مسؤوليتك إنت.",
      ),
      md(
        "## Once you are approved",
        "1. Add products with real photos, prices and stock.\n2. Choose how sellers earn on each one: margin or commission.\n3. Draw at least one delivery zone. Without it nobody can confirm an order.\n4. Add riders and staff. They need accounts, and a rider's phone must be verified.\n5. Schedule your first night offer.",
        "## A large catalogue",
        "Upload a CSV with up to 1,000 rows at a time, and try it as a test run first. If any row is wrong, nothing is saved, and you are told the row, the column and the reason.",
        "## Clinics",
        "Clinics can list appointments only. No medicines, no products and no promises about treatment.",
        "## What is not allowed?",
        "Prohibited goods are taken down and the shop may be suspended. The list is on the [trust page](/trust). Licences for your trade and your working hours remain your own responsibility.",
      ),
    ),
  },
  {
    slug: "night-offers", topic: "shops",
    q: L("أعمل عرض ليلي إزاي؟ ولما يخلص بيحصل إيه؟", "How do I run a night offer, and what happens when it ends?"),
    a: L(
      "اختار المنتج، وسعر أقل من العادي، وساعة البداية والنهاية، والأيام. العرض ممكن يعدّي نص الليل، زي ٩ لـ ٢ الصبح. لما يخلص، السعر بيرجع لوحده، لكن المنتج بيفضل معروض للبيع. لو عايز توقف الطلبات نفسها، اقفل المحل من لوحتك، وهيفضل مقفول لحد ما تفتحه بنفسك، أو أرشف المنتج.",
      "Choose a product, a price below the normal one, a start and end time, and the days. An offer can run past midnight, for example from nine until two. When it ends the price goes back by itself, but the product stays on sale. To stop orders altogether, archive the product, or close the shop from your desk. It stays closed until you open it again.",
    ),
    body: L(
      md(
        "## قبل ما تجدول",
        "- احسب اللي هيفضل بعد نصيب المنصة ونصيب البيّاع على **سعر الليل**.\n- اتأكد إن المخزون على الموقع زي الرف.\n- اتفق مين هيأكد الطلبات طول ساعات العرض.",
        "## الأيام بتتحسب إزاي؟",
        "بيوم البداية. عرض الخميس من ٩ لـ ٢ الصبح بيفضل عرض الخميس حتى بعد ما بقينا الجمعة. وكل المواعيد بتوقيت القاهرة وعلى ساعة السيرفر، مش ساعة موبايل المشتري.",
        "## أوقفه بدري؟",
        "وقّف العرض وهيختفي سعر الليل. وتقدر ترجّعه بضغطة وقت ما تحب. الطلبات اللي اتعملت قبلها بتفضل بسعرها.",
        "## أكتر من عرض على نفس المنتج",
        "لو اتنين شغالين مع بعض، المشتري بياخد الأقل.",
        "خطط جاهزة حسب نشاطك في [صفحات الأنشطة](/for/retail)، وتجهيزات أول مرة في [أول ليلة بيع](/blog/first-night).",
      ),
      md(
        "## Before you schedule",
        "- Work out what is left after the platform fee and any seller share, on the **night price**.\n- Check that the stock online matches the shelf.\n- Decide who will confirm orders for the whole window.",
        "## How are days counted?",
        "By the day the night begins. Thursday's offer from nine until two still belongs to Thursday after the calendar says Friday. All times are Cairo time on our server's clock, not the buyer's phone.",
        "## Can I stop early?",
        "Pause the offer and the night price disappears. One press starts it again whenever you like. Orders already placed keep their price.",
        "## Two offers on one product",
        "If both are live, the buyer gets the lower one.",
        "You can find ready plans by trade, starting with [retail](/for/retail), and a first-time checklist in [your first night of selling](/blog/first-night).",
      ),
    ),
  },
  {
    slug: "delivery-zones-and-riders", topic: "shops",
    q: L("أظبط التوصيل والطيّارين إزاي؟", "How do I set up delivery zones and riders?"),
    a: L(
      "النطاق عبارة عن مركز ونص قطر وسعر توصيل وحد أدنى للطلب. تقدر تعمل كذا نطاق، والمشتري بياخد أرخص واحد طلبه يغطيه. الطيّار بتضيفه برقمه بعد ما يعمل حساب ويأكد الرقم، وبعدها تعيّنه على الطلب من أول ما تأكده. وابدأ بدايرة صغيرة قريبة من المحل.",
      "A zone is a centre, a radius, a delivery fee and a minimum order. You can create several, and the buyer gets the cheapest one their order qualifies for. Add a rider by phone number after they have an account and have verified it, then assign them to an order any time after you confirm it.",
    ),
    body: L(
      md(
        "## نصايح للنطاقات",
        "- ابدأ بدايرة صغيرة وزوّد حلقة كل مرة.\n- نص القطر خط مستقيم، فسيب مساحة للشوارع اللي بتلف.\n- على الموقع بنقيس لنص المنطقة اللي المشتري اختارها، مش لباب البيت.",
        "## يوم الطيّار",
        "1. بيشوف التوصيلات المتعيّنة عليه وعنوان كل واحدة والمبلغ المطلوب.\n2. لما يبدأ، المشتري يظهر له كود الاستلام.\n3. على الباب بياخد الكود ويكتبه، والطلب يبقى «وصل».\n4. لو معرفش يسلّم، يسجّل إن التوصيل ما كملش ويكتب ملاحظة.",
        "## الكاش",
        "كاش الطلب بيتسجل على الطيّار المتعيّن. عدّوه سوا آخر الليل. سعر التوصيل بيتسجل للطيّار، ولو مفيش طيّار متعيّن بيفضل ليك.",
        "## المكان",
        "بنقبل مكان الطيّار وقت التوصيلة الشغالة بس. لو بتوصّل من غير طيّار على السيستم، تقدر تنقل حالة الطلب بنفسك. مثال محسوب في [التوصيل جوه الحي](/blog/neighbourhood-delivery).",
      ),
      md(
        "## Tips for zones",
        "- Start with a small circle and add one ring at a time.\n- A radius is a straight line, so leave room for streets that wander.\n- On the website, distance is measured to the centre of the area the buyer picked, not to their door.",
        "## A rider's evening",
        "1. They see the deliveries assigned to them, each address and the amount to collect.\n2. When they set off, the buyer sees a delivery code.\n3. At the door they enter the code and the order becomes delivered.\n4. If they cannot hand it over, they record a failed delivery with a note.",
        "## Cash",
        "Cash is recorded against the assigned rider, so count it together at the end of the night. The delivery fee is recorded for the rider as well. With no rider assigned, it stays with you.",
        "## Location",
        "We accept a rider's position only during an active delivery. If you deliver without a rider on the system, you can move the order along yourself. There is a worked example in [neighbourhood delivery](/blog/neighbourhood-delivery).",
      ),
    ),
  },
  /* ---------- money ---------- */
  {
    slug: "connect-your-system", topic: "shops",
    q: L("أوصّل سيستم المحل بتاعي إزاي؟", "How do I connect my shop's own system?"),
    a: L(
      "من إعدادات المحل ضيف عنوان يستقبل إشعارات. كل ما طلب يتحرك هنبعت له رسالة JSON موقّعة، والسيستم بتاعك يتأكد من التوقيع قبل ما يصدّقها. للمنتجات، تقدر ترفع ملف CSV وتعيد رفعه، والأكواد الموجودة بتتحدّث.",
      "In the shop's settings, add an address that receives notices. Each time an order moves we send it a signed JSON message, and your system checks the signature before it trusts it. For products you can upload a CSV file, and upload it again: known codes are updated.",
    ),
    body: L(
      md(
        "## ضيف العنوان",
        "1. من لوحة المحل افتح الإعدادات، وبعدها الإشعارات للسيستم.\n2. اكتب عنوان بيبدأ بـ https، واحفظ. هتوصلك أحداث: طلب جديد، اتأكد، اتسلّم، اتلغى، ورجع.\n3. انسخ السر واحفظه. هو اللي بتتأكد بيه إن الرسالة مننا.",
        "## شكل الرسالة",
        "```json\n{\n  \"event\": \"order.confirmed\",\n  \"at\": \"2026-01-01T21:05:00.000Z\",\n  \"order\": {\n    \"id\": \"…\",\n    \"code\": \"…\",\n    \"status\": \"confirmed\",\n    \"buyerTotal\": 25000,\n    \"merchantNet\": 23000,\n    \"items\": [\n      {\n        \"sku\": \"…\",\n        \"qty\": 1\n      }\n    ]\n  }\n}\n```",
        "المبالغ بالقرش. بيانات المشتري مش في الرسالة، وبتشوفها من لوحة المحل بس.",
        "## اتأكد من التوقيع",
        "كل رسالة معاها `after9-signature` بالشكل ده: `t=الوقت,v1=التوقيع`. احسب HMAC-SHA256 بالسر على الوقت، وبعده نقطة، وبعدها نص الرسالة زي ما وصل. لو الناتج مش زي `v1`، ارفضها. وارفض كمان أي رسالة وقتها أقدم من خمس دقايق.",
        "## لو السيستم وقع",
        "رد بأي رقم من ٢٠٠ لـ ٢٩٩ معناه إنك استلمت. غير كده بنعيد المحاولة، والمسافة بين المحاولات بتكبر. ممكن نفس الرسالة توصل مرتين، فخلّي السيستم يتجاهل المكرر.",
      ),
      md(
        "## Add the address",
        "1. In the shop desk open Settings, then notices to your system.\n2. Write an address that begins with https and save. You are told when an order is new, confirmed, delivered, cancelled or returned.\n3. Copy the secret and keep it. It is how you know a message is from us.",
        "## What a message looks like",
        "```json\n{\n  \"event\": \"order.confirmed\",\n  \"at\": \"2026-01-01T21:05:00.000Z\",\n  \"order\": {\n    \"id\": \"…\",\n    \"code\": \"…\",\n    \"status\": \"confirmed\",\n    \"buyerTotal\": 25000,\n    \"merchantNet\": 23000,\n    \"items\": [\n      {\n        \"sku\": \"…\",\n        \"qty\": 1\n      }\n    ]\n  }\n}\n```",
        "Amounts are in piastres. The buyer's details are not in the message; you see them in the shop desk only.",
        "## Check the signature",
        "Every message carries `after9-signature`, written as `t=time,v1=signature`. With your secret, compute an HMAC-SHA256 over the time, a full stop, and the body exactly as it arrived. If the result differs from `v1`, refuse the message. Refuse messages whose time is more than five minutes old too.",
        "## If your system is down",
        "An answer from 200 to 299 means you received it. Anything else is tried again, with longer and longer waits. The same message can arrive twice, so ignore repeats.",
      ),
    ),
  },
  {
    slug: "platform-fee", topic: "money",
    q: L("المنصة بتاخد كام؟ ومين اللي بيدفع؟", "What does the platform charge, and who pays it?"),
    a: L(
      `بناخد ${ar(fee)}٪ من سعر المحل، والمحل هو اللي بيدفعها، وبتتحسب لما الطلب يتسلّم. مفيش اشتراك ولا رسوم دخول للتاجر ولا للبيّاع. فرق البيّاع والتوصيل برّه الحسبة دي. ولو حاجة رجعت، نصيب المنصة عليها بيرجع معاها. يعني اللي لسه مبيعش مبيدفعش حاجة.`,
      `We take ${fee}% of the shop price. The shop pays it, and it is charged when an order is delivered. There is no subscription and no joining fee for shops or sellers. The seller's margin and the delivery fee are not part of the calculation. When an item is returned, the fee on that item is reversed too.`,
    ),
    body: L(
      md(
        "## مثال",
        `منتج سعر المحل فيه ٢٠٠ جنيه، والبيّاع مزوّد ٣٠، والتوصيل ٢٥:`,
        `| البند | جنيه |\n|---|---|\n| المشتري يدفع | ٢٥٥ |\n| نصيب المنصة | ${ar(feeOf(200))} |\n| المحل | ${ar(200 - feeOf(200))} |\n| البيّاع | ٣٠ |\n| التوصيل | ٢٥ |`,
        "## عندي كوبون خصم",
        "الكوبون على حساب المحل. نصيب البيّاع ونصيب المنصة بيتحسبوا على السعر قبل الكوبون، فاحسبها قبل ما تنزّل خصم كبير. لو الخصم أكبر من اللي يفضل لك بعد الرسوم، بيتقلّل لوحده.",
        "## وعرض الليل؟",
        "مختلف عن الكوبون. سعر الليل بيبقى هو سعر المحل طول العرض، والنسبة بتتحسب عليه.",
        "## النسبة ممكن تتغير؟",
        "لو اتغيرت في يوم، الطلبات القديمة بتفضل بالنسبة اللي كانت وقتها. جرّب أرقامك في [صفحة الأسعار](/pricing).",
      ),
      md(
        "## An example",
        "A product at EGP 200 from the shop, a seller's margin of 30 and delivery at 25:",
        `| Part | EGP |\n|---|---|\n| Buyer pays | 255 |\n| Platform | ${feeOf(200)} |\n| Shop | ${200 - feeOf(200)} |\n| Seller | 30 |\n| Delivery | 25 |`,
        "## What about coupons?",
        "The shop funds its own coupons. The seller's share and the platform fee are worked out on the price before the coupon, so do the sums before offering a large one. If the discount is larger than what is left for you after the fees, it is cut back by itself.",
        "## And night offers?",
        "Those are different. During the offer, the night price is the shop price, and the percentage is taken from it.",
        "## Can the rate change?",
        "If it ever does, earlier orders keep the rate they were placed under. Try your own figures on the [pricing page](/pricing).",
      ),
    ),
  },
  {
    slug: "when-do-i-get-paid", topic: "money",
    q: L("نصيبي بينزل إمتى؟ وأسحبه إزاي؟", "When is my share ready, and how do I withdraw it?"),
    a: L(
      "نصيبك بيتسجل «معلّق» من أول الطلب. لما الطلب يتسلّم ومدة المرتجع تعدّي، يبقى جاهز للسحب. ضيف طريقة استلام: محفظة أو إنستاباي أو حساب بنكي، واطلب السحب. السحب بياخد كل الجاهز مرة واحدة، والتحويل بيعمله ويسجله موظف مالي. وبتلاقي رقم المرجع عندك.",
      "Your share is recorded as pending as soon as the order is placed. Once it is delivered and the return window has closed, it is ready to withdraw. Add a mobile wallet, InstaPay or bank account and make a request. A withdrawal takes everything that is ready, and a person in finance makes the transfer and records it.",
    ),
    body: L(
      md(
        "## حالات نصيبك",
        "- **معلّق:** الطلب لسه ماشي أو مدة المرتجع مفتوحة.\n- **جاهز:** تقدر تطلبه.\n- **اتدفع:** اتحوّل ومعاه رقم مرجع.\n- **اتلغى:** الطلب اتلغى أو رجع.",
        "## ليه أستنى؟",
        `عشان محدش ياخد فلوس على حاجة ممكن ترجع. المدة المعتادة ${ar(back)} يوم من التسليم، والمدة المكتوبة في سياسة المحل وقت الطلب هي اللي بتتحسب.`,
        "## جزء من الطلب رجع",
        "بيتخصم نصيب القطع اللي رجعت بس. الباقي بيبقى جاهز لما المدة تعدّي.",
        "## طلب السحب اترفض",
        "المبلغ بيرجع «جاهز» وتقدر تطلبه تاني. راجع رقم المحفظة أو الحساب الأول.",
        "## أنا محل",
        "رصيدك المتاح هو نصيبك ناقص الكاش اللي معاك أصلًا، وناقص الطلبات المدفوعة أونلاين اللي مدة مرتجعها لسه مفتوحة. صاحب المحل بس هو اللي يقدر يطلب السحب.",
        "وأي ضرايب على دخلك مسؤوليتك، فاسأل محاسب.",
      ),
      md(
        "## What each state means",
        "- **Pending:** the order is in progress or the return window is open.\n- **Ready:** you can request it.\n- **Paid:** it was transferred, with a reference number.\n- **Reversed:** the order was cancelled or came back.",
        "## Why the wait?",
        `So that nobody is paid for something that may still be returned. The usual window is ${back} days from delivery, and the shop's policy at the time of the order is the one that counts.`,
        "## Part of the order came back",
        "Only the share on the returned items is taken off. The rest becomes ready when the window closes.",
        "## My withdrawal was rejected",
        "The amount goes back to ready and you can ask again. Check the wallet or account number first.",
        "## I run a shop",
        "Your available balance is what you are owed, less cash you already hold and online orders still inside their return window. Only the shop's owner can request it.",
        "Any tax on what you earn is your responsibility, so ask an accountant.",
      ),
    ),
  },
  /* ---------- account ---------- */
  {
    slug: "who-sees-my-details", topic: "account",
    q: L("مين بيشوف رقمي وعنواني؟", "Who can see my phone and address?"),
    a: L(
      "المحل اللي هيبعت لك والطيّار المتعيّن بيشوفوا اسمك ورقمك وعنوانك عشان الطلب يوصل. البيّاع اللي جبت اللينك منه بيشوف اسمك الأول وحالة الطلب ونصيبه، من غير رقم ولا عنوان. وفريق الدعم بيرجع للطلب لما يبقى في مشكلة محتاجة حل. ومحدش فيهم بيشوف باسوردك.",
      "The shop supplying your order and the rider assigned to it see your name, phone and address so it can reach you. The seller whose link you used sees your first name, the order's status and their share, never your phone or address. Support staff look at an order when there is a problem to solve.",
    ),
    body: L(
      md(
        "## وصفحة التتبع؟",
        "بتوري الاسم الأول والمنطقة والمحتويات والحالة، من غير رقم الموبايل ولا العنوان بالتفصيل. أي حد معاه اللينك يقدر يفتحها، فخلّيه معاك.",
        "## الكوكيز",
        `لو وافقت، بنحط رقم عشوائي على جهازك عشان نعرف إنك جيت من لينك بيّاع. البيّاع بيتحسب له الطلب خلال ${ar(days)} أيام، والرقم نفسه بيفضل على الجهاز لحد ٣٠ يوم. لو اخترت «الضروري بس»، مفيش رقم بيتحط ومفيش بيّاع بيتحسب له الطلب. تقدر تغيّر رأيك من تفضيلات الموقع.`,
        "## حد استعمل رقمي غلط",
        "المحل والطيّار مسموح لهم يستعملوه للطلب بس. لو حد كلمك لحاجة تانية أو ضايقك، [بلّغنا](/contact) واكتب كود الطلب.",
        "التفاصيل كاملة في [سياسة الخصوصية](/privacy).",
      ),
      md(
        "## What does the tracking page show?",
        "Your first name, area, items and status, but not your phone number or full address. Anyone with the link can open it, so keep it to yourself.",
        "## Cookies",
        `If you agree, we put a random id on your device so we can tell that you came from a seller's link. The seller can be credited for ${days} days, and the id itself stays for up to 30 days. If you choose “Essentials only”, no id is created and no seller is credited. You can change your mind in the site preferences.`,
        "## Someone misused my number",
        "The shop and the rider may use it for the order and nothing else. If anyone contacts you for another reason or bothers you, [tell us](/contact) and include the order code.",
        "The full details are in the [privacy policy](/privacy).",
      ),
    ),
  },
  {
    slug: "delete-my-account", topic: "account",
    q: L("أمسح حسابي إزاي؟ وإيه اللي بيفضل؟", "How do I delete my account, and what stays?"),
    a: L(
      "خلّص أو الغي طلباتك المفتوحة، واسحب أي رصيد جاهز، وبعدها اطلب المسح من حسابك وأكّده. بنشيل اسمك وإيميلك ورقمك وعناوينك المحفوظة وكلمة السر، وبتخرج من كل الأجهزة. سجل الطلبات والحسابات بيفضل من غير عنوانك لأن الحسابات لازم تفضل مظبوطة. والمسح مبيترجعش.",
      "Finish or cancel any open orders, withdraw whatever is ready, then ask for deletion from your account and confirm it. We remove your name, email, phone, saved addresses and password, and sign you out everywhere. Order and accounting records stay, without your address, because the books still have to add up.",
    ),
    body: L(
      md(
        "## قبل ما تمسح",
        "- **اسحب رصيدك.** بعد المسح مش هتقدر تدخل تطلبه.\n- **لو عندك محل بيع**، هيتقفل، ولينكاته مش هتجيب لك نصيب تاني.\n- **لو إنت صاحب محل متسجل**، المحل بيتوقف ومنتجاته بتختفي. طلباته المفتوحة لازم تخلص الأول.\n- **احفظ أي فاتورة أو بيانات محتاجها.** المسح مبيترجعش.",
        "## إيه اللي بيفضل؟",
        "- الطلب ومبلغه ومنتجاته، ومعاهم المدينة والمنطقة بس.\n- القيود المحاسبية والتحويلات.\n- تقييماتك المنشورة، من غير اسمك.\n- الحجوزات والترشيحات ورسايل نموذج التواصل وطريقة استلام فلوسك. دي مبتتمسحش لوحدها، فاطلب مسحها في رسالة وهنراجعها.",
        "## الطلب من غير حساب",
        "لو طلبت كضيف، مفيش حساب يتمسح. [كلّمنا](/contact) ومعاك كود الطلب، وهنراجع طلبك.",
        "## مش عارف تدخل؟",
        "ابعت من نفس الإيميل أو الرقم المتسجل، وهنتأكد إنك صاحب الحساب قبل أي خطوة. النص الكامل في [صفحة حذف الحساب](/delete-account).",
      ),
      md(
        "## Before you delete",
        "- **Withdraw your balance.** You will not be able to sign in and request it later.\n- **If you have a seller store**, it closes and its links stop earning for you.\n- **If you own a registered shop**, it is suspended and its products disappear. Its open orders must be finished first.\n- **Save anything you need.** Deletion cannot be undone.",
        "## What stays?",
        "- The order, its amount and items, with only the city and area.\n- Accounting entries and transfers.\n- Reviews you published, without your name.\n- Bookings, referrals, contact form messages and payout details. These are not erased automatically, so ask for them in a message and we will review it.",
        "## I ordered without an account",
        "A guest order has no account to delete. [Contact us](/contact) with the order code and we will review your request.",
        "## Can't sign in?",
        "Write from the registered email or phone, and we will check that the account is yours before doing anything. The full text is on the [account deletion page](/delete-account).",
      ),
    ),
  },
];
