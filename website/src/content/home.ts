import { brand } from "@/config/brand";
import { L } from "./pick";

const cap = brand.fees.marginCapBps / 100; const fee = brand.fees.platformBps / 100; const ar = (n: number) => n.toLocaleString("ar-EG");
export const home = {
  chapters: [
    { id: "shutter", hour: "21:00", name: L("الباب نزل", "Shutter down") }, { id: "building", hour: "21:30", name: L("العمارة صاحية", "The building is up") }, { id: "sign", hour: "22:00", name: L("الخطّاط", "The sign painter") },
    { id: "doors", hour: "22:20", name: L("أربع أبواب", "Four doors") }, { id: "deck", hour: "22:45", name: L("الكوتشينة", "The deck") }, { id: "dominoes", hour: "23:15", name: L("الدومينو", "Dominoes") },
    { id: "builder", hour: "23:40", name: L("ابني محلك", "Build your shop") }, { id: "board", hour: "00:00", name: L("لوحة الليلة", "Tonight's board") }, { id: "money", hour: "00:40", name: L("الفلوس بتروح فين", "Where the money goes") },
    { id: "package", hour: "01:15", name: L("باكدج البيت", "The home package") }, { id: "scooter", hour: "02:00", name: L("الطيّار", "The rider") }, { id: "earnings", hour: "02:45", name: L("الحسبة", "The sums") },
    { id: "endings", hour: "03:20", name: L("نفس الشارع", "Same street") }, { id: "intercom", hour: "04:00", name: L("الإنتركم", "The intercom") }, { id: "sunrise", hour: "05:00", name: L("الصبح", "Morning") },
  ],
  clock: { menu: L("خريطة الليلة", "Map of the night"), done: L("من الليل عدّى", "of the night gone"), close: L("اقفل", "Close") },
  shutter: {
    title: brand.tagline,
    lead: L(`الناس لسه صاحية، جعانة، زهقانة وماسكة الموبايل. ${brand.name.ar} بيخلّي المحلات تبيع والباب نازل، وبيخلّي أي حد يبيع لها وياخد نصيبه.`, `People are still up: hungry, bored, scrolling. ${brand.name.en} keeps shops selling behind a closed shutter, and lets anyone sell for them and take a share.`),
    sell: L("ابدأ بيع الليلة", "Start selling tonight"), run: L("شغّل محلك بعد ٩", "Run your shop after nine"),
    pull: L("ارفع الباب", "Lift the shutter"), lower: L("نزّل الباب", "Lower the shutter"),
    before: L("عروض الليلة تفتح بعد {time}", "Tonight's offers open in {time}"), open: L("الليلة فتحت. العروض شغالة.", "Tonight is open. Offers are running."), shut: L("المحلات قفلت. السوق فاتح.", "The shops are shut. The market is open."),
    poster: L("شارع مصري بالليل، باب محل مرفوع نصه والنور طالع منه وسكوتر واقف قدامه", "An Egyptian street at night: one shutter half raised, light spilling out, a scooter parked in front"),
  },
  building: {
    title: L("الشارع نام. العمارة لأ.", "The street is asleep. The building isn't."), lead: L("ورا كل شباك منوّر حد عايز حاجة دلوقتي. دوس على شباك.", "Behind every lit window, someone wants something right now. Tap one."),
    wants: L("هيطلب", "Would order"), back: L("رجوع للعمارة", "Back to the building"),
    rooms: [
      { id: "bored", floor: L("الدور الخامس", "Fifth floor"), line: L("قلّب في كل حاجة على الموبايل. مرتين.", "Has scrolled through everything. Twice."), order: L("بازل ٥٠٠ قطعة وعلبة بسكوت", "A 500-piece puzzle and a tin of biscuits"), cat: "games" },
      { id: "hungry", floor: L("الدور الرابع", "Fourth floor"), line: L("خمسة جعانين، وكل واحد عايز حاجة تانية.", "Five hungry people, five different cravings."), order: L("صينية كشري عائلي توصل سخنة", "A family koshary tray, delivered hot"), cat: "meals" },
      { id: "cards", floor: L("الدور التالت", "Third floor"), line: L("تلاتة على الترابيزة، وناقصهم رابع.", "Three at the table, one short."), order: L("دومينو، وقهوة تسهّر", "Dominoes, and coffee to last the night"), cat: "games" },
      { id: "gym", floor: L("الدور التاني", "Second floor"), line: L("الحصة اتلغت، والحماس لسه موجود.", "Class got cancelled. The energy didn't."), order: L("مات ونص ساعة تمرين في الصالة", "A mat and half an hour in the living room"), cat: "fitness" },
      { id: "exam", floor: L("الدور الأول", "First floor"), line: L("امتحان بكرة، والكنكة فضيت.", "Exam tomorrow. The coffee just ran out."), order: L("كيس بن مطحون الليلة", "A bag of coffee, ground tonight"), cat: "coffee" },
      { id: "gift", floor: L("الدور الأخير", "Top floor"), line: L("عيد ميلادها بكرة، وافتكر دلوقتي.", "The birthday is tomorrow. They just remembered."), order: L("أباجورة متغلّفة هدية", "A lamp, gift-wrapped"), cat: "home" },
    ],
  },
  sign: { words: L("الرزق ملوش ميعاد قفل", "Good trade keeps no hours"), note: L("الفلوس مابتقفش الساعة ٩، بتغيّر شكلها. باب الشارع بينزل، وباب الموبايل بيطلع.", "Money does not stop at nine, it changes shape. The shutter comes down on the street and goes up on the phone.") },
  doors: {
    title: L("إنت مين فيهم؟", "Which one is you?"), lead: L("افتح باب، ونجهّز لك الرف اللي يناسبك.", "Open a door and we set out the shelf that suits you."), change: L("غيّر الباب", "Pick another door"),
    list: [
      { id: "seller", name: L("معنديش مشروع", "I have no business"), text: L("مش محتاج بضاعة ولا رأس مال. اختار من بضاعة المحلات، شارك اللينك، وخد فرقك لما الطلب يتسلّم وتعدّي مدة المرتجع.", "No stock, no capital. Pick from what shops already have, share a link, and earn once the order is delivered and the return window closes."), cta: L("ابدأ كبيّاع", "Start as a seller"), href: "/sellers" },
      { id: "merchant", name: L("عندي محل", "I have a shop"), text: L("البضاعة على الرف والإيجار ماشي ليل نهار. نزّل عرض ليلي، والطلبات تيجي والباب نازل.", "The stock is on the shelf and the rent runs all night. Put up a night offer and take orders with the shutter down."), cta: L("شغّل محلك", "Run your shop"), href: "/merchants" },
      { id: "connector", name: L("عندي علاقات", "I know people"), text: L("تعرف حد محتاج كورس، وتعرف حد بيديه. وصّلهم ببعض وخد مبلغ ثابت لما الشغل يتأكد.", "You know someone who needs a course and someone who teaches it. Connect them and take a fixed fee when the job is confirmed."), cta: L("اشتغل وسيط", "Become a connector"), href: "/connectors" },
      { id: "business", name: L("عندي بيزنس كبير", "I run a big business"), text: L("مخزن أو سلسلة فروع؟ ارفع بضاعتك بملف واحد، وخد فريق بيع بيتحاسب على النتيجة بس.", "A warehouse or several branches? Upload the catalogue in one file and get a sales force paid only on results."), cta: L("ادخل بالجملة", "Come in wholesale"), href: "/merchants#import" },
    ],
  },
  deck: {
    title: L("أربع ورقات، أربع طرق تكسب.", "Four cards, four ways to earn."), lead: L("كل ورقة على ضهرها الخطوات بالظبط. اقلبها.", "The exact steps are on the back. Turn one over."), flip: L("اقلب الورقة", "Turn the card"), suit: L("الفلوس بتبقى بتاعتك لما الشغل يخلص فعلاً، مش لما اللينك يتفتح.", "The money is yours when the job is really done, not when the link is opened."),
    cards: [
      { rank: "A", tone: "tomato", name: L("فرق السعر", "Margin"), text: L(`زوّد على سعر التاجر لحد ${ar(cap)}٪ والفرق ليك.`, `Add up to ${cap}% to the shop's price. The difference is yours.`), steps: [L("اختار منتج نظامه «فرق السعر»", "Pick a product on margin terms"), L("حدد سعرك، والسقف ظاهر قدامك", "Set your price; the cap is on screen"), L("اعمل لينك المنتج وشاركه", "Make the product's link and share it"), L("المحل يجهّز ويوصّل", "The shop packs and delivers")] },
      { rank: "K", tone: "shutter", name: L("عمولة", "Commission"), text: L("السعر ثابت، ونسبتك مكتوبة على المنتج قبل ما تشاركه.", "The price is fixed and your share is printed on the product before you post it."), steps: [L("دوّر على النسبة تحت المنتج", "Find the rate under the product"), L("خد لينكك أو الـ QR", "Take your link or QR code"), L("تابع الطلب لحد التسليم", "Follow the order to the door"), L("العمولة تتحوّل لرصيد", "The commission becomes balance")] },
      { rank: "Q", tone: "window", name: L("ترشيح", "Referral"), text: L("وصّل زبون بخدمة، وخد مبلغ ثابت متفق عليه من الأول.", "Send a customer to a service for a fixed fee agreed up front."), steps: [L("اختار الخدمة ومبلغها", "Choose a service and its fee"), L("سجّل الترشيح بموافقة صاحبه", "Log the referral with their consent"), L("مقدم الخدمة يأكّد الشغل", "The provider confirms the job"), L("المبلغ يتسجّل لك", "The fee lands in your account")] },
      { rank: "J", tone: "rider", name: L("توصيل", "Delivery"), text: L("معاك عجلة أو موتوسيكل؟ وصّل في حيّك لمحل يضيفك برقمك.", "Got a bicycle or motorbike? Deliver around your area for a shop that adds you by your phone number."), steps: [L("ادخل برقم موبايلك، والمحل يضيفك", "Sign in with your phone, and a shop adds you"), L("طلبات الليلة قدامك في قايمة", "See tonight's deliveries in one list"), L("سلّم بكود الاستلام", "Hand over with the door code"), L("حساب الكاش واضح آخر الليل", "Settle the cash at the end of the night")] },
    ],
  },
  dominoes: {
    title: L("لينك واحد يوقّع الباقي.", "One link knocks over the rest."), alt: L("صف دومينو بيقع ورا بعضه من أول اللينك لحد العمولة", "A run of dominoes falling from the link to the commission"),
    steps: [
      { name: L("لينك", "Link"), text: L("بعتّه لجارتك على واتساب.", "You sent it to a neighbour on WhatsApp.") }, { name: L("طلب", "Order"), text: L("شافت السعر والتوصيل واسم المحل، وأكّدت.", "They saw the price, the delivery fee and the shop, then confirmed.") },
      { name: L("تجهيز", "Packing"), text: L("المحل قبل وقفّل الكرتونة.", "The shop accepted and taped the box.") }, { name: L("توصيل", "Delivery"), text: L("الطيّار سلّم بكود الاستلام.", "The rider handed it over against the door code.") },
      { name: L("عمولة", "Commission"), text: L("مدة المرتجع عدّت، ونصيبك اتفك.", "The return window closed and your share was released.") },
    ],
  },
  builder: {
    bare: L("الرفوف لسه بتتملي. احجز اسمك دلوقتي.", "The shelves are still being filled. Reserve your name now."),
    title: L("محلك جاهز في دقيقة. جرّب.", "Your shop, up in a minute. Try it."), name: L("اسم المحل", "Shop name"), placeholder: L("مثلًا: سهرة نادية", "e.g. Nadia's Late Shelf"), style: L("شكل اليافطة", "Sign style"),
    signSample: L("محلي", "Shop"),
    styles: [{ id: "enamel", name: L("مينا", "Enamel") }, { id: "neon", name: L("لمبات", "Bulbs") }, { id: "paper", name: L("ورق", "Paper") }, { id: "brass", name: L("نحاس", "Brass") }],
    products: L("اختار ٣ منتجات", "Pick three products"), picked: L("اخترت {n} من ٣", "{n} of 3 picked"), reserve: L("احجز المحل ده", "Reserve this shop"), hint: L("بنحفظه لك وتكمّل التسجيل في خطوة.", "We keep it for you while you sign up."), empty: L("الرف فاضي. اختار منتج.", "Empty shelf. Pick a product."), need: L("اكتب اسم واختار منتج واحد على الأقل.", "Type a name and pick at least one product."),
  },
  board: { title: L("نص الليل. اللوحة بتقلب.", "Midnight. The board turns over."), all: L("الكل", "All"), item: L("العرض", "Offer"), price: L("سعر الليلة", "Tonight"), left: L("فاضل", "Left"), starts: L("يبدأ بعد", "Starts in"), empty: L("مفيش عروض من القسم ده الليلة.", "No offers from this shelf tonight."), demo: L("محاكاة: المحلات والعروض دي تجريبية.", "Simulation: these shops and offers are demo data."), more: L("كل عروض الليلة", "All of tonight's offers"), buy: L("شوف العرض", "See the offer") },
  money: {
    title: L("كل قرش له مكان.", "Every piastre has a place."), lead: L("ده نفس الحساب اللي بيتعمل على الطلب الحقيقي، مش رسم تقريبي.", "This is the same calculation a real order runs through, not a rough drawing."),
    price: L("سعر التاجر", "Shop price"), margin: L("فرق البيّاع", "Seller's margin"), layers: { merchant: L("صافي التاجر", "Shop keeps"), delivery: L("التوصيل", "Delivery"), platform: L("المنصة", "Platform"), seller: L("البيّاع", "Seller") }, total: L("المشتري يدفع", "Buyer pays"),
    note: L(`عمولة المنصة ${ar(fee)}٪ من سعر التاجر ويدفعها التاجر. سقف الفرق ${ar(cap)}٪. التوصيل في المثال ٢٥ جنيه.`, `The platform takes ${fee}% of the shop price, paid by the shop. Margin is capped at ${cap}%. Delivery is EGP 25 in this example.`),
  },
  package: {
    title: L("نفس الكرتونة. كل بيزنس بيقفّلها بطريقته.", "Same box. Every business packs it differently."),
    list: [
      { id: "meal", name: L("عشا العيلة", "Family meal"), idea: L("عشا لأربعة يتطلب قبل ١١، مع حلو ببلاش لو الطلب بالكامل من نفس المطبخ.", "Dinner for four ordered before eleven, dessert included when it all comes from one kitchen."), who: L("مطاعم", "Restaurants") }, { id: "cafe", name: L("القهوة في البيت", "Café kit"), idea: L("كيس بن وكنكة وفنجانين: القهوة اللي قفلت بقت في المطبخ.", "Beans, a pot and two cups: the café that closed, now in your kitchen."), who: L("كافيهات", "Cafés") },
      { id: "gym", name: L("تمرينة الصالة", "Living-room class"), idea: L("مات وحبل مقاومة بيوصلولك، وحصة المدرب الساعة ١٠ بتحجزها لوحدها.", "A mat and a band come to your door; you book the ten o'clock class separately."), who: L("جيمات", "Gyms") }, { id: "clinic", name: L("موعد عيادة", "Clinic visit"), idea: L("احجز بكرة الصبح وإنت على الكنبة. موعد بس، من غير وعود علاجية.", "Book tomorrow morning from the sofa. An appointment only, no medical promises."), who: L("عيادات", "Clinics") },
      { id: "course", name: L("كورس ليلي", "Night course"), idea: L("شنطة الخامات توصل لحد عندك، وأول حصة خياطة بتحجزها من صفحتها.", "The materials come to your door, and you book the first sewing lesson on its own page."), who: L("مراكز تدريب", "Training") }, { id: "outfit", name: L("طقم بكرة", "Tomorrow's outfit"), idea: L("تيشيرت وبنطلون وكوفية بسعر واحد، وكل قطعة بمقاسها.", "Shirt, trousers and scarf at one price, each in its own size."), who: L("ملابس", "Fashion") },
    ],
  },
  scooter: {
    title: L("الزحمة خلصت. الطريق فاضي.", "The traffic is gone. The road is yours."), alt: L("خريطة مجسمة لحي بالليل وسكوتر بيتحرك ودايرة التوصيل بتكبر", "A model of a neighbourhood at night: a scooter moving through it as the delivery circle grows"),
    rings: [{ km: 1, text: L("جيران المحل: بيوصل سخن.", "The shop's neighbours: it arrives hot.") }, { km: 3, text: L("الحي كله: المحل بيحدد السعر والحد الأدنى.", "The whole district: the shop sets the fee and the minimum.") }, { km: 7, text: L("أبعد شوية: توصيل أغلى وحد أدنى أعلى.", "Further out: a higher fee and a higher minimum.") }], unit: L("كم", "km"), note: L("النطاقات دي مثال. كل محل بيرسم نطاقه بنفسه.", "These rings are an example. Each shop draws its own."),
  },
  earnings: {
    title: L("احسبها قبل ما تبدأ.", "Do the sums before you start."), items: L("طلبات في الأسبوع", "Orders a week"), margin: L("نصيبك من القطعة", "Your share per item"), cancel: L("طلبات بتتلغي أو ترجع", "Cancelled or returned"), result: L("تقدير الشهر", "Monthly estimate"),
    how: L("{items} طلب × ٤ أسابيع = {total}. ناقص {lost} ملغي أو مرتجع = {kept} × {margin}", "{items} orders × 4 weeks = {total}. Minus {lost} cancelled or returned = {kept} × {margin}"), warn: L("ده تقدير على أرقامك إنت، مش وعد. مبيعاتك الفعلية ممكن تكون أقل، أو صفر.", "This is an estimate from your own numbers, not a promise. Real sales may be lower, or zero."),
  },
  endings: { title: L("نفس الشارع. نهايتين.", "Same street. Two endings."), left: L("قفل الساعة ٩", "Closed at nine"), right: L("شغال بعد ٩", "After nine"), drag: L("حرّك الفاصل بين النهايتين", "Move the divider between the two endings"), closed: [L("الإيجار ماشي والباب نازل", "Rent runs, shutter down"), L("الزبون نام أو راح لغيرك", "The customer slept, or went elsewhere"), L("بضاعة بكرة هي بضاعة النهارده", "Tomorrow's stock is today's stock")], open: [L("الطلبات بتيجي على الموبايل", "Orders arrive on the phone"), L("بيّاعين بينزّلوا بضاعتك", "Sellers post your goods"), L("الطيّار بيلف في الحي", "The rider is doing the rounds")] },
  intercom: {
    title: L("دوس الجرس واسأل.", "Press a buzzer. Ask."), hint: L("كل شقة عندها سؤال.", "Every flat has a question."), all: L("كل الأسئلة", "All questions"),
    list: [
      { q: L("هدفع كام عشان أبدأ؟", "What does it cost to start?"), a: L(`مفيش رسوم اشتراك للبيّاع ولا للتاجر. المنصة بتاخد ${ar(fee)}٪ من سعر التاجر على الطلب اللي يكمل بس.`, `Nothing to join, for sellers or shops. The platform takes ${fee}% of the shop price, only on orders that complete.`) },
      { q: L("لازم أشتري بضاعة؟", "Do I have to buy stock?"), a: L("لأ. البضاعة عند المحل، وهو اللي يجهّز ويوصّل ويستقبل المرتجع. إنت بتختار وبتشارك.", "No. The shop holds the stock, packs, delivers and takes returns. You choose and share.") },
      { q: L("هاخد فلوسي إمتى؟", "When do I get paid?"), a: L(`بعد التسليم وانتهاء مدة المرتجع. المعتاد ${ar(brand.returnDays)} يوم، وكل محل بيكتب مدته على المنتج. قبلها المبلغ ظاهر عندك «معلّق».`, `After delivery and once the return window closes. The usual window is ${brand.returnDays} days, and each shop states its own on the product. Until then you see it as pending.`) },
      { q: L("ده تسويق شبكي؟", "Is this a pyramid scheme?"), a: L("لأ. العمولة مستوى واحد بس، على بيعة حقيقية. مفيش مكسب من إنك تجيب ناس، ولا رسوم دخول، ولا رتب بفلوس.", "No. Commission has one level, on a real sale. Nobody earns from recruiting, there is no joining fee and no paid rank.") },
      { q: L("المشتري هيعرف إني باخد نصيب؟", "Will the buyer know I take a share?"), a: L("في صفحة متجرك مكتوب إن صاحبه بياخد نسبته من البيعة. والمشتري في كل الأحوال بيشوف السعر النهائي والتوصيل واسم المحل وسياسة المرتجع قبل ما يطلب.", "Your store page says that its owner earns a share of the sale. In every case the buyer sees the final price, delivery, the supplying shop and the return policy before ordering.") },
      { q: L("المحل يقدر يقفل بدري؟", "Can a shop stop early?"), a: L("أيوه. التاجر بيحدد أيام وساعات كل عرض، ويقدر يوقفه بضغطة. الطلبات اللي اتأكدت بتكمل.", "Yes. The shop sets days and hours per offer and can stop it with one tap. Confirmed orders still go out.") },
      { q: L("ولو الزبون رجّع الطلب؟", "What if the customer returns it?"), a: L("نصيبك على القطعة المرتجعة بيتلغي، والباقي بيكمل. وكل طلب مكتوب قدامه حالته ونصيبك منه.", "Your share on the returned item is reversed and the rest stands. Each order shows its status and your share of it.") },
      { q: L("بياناتي مع مين؟", "Who sees my details?"), a: L("المحل والطيّار بيشوفوا اللي محتاجينه للتوصيل بس. البيّاع بيشوف الاسم الأول وحالة الطلب، من غير رقم ولا عنوان.", "The shop and rider see what delivery needs. The seller sees a first name and order status, never a phone or address.") },
    ],
  },
  sunrise: { title: L("صباح الخير. الشغل كان شغال.", "Good morning. Business never slept."), recap: L("تقفيل الليلة", "Closing up the night"), door: L("فتحت باب «{name}»", "You opened “{name}”"), shop: L("بنيت محل «{name}»", "You built “{name}”"), estimate: L("حسبت تقدير {amount} في الشهر", "You estimated {amount} a month"), passed: L("عدّيت ٨ ساعات ليل", "You walked through eight hours of night"), cta: L("افتح محلك الليلة", "Open your shop tonight"), browse: L("أو اتفرّج على السوق", "Or look around the market") },
};
