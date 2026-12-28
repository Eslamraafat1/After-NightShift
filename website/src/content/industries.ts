import { brand } from "@/config/brand";
import { L, type Both } from "./pick";

export type IndustrySlug = "retail" | "restaurants" | "cafes" | "fashion" | "gyms" | "clinics" | "training" | "gaming";
export interface Industry {
  slug: IndustrySlug; name: Both; title: Both; answer: Both; image: string;
  category: "home" | "meals" | "coffee" | "fashion" | "fitness" | "clinics" | "courses" | "games";
  /** Example offers and prices, in Cairo time. */
  offers: { name: Both; text: Both; hours: string; price: Both }[];
  packages: { name: Both; text: Both }[];
  /** Day 1 to day 7. */
  week: Both[];
  avoid: Both[];
  faq: { q: Both; a: Both }[];
}

export const industries: Industry[] = [
  {
    slug: "retail", image: "industries/retail", category: "home",
    name: L("محلات الأدوات المنزلية", "Homeware shops"),
    title: L("البيت بيفتكر اللي ناقصه بعد ما تقفل.", "Homes notice what is missing after you close."),
    answer: L(
      "محل الأدوات المنزلية يبيع بعد ٩ لو نزّل حاجات صغيرة الناس بتحتاجها في لحظتها: لمبة، مشترك، صينية للضيوف. ابدأ بخمس منتجات مخزونها مضبوط، وعرض ليلي واحد، ودايرة توصيل قريبة. والحاجات الكبيرة سيبها تتطلب بالليل وتوصل الصبح. وخلّي حد مسؤول يأكد الطلبات طول العرض.",
      "A homeware shop can sell after nine by offering the small things people need at that moment: a bulb, an extension lead, a tray for guests. Begin with five products whose stock you trust, one night offer and a tight delivery circle. Let bulky items be ordered at night and delivered in the morning.",
    ),
    offers: [
      { name: L("نور الليلة", "Tonight's light"), text: L("أباجورة قراية بسعر أقل للي بيذاكر أو بيشتغل متأخر.", "A reading lamp at a lower price for people studying or working late."), hours: "21:00-00:00", price: L("مثال: ٣٦٠ بدل ٤٢٠ جنيه", "Example: EGP 360 instead of 420") },
      { name: L("الضيوف على السلم", "Guests on the stairs"), text: L("طقم ٦ كوبايات شاي، والتجهيز قبل أي طلب تاني.", "A set of six tea glasses, packed ahead of everything else."), hours: "20:30-23:00", price: L("مثال: ١٤٥ بدل ١٦٥ جنيه", "Example: EGP 145 instead of 165") },
      { name: L("اطلب بالليل، يوصل الصبح", "Order tonight, delivered tomorrow"), text: L("سبت غسيل أو حلة كبيرة: السعر الليلة والتوصيل بكرة. اكتب ميعاد التوصيل في وصف المنتج.", "A laundry basket or a large pot: tonight's price, tomorrow's delivery. State the delivery time in the product description."), hours: "22:00-02:00", price: L("مثال: ١٩٥ بدل ٢٣٠ جنيه", "Example: EGP 195 instead of 230") },
    ],
    packages: [
      { name: L("ركن الشاي", "The tea corner"), text: L("صينية خشب وست كوبايات وبرطمان سكر، في كرتونة واحدة مبطّنة.", "A wooden tray, six glasses and a sugar jar in one padded box.") },
      { name: L("أول ليلة في الشقة", "First night in the flat"), text: L("مشترك ولمبة سهّاري وسبت غسيل للي لسه ناقل.", "An extension lead, a night light and a laundry basket for people who have just moved.") },
      { name: L("هدية جاهزة", "A gift, ready"), text: L("أباجورة متغلّفة وكارت فاضي، والسعر مش مكتوب جوه.", "A wrapped lamp with a blank card and no price inside.") },
    ],
    week: [
      L("يوم ١: عدّ خمس منتجات وصوّرهم.", "Day 1: count and photograph five products."), L("يوم ٢: ارفعهم للمراجعة بمقاساتهم.", "Day 2: submit them for review, with sizes."), L("يوم ٣: ارسم دايرة ٢ كم وحدد التوصيل.", "Day 3: draw a 2 km circle and set the fee."), L("يوم ٤: جرّب طلب من حد تعرفه.", "Day 4: run a test order with someone you know."),
      L("يوم ٥: شغّل أول عرض تلات ساعات.", "Day 5: run your first three-hour offer."), L("يوم ٦: كلّم بيّاعين اتنين وافهم أسئلتهم.", "Day 6: talk to two sellers and listen to their questions."), L("يوم ٧: راجع اللي فضل بعد كل المصاريف.", "Day 7: review what was left after every cost."),
    ],
    avoid: [L("زجاج من غير تغليف مجرّب.", "Glass without packing you have tested."), L("تنزيل المخزن كله من أول ليلة.", "Listing the whole stockroom on night one."), L("سعر «قبل الخصم» عمره ما اتباع بيه.", "A “before” price nobody ever paid.")],
    faq: [
      { q: L("لازم حد يقف في المحل بالليل؟", "Does someone have to stay in the shop?"), a: L("لازم حد يأكد الطلبات ويجهّزها طول ساعات العرض. ممكن من المحل أو من مخزن قريب.", "Someone has to confirm and pack while the offer runs. They can do it from the shop or a stockroom nearby.") },
      { q: L("والحاجة اللي توصل مكسورة؟", "What if something arrives broken?"), a: L("صوّر كل كرتونة قبل ما تطلع، واكتب في سياستك إن المكسور بيتبدّل أو بيرجع تمنه.", "Photograph each box before it leaves, and say in your policy that broken items are replaced or refunded.") },
      { q: L("البيّاعين هيغيّروا أسعاري؟", "Will sellers change my prices?"), a: L("سعرك ليك زي ما هو. لو اخترت نظام فرق السعر، البيّاع بيزوّد فوقه لحد السقف اللي إنت حددته. لو عايز سعر واحد للكل، اختار العمولة.", "Your price stays yours. On margin terms, a seller adds on top up to the limit you set. If you want one price everywhere, choose commission.") },
    ],
  },
  {
    slug: "restaurants", image: "industries/restaurants", category: "meals",
    name: L("المطاعم", "Restaurants"),
    title: L("الصالة قفلت. المطبخ لسه سخن.", "The dining room is closed. The kitchen is still warm."),
    answer: L(
      "المطعم يكمّل بيع بعد ٩ بمنيو قصير بيستحمل الطريق: صواني عائلية بدل أطباق فردية، ودايرة توصيل بعشر دقايق، وآخر طلب بميعاد معلن. ثبّت سعرك واختار نظام العمولة للبيّاعين، وراجع تراخيصك ومواعيد التشغيل المسموحة لك قبل ما تبدأ. وجرّب بعدد طلبات محدود أول ليلة.",
      "A restaurant can keep selling after nine with a short menu that travels well: family trays instead of single plates, a ten-minute delivery circle and an announced last order. Keep one price and choose commission for sellers. Before you begin, check your licences and the hours you are allowed to operate.",
    ),
    offers: [
      { name: L("عشا الأربعة", "Dinner for four"), text: L("صينية كشري عائلي بسعر الليل، بطبق وملعقة لكل واحد.", "A family koshary tray at the night price, with a plate and spoon for each person."), hours: "21:00-23:30", price: L("مثال: ١٦٥ بدل ١٨٥ جنيه", "Example: EGP 165 instead of 185") },
      { name: L("حواوشي آخر السهرة", "Late hawawshi"), text: L("أربع قطع بيدخلوا الفرن مع الطلب، مش قبله.", "Four pieces that go into the oven when ordered, not before."), hours: "22:30-01:00", price: L("مثال: ١٩٥ بدل ٢٢٠ جنيه", "Example: EGP 195 instead of 220") },
      { name: L("فطار بكرة", "Tomorrow's breakfast"), text: L("بوكس فطار يتطلب بالليل ويتسلّم الصبح في الموعد المكتوب في الوصف.", "A breakfast box ordered at night and delivered in the morning at the time given in the description."), hours: "21:00-02:00", price: L("مثال: ١٤٠ بدل ١٥٥ جنيه", "Example: EGP 140 instead of 155") },
    ],
    packages: [
      { name: L("سفرة الجمعة", "Friday table"), text: L("صينية رئيسية وسلطات ورز بلبن لأربعة، بطلب من بالليل.", "A main tray, salads and rice pudding for four, ordered the night before.") },
      { name: L("ليلة الماتش", "Match night"), text: L("حواوشي وسلطة ومناديل كفاية، وكله يتاكل باليد.", "Hawawshi, salad and enough napkins, all of it eaten by hand.") },
      { name: L("شفت الليل", "The night shift"), text: L("ست علب فردية بنفس الصنف لفريق أمن أو سنترال.", "Six individual boxes of one dish for a security team or call centre.") },
    ],
    week: [
      L("يوم ١: اختار خمس أصناف بتوصل زي ما طلعت.", "Day 1: choose five dishes that arrive as they left."), L("يوم ٢: لف بالعلبة ربع ساعة ودوقها.", "Day 2: ride a box around for fifteen minutes, then taste it."), L("يوم ٣: صوّر الكمية الحقيقية واكتب المكونات.", "Day 3: photograph the real portion and list ingredients."), L("يوم ٤: حدد النطاق والحد الأدنى وآخر طلب.", "Day 4: set the zone, minimum and last order."),
      L("يوم ٥: ليلة تجربة لعشر طلبات بحد أقصى.", "Day 5: a trial night, ten orders at most."), L("يوم ٦: ظبّط وقت التجهيز ومواعيد الدفعات.", "Day 6: adjust prep time and dispatch waves."), L("يوم ٧: شيل الصنف اللي عطّل الباقي.", "Day 7: drop the dish that slowed the rest."),
    ],
    avoid: [L("منيو كامل بطباخ واحد.", "A full menu with one cook."), L("وعد بدقايق إنت مش ضامنها.", "Promising minutes you cannot guarantee."), L("السكوت عن المكونات اللي بتعمل حساسية.", "Staying silent about ingredients people react to.")],
    faq: [
      { q: L("الأكل بيترجع؟", "Can food be returned?"), a: L("إنت بتحدد على كل صنف وتكتب سياستك بوضوح. الأغلب بيقبل بلاغ عن غلطة أو مشكلة عند الاستلام، مش تغيير رأي.", "You decide for each dish and state it clearly. A common approach is to accept reports of mistakes or problems on arrival, but not a change of mind.") },
      { q: L("أوقف الطلبات إزاي لو المطبخ اتزنق؟", "How do I stop orders when the kitchen is overwhelmed?"), a: L("اقفل المحل بزرار واحد من أول شاشة، وافتحه لما تفضى. وقف العرض لوحده بيرجّع السعر العادي بس، والصنف بيفضل يتطلب.", "Close the shop with one switch on the first screen, and open it when you have time. Pausing the offer only brings back the normal price, and people can still order.") },
      { q: L("أدّي البيّاع كام؟", "How much commission should I offer?"), a: L("احسب اللي بيفضل من الصينية بعد الخامات والتغليف ونصيب المنصة، واقسم منه. متبدأش من نسبة سمعتها.", "Work out what a tray leaves after ingredients, packing and the platform fee, then share part of that. Do not start from a rate you heard somewhere.") },
    ],
  },
  {
    slug: "cafes", image: "industries/cafes", category: "coffee",
    name: L("الكافيهات والبن", "Cafés and coffee"),
    title: L("الكراسي اتشالت. القهوة لسه مطلوبة.", "The chairs are up. The coffee is still wanted."),
    answer: L(
      "الكافيه يقدر يبيع بعد القفل لما ينقل القعدة للبيت: كيس بن مطحون الليلة، كنكة، فنجانين، وبسكوت. المشروب السخن بيبرد في الطريق، إنما العدة بتوصل سليمة. ابدأ بتلات منتجات وباكدج واحد، ونزّل كل درجة طحن كمنتج لوحده عشان محدش يحتاج يتصل بيك.",
      "A café can sell after closing by sending the café home: coffee ground tonight, a kanaka, two cups and biscuits. A hot drink cools on the way, but a kit arrives exactly as it left. Begin with three products and one package, and add each grind as an option of the product so nobody has to call.",
    ),
    offers: [
      { name: L("طحنة الليلة", "Ground tonight"), text: L("ربع كيلو بن تركي يتطحن بعد الطلب. وكل درجة طحن اختيار في نفس المنتج.", "A quarter kilo of Turkish blend, ground after the order. Each grind is an option of the same product."), hours: "21:00-00:30", price: L("مثال: ١٢٥ بدل ١٤٥ جنيه", "Example: EGP 125 instead of 145") },
      { name: L("ساقعة المذاكرة", "The study bottle"), text: L("إزازة كولد برو مبرّدة، عليها تاريخ التحضير وطريقة الحفظ.", "A chilled bottle of cold brew with its preparation date and storage note."), hours: "22:00-01:00", price: L("مثال: ٨٠ بدل ٩٥ جنيه", "Example: EGP 80 instead of 95") },
      { name: L("جوز فناجين", "Two cups"), text: L("للي كسر واحد الليلة ومحتاج جوز متشابه بكرة.", "For whoever broke one tonight and needs a matching pair tomorrow."), hours: "20:00-23:00", price: L("مثال: ١١٠ بدل ١٣٠ جنيه", "Example: EGP 110 instead of 130") },
    ],
    packages: [
      { name: L("القهوة في البيت", "The café at home"), text: L("بن وكنكة وفنجانين، وكارت بطريقتكم إنتم في الوش.", "Coffee, a kanaka and two cups, with a card explaining how you do it.") },
      { name: L("ليلة الامتحان", "Exam night"), text: L("بن فاتح وإزازة ساقعة وبسكوت تمر.", "Light roast, a cold bottle and date biscuits.") },
      { name: L("بلكونة العصر", "Balcony hour"), text: L("كركديه وبسكوت وفنجانين، للي مبيشربش قهوة.", "Hibiscus, biscuits and two cups, for people who do not drink coffee.") },
    ],
    week: [
      L("يوم ١: اختار نوعين بن بس.", "Day 1: choose only two coffees."), L("يوم ٢: اكتب كارت التحضير بلغة البيت.", "Day 2: write the brewing card in plain words."), L("يوم ٣: صوّر الباكدج مفتوح ومقفول.", "Day 3: photograph the kit open and closed."), L("يوم ٤: احسب مخزون الباكدج من أقل قطعة.", "Day 4: count kit stock by its scarcest item."),
      L("يوم ٥: عرض ساعتين للزباين الدايمين.", "Day 5: a two-hour offer for regulars."), L("يوم ٦: اسألهم الطحنة طلعت مظبوطة؟", "Day 6: ask them whether the grind was right."), L("يوم ٧: قارن الباكدج بالكيس لوحده.", "Day 7: compare the kit with the bag alone."),
    ],
    avoid: [L("توصيل كابتشينو لآخر الحي.", "Sending a cappuccino across the district."), L("كلام صحي عن القهوة أو الأعشاب.", "Health claims about coffee or herbs."), L("نص كيلو لحد طلب يجرّب.", "Half a kilo for someone who asked to try it.")],
    faq: [
      { q: L("البن المفتوح بيرجع؟", "Can opened coffee come back?"), a: L("اكتبها بوضوح. قاعدة معقولة إن المقفول يرجع، والمفتوح يرجع لو فيه عيب.", "Say so clearly. A sensible rule is that sealed bags can be returned, and opened ones only if there is a fault.") },
      { q: L("أبيع مشروبات سخنة؟", "Should I sell hot drinks?"), a: L("جرّبها في أول دايرة بس، وبكوباية بتقفل كويس. لو وصلت دافية مش سخنة، بيع العدة أحسن.", "Try it only in your nearest circle, in a cup that seals. If it arrives warm rather than hot, sell the kit instead.") },
      { q: L("البيّاعين هيفيدوني في إيه؟", "What can sellers do for a café?"), a: L("بيوصلوا لمكاتب وسكن طلبة إنت متعرفهمش، وبتدفع لهم بس على طلب اتسلّم ومدة مرتجعه خلصت.", "They reach offices and student flats you do not know, and they are paid only on orders that are delivered and past the return window.") },
    ],
  },
  {
    slug: "fashion", image: "industries/fashion", category: "fashion",
    name: L("محلات الملابس", "Clothing shops"),
    title: L("طقم بكرة بيتقرر الليلة.", "Tomorrow's outfit is decided tonight."),
    answer: L(
      "محل الملابس يبيع بالليل لما يجاوب على سؤال واحد: ألبس إيه بكرة؟ نزّل أطقم كاملة، بمقاسات بالسنتي وصور على جسم حقيقي، وسياسة تبديل واضحة. المقاس هو أكتر حاجة بتقلق المشتري، فخلّي إجابته قدامه قبل ما يسأل أو يقفل الصفحة. وابدأ بتلات أطقم بس.",
      "A clothing shop sells at night by answering one question: what do I wear tomorrow? List complete outfits with measurements in centimetres, photos on a real person and a clear exchange policy. Size is what makes people hesitate, so put the answer in front of them before they ask or close the page.",
    ),
    offers: [
      { name: L("قميص الاجتماع", "The meeting shirt"), text: L("قميص كتان واسع، يتطلب بالليل ويوصل في الموعد الصباحي المكتوب.", "A relaxed linen shirt, ordered at night and delivered in the stated morning slot."), hours: "21:00-00:00", price: L("مثال: ٣٩٥ بدل ٤٦٠ جنيه", "Example: EGP 395 instead of 460") },
      { name: L("بيجامة الويك إند", "Weekend pyjamas"), text: L("طقم قطن للخميس والجمعة بس. العرض بيفتح في الأيام دي لوحده.", "A cotton set, Thursdays and Fridays only. The offer opens by itself on those nights."), hours: "20:00-23:30", price: L("مثال: ٣٦٠ بدل ٤٢٠ جنيه", "Example: EGP 360 instead of 420") },
      { name: L("آخر المقاسات", "Last sizes"), text: L("تيشيرت قطن في المقاسات الباقية فعلًا، والعدد مضبوط على الرف.", "A cotton T-shirt in the sizes that are genuinely left, with stock that matches the rail."), hours: "22:00-01:00", price: L("مثال: ٢٣٠ بدل ٢٩٠ جنيه", "Example: EGP 230 instead of 290") },
    ],
    packages: [
      { name: L("طقم بكرة", "Tomorrow's outfit"), text: L("قميص وبنطلون وكوفية. الباكدج بياخد مقاس واحد من كل قطعة، فاعمل واحد لكل مقاس.", "Shirt, trousers and scarf. A package holds one size of each piece, so make one per size.") },
      { name: L("شنطة السفر", "The overnight bag"), text: L("تيشيرت وبيجامة وشرابات لليلة بره البيت.", "A T-shirt, pyjamas and socks for a night away.") },
      { name: L("أساسيات الشهر", "Monthly basics"), text: L("تيشيرتين وخمس أجواز شرابات بألوان محايدة.", "Two T-shirts and five pairs of socks in neutral colours.") },
    ],
    week: [
      L("يوم ١: قيس عشر قطع بالسنتي.", "Day 1: measure ten pieces in centimetres."), L("يوم ٢: صوّر كل قطعة وتيكتها.", "Day 2: photograph each piece and its label."), L("يوم ٣: اكتب سياسة التبديل في أربع سطور.", "Day 3: write a four-line exchange policy."), L("يوم ٤: ركّب تلات أطقم.", "Day 4: put three outfits together."),
      L("يوم ٥: افتح عرض واحد لتلات ساعات.", "Day 5: open one three-hour offer."), L("يوم ٦: اكتب كل سؤال اتسأل عن المقاس.", "Day 6: write down every question about size."), L("يوم ٧: ضيف الإجابات في الوصف.", "Day 7: add those answers to the descriptions."),
    ],
    avoid: [L("صور من براند تاني أو من النت.", "Photos from another brand or the internet."), L("«مقاس واحد يناسب الكل».", "“One size fits all”."), L("تقليد ماركات، حتى لو مكتوب «هاي كوبي».", "Imitation brands, even when labelled as copies.")],
    faq: [
      { q: L("مين يدفع مشوار التبديل؟", "Who pays for an exchange trip?"), a: L("إنت بتقرر وتكتبها. حل شائع: لو الغلط منك المشوار عليك، ولو المقاس مناسبش المشوار على المشتري.", "You decide and write it down. A common split: your mistake, your trip; wrong size, the buyer's trip.") },
      { q: L("البيّاع يصوّر القطعة عليه؟", "Can a seller photograph the clothes on themselves?"), a: L("آه لو معاه القطعة ووافقت. اتفقوا إن الصورة تبيّن اللون والقصة زي ما هم.", "Yes, if they have the piece and you agree. Settle that the photo shows the real colour and cut.") },
      { q: L("أنزّل كل الألوان؟", "Should I list every colour?"), a: L("نزّل اللي موجود بس، وكل لون ومقاس اختيار بمخزونه في نفس المنتج. اللي يخلص محدش يقدر يطلبه.", "List only what you have, with each colour and size as an option with its own stock. Nobody can order one that has run out.") },
    ],
  },
  {
    slug: "gyms", image: "industries/gyms", category: "fitness",
    name: L("الجيمات", "Gyms"),
    title: L("الصالة قفلت. الصالون فاضي.", "The gym is shut. The living room is free."),
    answer: L(
      "الجيم يقدر يكمّل بعد ٩ بحاجتين: أدوات تمرين للبيت توصل نفس الليلة، ومواعيد حصص يتحجز مكانها من الموبايل. ابدأ بأدوات صغيرة سهلة التوصيل، وحصة مسائية واحدة بعدد محدود. واتكلم عن التمرين نفسه، من غير وعود بوزن أو نتيجة أو علاج.",
      "A gym can carry on after nine in two ways: home equipment delivered the same night, and class places booked by phone. Start with small items that are easy to deliver and one evening class with a limited number of places. Talk about the training itself, with no promises about weight, results or treatment.",
    ),
    offers: [
      { name: L("مات الليلة", "Tonight's mat"), text: L("مات ثابتة للي قرر يبدأ النهارده، قبل ما يغيّر رأيه بكرة.", "A non-slip mat for people who decided to start today, before tomorrow changes their mind."), hours: "21:00-23:30", price: L("مثال: ٢٨٥ بدل ٣٣٠ جنيه", "Example: EGP 285 instead of 330") },
      { name: L("أساتك المقاومة", "Resistance bands"), text: L("طقم خفيف سهل التوصيل، ومعاه ورقة تمارين من المدرب.", "A light set that is easy to deliver, with a sheet of moves from the trainer."), hours: "20:30-23:00", price: L("مثال: ١٨٥ بدل ٢٢٠ جنيه", "Example: EGP 185 instead of 220") },
      { name: L("حبل قبل النوم بساعتين", "Two hours before bed"), text: L("حبل نط، مع تنبيه محترم للي ساكن فوق حد.", "A skipping rope, with a polite reminder for anyone who lives above somebody."), hours: "19:30-21:30", price: L("مثال: ٧٥ بدل ٩٠ جنيه", "Example: EGP 75 instead of 90") },
    ],
    packages: [
      { name: L("تمرينة الصالة", "Living-room session"), text: L("مات وأستك مقاومة وورقة تمارين لنص ساعة.", "A mat, a band and a sheet for a half-hour session.") },
      { name: L("مكتب من غير وجع كتف", "The desk break"), text: L("كورة مساج وأستك خفيف للي قاعد قدام شاشة طول اليوم، من غير أي كلام علاجي.", "A massage ball and a light band for people who sit at a screen all day, with no medical claims.") },
      { name: L("أول شهر", "The first month"), text: L("إزازة مية وفوطة، وحصة تعارف يتحجز ميعادها لوحده.", "A water bottle and towel, plus an introductory class booked separately.") },
    ],
    week: [
      L("يوم ١: اختار أربع أدوات خفيفة.", "Day 1: choose four light items."), L("يوم ٢: اكتب ورقة تمارين بسيطة مع المدرب.", "Day 2: write a simple sheet with your trainer."), L("يوم ٣: صوّر الأداة في صالة بيت، مش في الجيم.", "Day 3: photograph equipment in a home, not the gym."), L("يوم ٤: افتح مواعيد حصة مسائية واحدة.", "Day 4: open places for one evening class."),
      L("يوم ٥: عرض الأدوات بعد آخر حصة على طول.", "Day 5: run the offer straight after the last class."), L("يوم ٦: أكّد الحجوزات واحد واحد.", "Day 6: confirm bookings one by one."), L("يوم ٧: عدّ اللي حضر من اللي حجز.", "Day 7: count who came against who booked."),
    ],
    avoid: [L("«هتخس في أسبوع».", "“Lose weight in a week”."), L("مكملات غذائية أو أدوية.", "Supplements or medicines."), L("دمبلز تقيلة على دور عالي من غير اتفاق.", "Heavy dumbbells to a high floor without agreeing first.")],
    faq: [
      { q: L("ينفع أبيع اشتراكات؟", "Can I sell memberships?"), a: L("ابدأ بحجز مكان في حصة بميعاد محدد. لو هتبيع اشتراك، اكتب مدته وشروط إلغائه بوضوح في الوصف.", "Begin with a place in a class at a fixed time. If you sell a membership, state its length and cancellation terms clearly in the description.") },
      { q: L("والحصص الأونلاين؟", "What about online classes?"), a: L("الموقع بيحجز مواعيد، ومش بيبث فيديو. لو الحصة أونلاين، إنت المسؤول عن اللينك وتوصيله للي حجز.", "The site books times; it does not stream video. If a class is online, sending the link to people who booked is up to you.") },
      { q: L("الوسيط ينفع معايا؟", "Do connectors make sense for a gym?"), a: L("آه، لو حددت مبلغ ثابت للترشيح. بتأكده لما الشخص يشترك فعلًا، ولو رفضت بتكتب السبب.", "Yes, if you set a fixed referral fee. You confirm it when the person really joins, and give a reason if you decline.") },
    ],
  },
  {
    slug: "clinics", image: "industries/clinics", category: "clinics",
    name: L("العيادات", "Clinics"),
    title: L("ميعاد بكرة يتحجز من على الكنبة.", "Tomorrow's appointment, booked from the sofa."),
    answer: L(
      `العيادة على ${brand.name.ar} بتعرض حاجة واحدة: مواعيد. المريض يشوف الأوقات الفاضية بالليل ويطلب ميعاد، والعيادة تأكده. مفيش أدوية ولا منتجات ولا نصايح طبية ولا وعود بنتيجة. الفايدة إن الناس تحجز وهي فاضية، بدل ما تتصل بيكم الصبح في عز الزحمة.`,
      `A clinic on ${brand.name.en} offers one thing: appointments. People see free times in the evening and request one, and the clinic confirms it. There are no medicines, products, medical advice or promised results. The benefit is simple: people book when they have a quiet moment instead of phoning during your busiest hour.`,
    ),
    offers: [
      { name: L("مواعيد بكرة الصبح", "Tomorrow morning's slots"), text: L("الأوقات الفاضية بكرة، يتطلب ميعادها بالليل والتأكيد من العيادة.", "Tomorrow's free times, requested at night and confirmed by the clinic."), hours: "20:00-00:00", price: L("سعر الكشف المعلن، مثال: ٣٥٠ جنيه", "Your published fee, example: EGP 350") },
      { name: L("كشف بعد الشغل", "After-work appointments"), text: L("مواعيد مسائية بعدد محدود، للي مبيقدرش ياخد إذن.", "A limited number of evening times for people who cannot leave work."), hours: "19:00-22:00", price: L("سعر الكشف المعلن، مثال: ٣٠٠ جنيه", "Your published fee, example: EGP 300") },
      { name: L("ميعاد متابعة", "Follow-up appointment"), text: L("وقت أقصر للي الدكتور طلب منه يرجع.", "A shorter time for people the doctor asked to come back."), hours: "20:00-23:00", price: L("سعر المتابعة المعلن، مثال: ١٥٠ جنيه", "Your published follow-up fee, example: EGP 150") },
    ],
    packages: [
      { name: L("ميعاد واحد واضح", "One clear appointment"), text: L("اسم التخصص والمدة والسعر والعنوان والدور. ولا كلمة زيادة.", "The speciality, length, fee, address and floor. Not a word more.") },
      { name: L("مواعيد العيلة", "Family appointments"), text: L("وقتين ورا بعض لفردين من نفس البيت، وكل واحد بحجزه ورقمه.", "Two back-to-back times for two people from one home, each with their own booking and phone.") },
      { name: L("قايمة جيب معاك", "What to bring"), text: L("سطرين في الوصف: البطاقة، وأي أوراق سابقة، والحضور قبلها بعشر دقايق.", "Two lines in the description: ID, any previous papers, and arrive ten minutes early.") },
    ],
    week: [
      L("يوم ١: حدد تخصص واحد وسعر معلن.", "Day 1: choose one speciality and a published fee."), L("يوم ٢: اكتب وصف من غير أي كلام علاجي.", "Day 2: write a description with no treatment claims."), L("يوم ٣: افتح أربع مواعيد بس.", "Day 3: open only four times."), L("يوم ٤: حدد مين بيأكد وإمتى.", "Day 4: decide who confirms and when."),
      L("يوم ٥: شارك المواعيد من صفحة الموعد نفسه.", "Day 5: share the times from the appointment's own page."), L("يوم ٦: أكّد كل حجز قبلها بيوم.", "Day 6: confirm each booking a day ahead."), L("يوم ٧: زوّد مواعيد لو كلها اتحجزت.", "Day 7: add times if they were all taken."),
    ],
    avoid: [L("أي وعد بشفا أو نتيجة أو صور قبل وبعد.", "Any promise of a cure or result, or before-and-after photos."), L("أدوية أو مكملات أو أجهزة.", "Medicines, supplements or devices."), L("سؤال الناس عن حالتهم الصحية في الحجز.", "Asking about health conditions in the booking.")],
    faq: [
      { q: L("بتعرفوا إيه عن المريض؟", "What do you collect about the patient?"), a: L("الاسم ورقم الموبايل بس في طلب الحجز. تفاصيل الحالة مكانها العيادة، ومتطلبهاش عن طريق الموقع.", "Only a name and phone number in the booking request. Details of the condition belong in the clinic, so do not ask for them through the site.") },
      { q: L("الحجز بيتأكد لوحده؟", "Is a booking confirmed automatically?"), a: L("لأ. بيوصل كطلب، والعيادة تأكده أو تلغيه. اتفقوا مين مسؤول عن كده كل ليلة.", "No. It arrives as a request, and the clinic confirms or cancels it. Decide who is responsible for that each evening.") },
      { q: L("ينفع خصم على الكشف؟", "Can we discount a consultation?"), a: L("راجع قواعد نقابتك والجهة المنظمة الأول. لو مش متأكد، سيب السعر المعلن زي ما هو واعرض المواعيد بس.", "Check the rules of your syndicate and regulator first. If you are unsure, keep the published fee and simply offer times.") },
    ],
  },
  {
    slug: "training", image: "industries/training", category: "courses",
    name: L("مراكز التدريب", "Training centres"),
    title: L("الشغل خلص. الفضول لأ.", "Work is over. Curiosity isn't."),
    answer: L(
      "مركز التدريب يملا أماكنه بالليل لأن الناس بتقرر تتعلم وهي قاعدة، مش وهي في الشغل. اعرض حصة تجربة واحدة بميعاد وعدد أماكن واضح، واكتب المتدرب هيعمل بإيده إيه في آخرها. من غير وعد بوظيفة أو دخل أو شهادة مش بتطلّعها.",
      "A training centre can fill places at night because people decide to learn when they finally sit down, not in the middle of work. Offer one trial session with a clear time and number of places, and say what each person will have made by the end. Promise no jobs, income or certificates you do not issue.",
    ),
    offers: [
      { name: L("أول غرزة", "First stitch"), text: L("حصة خياطة للمبتدئين، كل واحد يروّح بشنطة قماش خيّطها.", "A beginner's sewing session; everyone leaves with a cloth bag they made."), hours: "20:00-00:00", price: L("مثال: ٥٥٠ بدل ٦٥٠ جنيه", "Example: EGP 550 instead of 650") },
      { name: L("تصوير بالموبايل", "Phone photography"), text: L("ليلة عملي على منتجات حقيقية، وتجيب موبايلك إنت.", "A practical evening with real products, using your own phone."), hours: "21:00-00:00", price: L("مثال: ٣٩٠ بدل ٤٥٠ جنيه", "Example: EGP 390 instead of 450") },
      { name: L("دايرة المحادثة", "The speaking circle"), text: L("ساعة ونص إنجليزي لستة أفراد، موضوع واحد في الليلة.", "Ninety minutes of English for six people, one topic a night."), hours: "20:30-23:30", price: L("مثال: ٣٠٠ بدل ٣٥٠ جنيه", "Example: EGP 300 instead of 350") },
    ],
    packages: [
      { name: L("مكان وشنطة خامات", "A place and a kit"), text: L("الخامات المتقصصة بتوصلك في شنطة، ومكانك في الحصة بتحجزه من صفحتها.", "The pre-cut materials come in a kit, and you book your place in the session on its own page.") },
      { name: L("تعالى إنت وصاحبك", "Bring a friend"), text: L("مكانين في نفس الحصة، كل واحد متسجل باسمه ورقمه.", "Two places in the same session, each registered under a name and phone.") },
      { name: L("ليلتين ورا بعض", "Two evenings"), text: L("الأولى تتعلم، والتانية تطبّق على حاجة من بيتك.", "Learn on the first, then work on something from home on the second.") },
    ],
    week: [
      L("يوم ١: اختار حصة واحدة وناتج واحد.", "Day 1: choose one session with one result."), L("يوم ٢: اكتب هتجيب إيه ومتجيبش إيه.", "Day 2: write what to bring and what not to."), L("يوم ٣: افتح ميعاد لستة أماكن.", "Day 3: open one date with six places."), L("يوم ٤: صوّر المكان والخامات زي ما هم.", "Day 4: photograph the room and materials as they are."),
      L("يوم ٥: حدد مبلغ ترشيح للوسطاء لو حابب.", "Day 5: set a referral fee for connectors if you want one."), L("يوم ٦: ذكّر اللي حجزوا بالعنوان.", "Day 6: remind people of the address."), L("يوم ٧: اسألهم سؤال واحد: إيه اللي كان ناقص؟", "Day 7: ask one question: what was missing?"),
    ],
    avoid: [L("«وظيفة مضمونة بعد الكورس».", "“Guaranteed job after the course”."), L("«معتمد» من غير جهة الاعتماد وإثباتها.", "“Accredited” without naming who accredits it."), L("مادة منسوخة من كورس حد تاني.", "Material copied from someone else's course.")],
    faq: [
      { q: L("لو المتدرب مجاش؟", "What if someone does not turn up?"), a: L("اكتب قبل الحجز لحد إمتى يقدر ينقل ميعاده، وإيه اللي بيحصل بعد كده. وطبّقها على الكل.", "Say before booking how late they can move their place and what happens after that. Then apply it to everybody.") },
      { q: L("أدفع للوسيط إمتى؟", "When does a connector's fee count?"), a: L("لما تأكد إن الشخص اللي رشّحه حجز فعلًا. المبلغ متسجل من يوم الترشيح، وتغييره بعد كده مبيأثرش على القديم.", "When you confirm that the person they referred really booked. The fee is recorded on the day of the referral, so later changes do not affect it.") },
      { q: L("ينفع كورس أونلاين؟", "Can I offer an online course?"), a: L("الموقع بينظم الموعد والحجز بس. اكتب في العنوان إنه أونلاين، ووضّح هيتبعت اللينك إزاي وإمتى.", "The site handles the time and booking only. Put “online” in the title, and explain how and when the link will be sent.") },
    ],
  },
  {
    slug: "gaming", image: "industries/gaming", category: "games",
    name: L("محلات الألعاب", "Games and toy shops"),
    title: L("تلاتة على الترابيزة، وعندك اللعبة.", "Three at the table, and you have the game."),
    answer: L(
      "محل الألعاب وقته بعد ٩: اللمّة موجودة والنت زهّق الناس. رتّب بضاعتك حسب عدد اللاعيبة ووقت اللعبة، مش حسب الماركة، ووصّل قبل ما القعدة تفضّ. ابدأ بدومينو وكوتشينة ولعبة عائلية، ودايرة صغيرة توصل فيها بسرعة تقدر عليها. وجهّز كام قطعة متغلّفة من بدري.",
      "A games shop comes alive after nine: people are together and tired of their phones. Arrange your stock by number of players and length of game, not by brand, and deliver before the evening breaks up. Start with dominoes, cards and one family game, inside a circle small enough to reach while people are still at the table.",
    ),
    offers: [
      { name: L("الرابع وصل", "The fourth has arrived"), text: L("دومينو أصلي للي قاعدين مستنيين.", "Double-six dominoes for people already waiting at the table."), hours: "21:00-00:30", price: L("مثال: ١٣٥ بدل ١٦٠ جنيه", "Example: EGP 135 instead of 160") },
      { name: L("سهرة العيلة", "Family evening"), text: L("لعبة أسئلة من ٤ لـ ٨ لاعيبة، والقواعد في دقيقتين.", "A trivia game for four to eight, with rules that take two minutes."), hours: "20:00-23:30", price: L("مثال: ٢١٠ بدل ٢٥٠ جنيه", "Example: EGP 210 instead of 250") },
      { name: L("بازل الويك إند", "Weekend puzzle"), text: L("٥٠٠ قطعة، الخميس بس، عشان الترابيزة تفضل محجوزة لحد السبت.", "Five hundred pieces, Thursdays only, so the table can stay occupied until Saturday."), hours: "21:00-02:00", price: L("مثال: ١٧٥ بدل ٢١٠ جنيه", "Example: EGP 175 instead of 210") },
    ],
    packages: [
      { name: L("عدة الأربعة", "The set for four"), text: L("دومينو وكوتشينة وورقة نقط وقلم. القلم أهم مما تتخيل.", "Dominoes, cards, a score sheet and a pencil. The pencil matters more than you think.") },
      { name: L("هدية عيد ميلاد بكرة", "Tomorrow's birthday"), text: L("لعبة متغلّفة والسن المناسب مكتوب من على العلبة.", "A wrapped toy, with the age guidance copied from its own box.") },
      { name: L("ليلة من غير شاشة", "A night without screens"), text: L("مكعبات ولعبة رسم وتلات تحديات للعيال والكبار.", "Blocks, a drawing game and three challenges for children and adults.") },
    ],
    week: [
      L("يوم ١: قسّم الرف: لاتنين، لأربعة، لشلة.", "Day 1: sort the shelf: for two, for four, for a crowd."), L("يوم ٢: العب كل لعبة عشر دقايق واكتب وقتها.", "Day 2: play each game for ten minutes and note its length."), L("يوم ٣: صوّر المحتويات مفرودة.", "Day 3: photograph the contents laid out."), L("يوم ٤: جهّز ورقة نقط هدية.", "Day 4: make a free score sheet."),
      L("يوم ٥: عرض الخميس من ٩.", "Day 5: Thursday's offer from nine."), L("يوم ٦: اسأل أول المشترين لعبوا كام ساعة.", "Day 6: ask your first buyers how long they played."), L("يوم ٧: حط إجاباتهم في الوصف بعد إذنهم.", "Day 7: add their answers to the description, with permission."),
    ],
    avoid: [L("أي لعب على فلوس أو رهان.", "Anything that involves betting or playing for money."), L("لعب مقلّدة أو من غير بيانات السن.", "Imitation toys, or toys without age guidance."), L("علبة مفتوحة من غير ما تعدّ قطعها.", "An opened box whose pieces you have not counted.")],
    faq: [
      { q: L("لعبة رجعت ناقصة قطعة؟", "What if a game comes back with a piece missing?"), a: L("صوّر المحتويات قبل البيع واكتب إن المرتجع لازم يكون كامل. ساعتها المراجعة تبقى على صورة، مش على كلام.", "Photograph the contents before the sale and state that returns must be complete. Then you are both checking a picture, not a memory.") },
      { q: L("أبيع أجهزة وألعاب فيديو؟", "Can I sell consoles and video games?"), a: L("الأصلي بس، وبضمانه وبياناته. الأكواد والحسابات الرقمية ليها قواعد تانية، فاسأل الدعم قبل ما تنزّلها.", "Genuine products only, with their warranty and details. Digital codes and accounts follow different rules, so ask support before listing them.") },
      { q: L("أوصّل بسرعة إزاي؟", "How do I deliver quickly?"), a: L("سيب خمس عدد متغلّفين جاهزين من أكتر لعبة بتتطلب، وصغّر الدايرة. السرعة بتيجي من الاتنين دول.", "Keep five of your most requested game packed and ready, and make the circle smaller. Speed comes from those two things.") },
    ],
  },
];
