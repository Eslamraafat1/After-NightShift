import { brand } from "@/config/brand";
import { L, type Both } from "./pick";

export type Budget = "zero" | "small" | "medium";
export type Skill = "none" | "some" | "craft";
export type IdeaGroup = "home" | "food" | "services" | "games" | "crafts" | "learning";
export interface Idea { id: number; title: Both; text: Both; budget: Budget; skill: Skill; hours: 1 | 2 | 4; group: IdeaGroup; first: Both }

/** Forty things a person can really start at night. `first` is the first step to take tonight. None of them promises income. */
export const ideas: Idea[] = [
  /* ---------- home ---------- */
  {
    id: 1, group: "home", budget: "zero", skill: "none", hours: 1,
    title: L("رف جيران العمارة", "The building's shelf"),
    text: L(`محل صغير على ${brand.name.ar} لعمارتك بس: مشترك كهربا، لمبة سهّاري، سبت غسيل. الحاجات اللي بتتطلب الساعة ١٠ ومحدش عايز ينزل لها.`, `A small ${brand.name.en} store aimed at your own building: an extension lead, a night light, a laundry basket. The things people need at ten and will not get dressed for.`),
    first: L("اسأل على جروب العمارة: «إيه آخر حاجة خلصت عندكم بالليل؟» واكتب أول تلات إجابات.", "Ask in the building's group: “What was the last thing you ran out of at night?” Write down the first three answers."),
  },
  {
    id: 2, group: "home", budget: "zero", skill: "none", hours: 1,
    title: L("هدية آخر لحظة", "The last-minute gift"),
    text: L("تلات هدايا جاهزة من محلات قريبة: لأم، ولصاحب، ولعيل. كل واحدة بسعر واضح وجملة تتكتب على الكارت، للي افتكر عيد الميلاد الساعة ١١.", "Three ready gifts from nearby shops: one for a mother, one for a friend, one for a child. Each has a clear price and a line for the card, for whoever remembers the birthday at eleven."),
    first: L("افتح السوق واختار هدية واحدة تحت ٣٠٠ جنيه، واكتب لها جملة الكارت.", "Open the market, choose one gift under EGP 300 and write the line for its card."),
  },
  {
    id: 3, group: "home", budget: "zero", skill: "none", hours: 1,
    title: L("شنطة الضيوف المفاجئين", "The surprise guests kit"),
    text: L("صينية وطقم كوبايات شاي وعلبة بسكوت، متجمعين في رسالة واحدة للي الجرس رن عنده دلوقتي. كلهم من محل واحد عشان التوصيل يتدفع مرة.", "A tray, a set of tea glasses and a tin of biscuits in one message, for anyone whose doorbell just rang. Keep it to one shop so delivery is paid once."),
    first: L("دوّر على محل واحد عنده حاجتين على الأقل من التلاتة، وضيفهم لمحلك.", "Find one shop that carries at least two of the three and add them to your store."),
  },
  {
    id: 4, group: "home", budget: "small", skill: "none", hours: 2,
    title: L("بيت العروسة على مراحل", "A new flat, one shelf at a time"),
    text: L("بدل قايمة الجهاز الطويلة، كل ليلة ركن واحد: ركن الشاي، ركن الغسيل، ركن البهارات. منتجات حقيقية بمقاساتها، والعروسة تختار الركن اللي ناقصها.", "Instead of the endless trousseau list, do one corner a night: the tea corner, the laundry corner, the spice shelf. Real products with real sizes, so a couple can fill the gap they have."),
    first: L("اختار ركن واحد، ولمّ له أربع منتجات، واكتب مقاس كل واحد بالسنتي.", "Pick one corner, find four products for it and write each one's size in centimetres."),
  },
  {
    id: 5, group: "home", budget: "small", skill: "some", hours: 2,
    title: L("نور القراية", "The reading light"),
    text: L("ساعد الناس يختاروا أباجورة: صوّر نفس الركن بنورين مختلفين وورّيهم الفرق. اللي بيذاكر بالليل محتاج يشوف النور، مش رقم الواط.", "Help people choose a lamp by photographing the same corner under two different lights. Someone studying at night needs to see the light, not read the wattage."),
    first: L("صوّر مكتبك أو كومودينو بنور السقف، وبعدها بأباجورة بس، وحط الصورتين جنب بعض.", "Photograph your desk under the ceiling light, then with only a lamp, and put the two pictures side by side."),
  },
  {
    id: 6, group: "home", budget: "medium", skill: "none", hours: 4,
    title: L("مخزن الدور الأرضي", "The ground-floor stockroom"),
    text: L("لو عندك مكان في الدور الأرضي، اشتري كمية صغيرة من خمس حاجات بتخلص في كل بيت، وسجّل كمحل. الميزة إنك أقرب من أي حد: توصيل مشي جوه المربع.", "If you have space on the ground floor, buy small quantities of five things every home runs out of and register as a shop. Your advantage is distance: delivery on foot, within the block."),
    first: L("اكتب أكتر خمس حاجات بتخلص عندك فجأة، واسأل عن سعر الجملة لواحدة منهم بس.", "List the five things your home runs out of without warning and get a wholesale price for just one."),
  },
  {
    id: 7, group: "home", budget: "zero", skill: "none", hours: 1,
    title: L("صندوق أول ليلة في السكن", "First night in a shared flat"),
    text: L("للطلبة والمغتربين: مشترك، فوطة، كوباية، وسبت غسيل. قايمة قصيرة بكل اللي بينسوه، تتبعت لينك واحد لمحلك.", "For students and people who have just moved: an extension lead, a towel, a mug and a laundry basket. One short list of what everyone forgets, sent as one link to your store."),
    first: L("كلّم حد لسه ناقل سكن واسأله: «إيه اللي نزلت تشتريه أول ليلة؟».", "Call someone who moved recently and ask: “What did you have to go out and buy on the first night?”"),
  },
  /* ---------- food ---------- */
  {
    id: 8, group: "food", budget: "zero", skill: "none", hours: 1,
    title: L("عشا الماتش", "Match-night dinner"),
    text: L("صواني تكفي أربعة من مطعم قريب، تتطلب قبل صفارة البداية. إنت بتجمع العدد وتبعت اللينك، والمطعم يعمل ويوصّل.", "Trays for four from a nearby kitchen, ordered before kick-off. You gather the numbers and send the link; the restaurant cooks and delivers."),
    first: L("شوف ميعاد أول ماتش الناس بتتفرج عليه، وابعت لتلات أصحاب بيتجمعوا دايمًا.", "Check the next match people will watch and message three friends who always host."),
  },
  {
    id: 9, group: "food", budget: "zero", skill: "none", hours: 1,
    title: L("كشف أكل الشفت", "The night-shift menu"),
    text: L("الصيدليات وأمن العمارات والسنترالات صاحيين طول الليل. قايمة صغيرة من مطعم بيوصّل متأخر، تتبعت مرة لكل مكان ومعاها ميعاد آخر طلب.", "Pharmacies, security desks and call centres are awake all night. A short menu from a kitchen that delivers late, sent once to each place with the time of the last order."),
    first: L("عدّ الأماكن اللي نورها والع في شارعك دلوقتي، واسأل واحد فيهم بياكل إيه بالليل.", "Count the places with lights on in your street right now and ask one of them what they eat at night."),
  },
  {
    id: 10, group: "food", budget: "small", skill: "some", hours: 4,
    title: L("رز بلبن الدور التالت", "Third-floor rice pudding"),
    text: L("صنف حلو واحد متظبط، بكمية معدودة، وطلبه بيتقفل الساعة ٩ عشان يتسلّم ١١. ابدأ بعد ما تعرف التصاريح المطلوبة للأكل البيتي في منطقتك.", "One dessert made properly, in a counted quantity, with orders closing at nine for delivery at eleven. Start only after checking what permits home cooking needs where you live."),
    first: L("اعمل ستة أكواب الليلة، احسب تكلفة الكوباية بالظبط، واسأل عن التصريح المطلوب بكرة.", "Make six cups tonight, work out the exact cost of one, and ask tomorrow which permit you need."),
  },
  {
    id: 11, group: "food", budget: "small", skill: "some", hours: 2,
    title: L("محشي متلفوف وجاهز للحلة", "Rolled mahshi, ready to cook"),
    text: L("محشي متلفوف في علبة مبرّدة وعليه ورقة: كام دقيقة وكام كوباية شوربة. للي نفسه فيه ومش فاضي يلف. محتاج تبريد مظبوط وتصريح أكل.", "Mahshi rolled and chilled, with a note saying how long to cook it and how much stock to add. For people who crave it and have no evening to roll it. It needs proper refrigeration and a food permit."),
    first: L("لف كيلو واحد واحسب الوقت من أول ورقة لآخر واحدة. الوقت ده هو اللي هيحدد سعرك.", "Roll one kilo and time it from first leaf to last. That time decides your price."),
  },
  {
    id: 12, group: "food", budget: "zero", skill: "none", hours: 1,
    title: L("دليل قهوة البيت", "The home coffee guide"),
    text: L("ساعد الناس تختار بن على حسب بيشربوه إزاي: كنكة، فرنش برس، أو ساقع. تلات أسئلة قصيرين، وترشيح واحد من محل بن.", "Help people choose coffee by how they make it: kanaka, French press or cold. Three short questions, then one recommendation from a coffee shop."),
    first: L("اكتب التلات أسئلة وجرّبهم على واحد صاحبك بيشرب قهوة كل يوم.", "Write the three questions and try them on a friend who drinks coffee every day."),
  },
  {
    id: 13, group: "food", budget: "zero", skill: "none", hours: 1,
    title: L("فطار بكرة من الليلة", "Tomorrow's breakfast, ordered tonight"),
    text: L("بوكس فطار يتطلب قبل النوم ويوصل الصبح لبيت فيه ولاد أو لمكتب. الناس بتقرر بالليل، والمطعم بيجهّز وهو عارف العدد.", "A breakfast box ordered before bed and delivered in the morning to a family or an office. People decide at night, and the kitchen prepares knowing the count."),
    first: L("اسأل مطعم فطار واحد: «تقدر توصّل ٨ الصبح لو الطلب جالك من بالليل؟».", "Ask one breakfast place: “Could you deliver at eight if the order reached you the night before?”"),
  },
  {
    id: 14, group: "food", budget: "medium", skill: "some", hours: 4,
    title: L("ترابيزة سلطات الجمعة", "Friday's salad table"),
    text: L("طقم من ست سلطات لعزومة الجمعة، بيتحجز الخميس بالليل بس. عدد ثابت، علب بتتقفل كويس، والمكونات مكتوبة على كل علبة. محتاج مطبخ مرخّص.", "Six salads for Friday lunch, booked on Thursday night only. A fixed number of sets, boxes that seal well and ingredients written on each one. It needs a licensed kitchen."),
    first: L("حدد الست أصناف واحسب تكلفة طقم واحد لستة أفراد على ورقة.", "Choose the six salads and cost one set for six people on paper."),
  },
  /* ---------- services ---------- */
  {
    id: 15, group: "services", budget: "zero", skill: "none", hours: 1,
    title: L("وسيط كورسات الحي", "The neighbourhood's course connector"),
    text: L("تعرف اللي عايز يتعلم إكسل، وتعرف مركز بيعلّمه. رشّح بموافقة صاحبك، والمبلغ الثابت بيتحسب لو المركز أكّد إن الحجز تم.", "You know someone who wants to learn spreadsheets and a centre that teaches them. Refer them with their agreement; the fixed fee counts only if the centre confirms."),
    first: L("اكتب أسماء تلاتة قالوا لك «نفسي أتعلم»، وابعت لواحد منهم تسأله لو لسه عايز.", "Write down three people who told you “I would like to learn” and ask one whether they still do."),
  },
  {
    id: 16, group: "services", budget: "small", skill: "some", hours: 2,
    title: L("تغليف هدايا بعد ٩", "Gift wrapping after nine"),
    text: L("الهدية جاهزة والورق مش موجود. خدمة تغليف في العمارة أو الشارع: تلات أشكال، تلات أسعار، ونص ساعة. صوّر كل شكل على نفس العلبة عشان الفرق يبان.", "The gift is ready and there is no paper in the house. Offer wrapping within your street: three styles, three prices, half an hour. Photograph each on the same box so the difference shows."),
    first: L("غلّف علبة جزمة بتلات طرق بالورق اللي عندك وصوّرهم.", "Wrap one shoebox three different ways with paper you already have and photograph them."),
  },
  {
    id: 17, group: "services", budget: "small", skill: "craft", hours: 2,
    title: L("كيّ قميص بكرة", "Tomorrow's shirt, ironed"),
    text: L("استلام من ٩ لـ ١١ وتسليم قبل ٨ الصبح، في عمارتك والعمارتين اللي جنبها بس. السعر بالقطعة، وعدد أقصى في الليلة عشان متسهرش للفجر.", "Collect from nine to eleven, return before eight, only in your building and the two beside it. Price per piece, with a nightly limit so you are not up until dawn."),
    first: L("اكوي خمس قمصان ورا بعض واحسب الوقت، وحدد أقصى عدد في الليلة.", "Iron five shirts in a row, time it and set your nightly limit."),
  },
  {
    id: 18, group: "services", budget: "zero", skill: "some", hours: 2,
    title: L("مصوّر منتجات المحلات", "Product photographer for small shops"),
    text: L("محلات كتير بضاعتها حلوة وصورها ضلمة. بعد ما يقفلوا، ادخل بالموبايل والأباجورة وصوّر عشر منتجات في ساعة. السعر بالمنتج.", "Many shops have good stock and gloomy photos. After they close, come in with a phone and a lamp and photograph ten products in an hour. Charge per product."),
    first: L("صوّر منتج واحد لمحل تعرفه ببلاش، وورّيه الصورة القديمة جنب الجديدة.", "Photograph one product for a shop you know, free of charge, and show the old picture beside the new one."),
  },
  {
    id: 19, group: "services", budget: "zero", skill: "some", hours: 2,
    title: L("مرتّب كتالوج المحل", "The catalogue tidier"),
    text: L("تاجر عنده مية صنف ومفيش وقت يكتبهم. إنت تكتب الأسماء والأوصاف بالعربي والإنجليزي والأسعار والمخزون في ملف واحد، وهو يراجع ويرفعه مرة واحدة.", "A shop has a hundred items and no time to type them. You enter names, descriptions in both languages, prices and stock in one file; the owner checks it and uploads it in one go."),
    first: L("اكتب عشر أصناف من محل تعرفه في جدول، وشوف خدت قد إيه في الصنف.", "Type ten items from a shop you know into a sheet and see how long each one takes."),
  },
  {
    id: 20, group: "services", budget: "zero", skill: "none", hours: 1,
    title: L("مواعيد بكرة لأهل البيت", "Tomorrow's appointments for the family"),
    text: L("ساعد الكبار في العيلة والجيران يحجزوا ميعاد من الموبايل بالليل بدل ما يقفوا في الدور الصبح. إنت بتساعد في الحجز بس، من غير أي رأي طبي.", "Help older relatives and neighbours book an appointment by phone at night instead of queuing in the morning. You help with booking only and give no medical opinion."),
    first: L("اسأل حد كبير في العيلة لو عنده ميعاد مأجله، واحجزه معاه وهو جنبك.", "Ask an older relative about an appointment they keep putting off and book it with them beside you."),
  },
  {
    id: 21, group: "services", budget: "medium", skill: "some", hours: 4,
    title: L("عجلة الحي", "The neighbourhood bicycle"),
    text: L("توصيل بالعجلة لتلات محلات في نفس الشارع، بدعوة منهم. مشاوير قصيرة، بنزين صفر، وشنطة حرارية. اتفق على أجر المشوار والتأمين على الطلب من الأول.", "Bicycle delivery for three shops on one street, by their invitation. Short trips, no fuel and an insulated bag. Agree the fee per trip and who covers damaged orders before you start."),
    first: L("لف المربع بالعجلة الساعة ١٠ بالليل واحسب أبعد نقطة بتاخد كام دقيقة.", "Ride around the block at ten at night and time how long the furthest point takes."),
  },
  /* ---------- games ---------- */
  {
    id: 22, group: "games", budget: "zero", skill: "none", hours: 1,
    title: L("الرابع الناقص", "The missing fourth"),
    text: L("عدة سهرة كاملة لأربعة: دومينو وكوتشينة وورقة نقط. الرسالة بتتبعت الخميس العصر قبل ما الناس تتفق، مش بعد ما تزهق.", "Everything four people need for an evening: dominoes, cards and a score sheet. The message goes out on Thursday afternoon, before people make plans, not after they get bored."),
    first: L("اعمل ورقة نقط بسيطة على الموبايل، وابعتها هدية مع أول لينك.", "Make a simple score sheet on your phone and send it as a gift with your first link."),
  },
  {
    id: 23, group: "games", budget: "medium", skill: "none", hours: 2,
    title: L("إيجار بورد جيمز بالليلة", "Board games by the night"),
    text: L("خمس ألعاب بتتأجر من ٨ بالليل لتاني يوم العصر، بمبلغ تأمين بيرجع. قبل كل خروجة عدّ القطع قدام الزبون وصوّرها.", "Five games rented from eight in the evening until the next afternoon, with a deposit that is returned. Before each loan, count the pieces in front of the customer and take a photo."),
    first: L("عدّ قطع اللعب اللي عندك في البيت واكتب ورقة محتويات لكل واحدة.", "Count the pieces of the games you own and write a contents list for each."),
  },
  {
    id: 24, group: "games", budget: "small", skill: "some", hours: 2,
    title: L("مسابقة العيلة على مقاسك", "A quiz about your own family"),
    text: L("أربعين كارت أسئلة عن العيلة نفسها: مين أكتر واحد بيتأخر؟ خالو كان بيشتغل إيه زمان؟ بتاخد المعلومات من فرد واحد وتطبعها لعيد ميلاد أو لمّة.", "Forty question cards about the family itself: who is always late, what did uncle do before he retired? One relative gives you the facts and you print the set for a birthday or gathering."),
    first: L("اكتب عشر أسئلة عن عيلتك إنت وجرّبهم على العشا الليلة.", "Write ten questions about your own family and try them at dinner tonight."),
  },
  {
    id: 25, group: "games", budget: "small", skill: "none", hours: 2,
    title: L("علبة «مفيش شاشة»", "The no-screen box"),
    text: L("لعيال زهقوا من التابلت قبل النوم: مكعبات أو بازل، وورق رسم، وتلات تحديات مكتوبة. اكتب السن المناسب من على علبة اللعبة نفسها، متخمنش.", "For children bored of the tablet before bed: blocks or a puzzle, drawing paper and three written challenges. Copy the age guidance from the toy's own box; do not guess it."),
    first: L("اكتب تلات تحديات تنفع في الصالة، وجرّبهم مع طفل في العيلة بوجود أهله.", "Write three challenges that work in a living room and try them with a child in the family, with their parents there."),
  },
  {
    id: 26, group: "games", budget: "medium", skill: "some", hours: 4,
    title: L("دوري الطاولة بتاع القهوة", "The café backgammon league"),
    text: L("اتفق مع كافيه على دوري طاولة أو شطرنج في ليلة هادية. اللاعيبة بيدفعوا للكافيه تمن القعدة والمشاريب بس، والجايزة هدية صغيرة معلنة من الكافيه، ومفيش أي رهان.", "Agree with a café on a backgammon or chess league on a slow night. Players pay the café for a table and drinks, the prize is a small announced gift from the café, and nobody bets anything."),
    first: L("اسأل صاحب كافيه: «أهدى ليلة عندك إمتى؟»، وارسم جدول لتمن لاعيبة.", "Ask a café owner which night is quietest and draw up a table for eight players."),
  },
  {
    id: 27, group: "games", budget: "zero", skill: "none", hours: 1,
    title: L("بازل السهرة الطويلة", "The long-weekend puzzle"),
    text: L("ترشيح بازل حسب عدد الأيام: ليلة، ويك إند، أو أسبوع. اللي بيشتري عايز يعرف هتاخد وقت قد إيه، مش عدد القطع بس.", "Recommend puzzles by how long they last: a night, a weekend or a week. Buyers want to know the time, not only the number of pieces."),
    first: L("اسأل اتنين خلّصوا بازل قبل كده: كام قطعة وخد كام ليلة؟ واكتب إجاباتهم.", "Ask two people who have finished a puzzle how many pieces it had and how many nights it took. Write down the answers."),
  },
  /* ---------- crafts ---------- */
  {
    id: 28, group: "crafts", budget: "small", skill: "craft", hours: 4,
    title: L("كروت مناسبات بخط الإيد", "Hand-lettered cards"),
    text: L("خمس جمل مصرية بخطك لأعياد الميلاد والنجاح والاعتذار. تتطلب بالليل وتتسلم تاني يوم مع أي هدية. الاعتذار ده بالذات سوقه مش بينام.", "Five Egyptian phrases in your own lettering for birthdays, graduations and apologies. Ordered at night and handed over the next day with a gift. Apologies, in particular, keep late hours."),
    first: L("اكتب جملة اعتذار واحدة على ورق تقيل، وصوّرها بنور أباجورة.", "Letter one apology on heavy paper and photograph it by lamplight."),
  },
  {
    id: 29, group: "crafts", budget: "medium", skill: "craft", hours: 4,
    title: L("محفظة جلد باسمين", "A leather wallet with two initials"),
    text: L("موديل واحد، لونين جلد، وحرفين محفورين. اقفل الطلبات على عدد تقدر تخيّطه في الأسبوع، واكتب ميعاد التسليم بجد.", "One design, two leather colours, two stamped initials. Cap orders at what you can stitch in a week and state a delivery date you will really meet."),
    first: L("اعمل محفظة واحدة من أولها لآخرها واكتب وقت كل مرحلة.", "Make one wallet from start to finish and note the time each stage takes."),
  },
  {
    id: 30, group: "crafts", budget: "small", skill: "craft", hours: 2,
    title: L("تصليح هدومك المفضلة", "Mending the favourite one"),
    text: L("سوستة، زرار، تقصير بنطلون. استلام بالليل من البيوت القريبة وتسليم بعد يومين. قايمة أسعار من ست سطور ومفيش غيرها.", "A zip, a button, a trouser hem. Collect from nearby homes in the evening and return two days later. A price list of six lines and nothing else."),
    first: L("اكتب الست خدمات وأسعارهم، وعلّق الورقة في مدخل العمارة بعد استئذان البواب والسكان.", "Write six services with prices and pin the sheet in your entrance hall, with the residents' permission."),
  },
  {
    id: 31, group: "crafts", budget: "small", skill: "craft", hours: 4,
    title: L("كوفية بالطلب", "A scarf made to order"),
    text: L("الزبون يختار لونين من تلات صور، والتريكو يخلص في أسبوع. ابعت صورة في النص. اللي شاف الكوفية وهي بتطول بيستناها بحب.", "The customer picks two colours from three photos and you knit it within a week. Send one picture halfway. People wait more happily for something they have watched grow."),
    first: L("اشتغل مربع صغير بلونين، قيسه، واحسب خيط الكوفية كلها منه.", "Knit a small two-colour square, measure it and work out the yarn for a full scarf."),
  },
  {
    id: 32, group: "crafts", budget: "small", skill: "craft", hours: 4,
    title: L("يافطات صغيرة للبيوت", "Small painted signs for homes"),
    text: L("يافطة خشب بخط اليد لباب أوضة أو مطبخ: «هنا بتتعمل أحلى قهوة». كلمتين أو تلاتة، من غير أي علامة تجارية ولا شخصية كرتون.", "A hand-painted wooden sign for a bedroom door or kitchen: “The good coffee is made here”. A few words, with no brands or cartoon characters."),
    first: L("ارسم الجملة بالرصاص على كرتونة بنفس المقاس، وعلّقها على باب أوضتك ليلة.", "Pencil the phrase on card at full size and live with it on your own door for a night."),
  },
  {
    id: 33, group: "crafts", budget: "medium", skill: "craft", hours: 4,
    title: L("شنطة قماش من هدوم قديمة", "A tote from an old shirt"),
    text: L("الزبون يديك قميص له ذكرى، يرجع له شنطة. صوّر القماش قبل القص، وخد موافقته المكتوبة على مكان الجيب والقصّة. مفيش قص تاني بعد الأولاني.", "The customer brings a shirt with a memory and gets back a bag. Photograph the fabric first and have them approve, in writing, where the pocket and cuts go. There is no uncutting."),
    first: L("خيّط واحدة من قميص قديم عندك، وصوّر القبل والبعد.", "Sew one from an old shirt of your own and photograph before and after."),
  },
  {
    id: 34, group: "crafts", budget: "small", skill: "some", hours: 2,
    title: L("عدة أول غرزة", "The first-stitch kit"),
    text: L("إبر وخيط وقماش متقصص وورقة خطوات لحاجة واحدة بتخلص في ليلة، زي كيس نضارة. إنت مش بتبيع خامات، إنت بتبيع سهرة فيها حاجة بتخلص.", "Needles, thread, cut fabric and one sheet of steps for a project that finishes in an evening, such as a glasses case. You are not selling materials, you are selling an evening with something finished at the end."),
    first: L("اكتب خطوات كيس النضارة في سبع سطور وخلّي حد عمره ما خيّط يجرّبهم.", "Write the steps for a glasses case in seven lines and have someone who has never sewn try them."),
  },
  /* ---------- learning ---------- */
  {
    id: 35, group: "learning", budget: "zero", skill: "some", hours: 1,
    title: L("ساعة محادثة إنجليزي على القهوة", "An hour of English over coffee"),
    text: L("أربعة أشخاص، ترابيزة في كافيه، وموضوع واحد في الليلة. من غير منهج ومن غير وعود بالطلاقة. الهدف إنك تتكلم، مش تتصلّح كل كلمة.", "Four people, a café table and one topic a night. No syllabus and no promises of fluency. The point is to speak, not to be corrected on every word."),
    first: L("اختار موضوع واحد واكتب له ست أسئلة مفتوحة، واسأل كافيه عن أهدى ساعة.", "Choose one topic, write six open questions and ask a café for its quietest hour."),
  },
  {
    id: 36, group: "learning", budget: "zero", skill: "some", hours: 2,
    title: L("الموبايل للكبار", "Phones for parents"),
    text: L("حصة في البيت بوجود العيلة: مكالمة فيديو، تكبير الخط، وإزاي تعرف رسالة النصب. ورقة بخط كبير بتفضل معاهم. إياك تطلب باسورد أو كود.", "A lesson at home with the family present: video calls, larger text and how to spot a scam message. Leave a sheet in large print. Never ask for a password or a code."),
    first: L("علّم حد من أهلك حاجة واحدة الليلة، واكتب الخطوات بكلامه هو.", "Teach one of your own parents one thing tonight and write the steps in their words."),
  },
  {
    id: 37, group: "learning", budget: "small", skill: "craft", hours: 2,
    title: L("خط عربي للمبتدئين بعد العشا", "Arabic lettering after dinner"),
    text: L("ورشة لستة أفراد: قلم وورق وحرف واحد في الليلة. كل واحد يروّح باسمه مكتوب بإيده، حتى لو الواو طالعة مايلة شوية.", "A workshop for six: a pen, paper and one letter a night. Everyone goes home with their own name in their own hand, even if one letter leans a little."),
    first: L("جهّز ورقة تمرين لحرف واحد وجرّبها على حد خطه وحش وبيعترف.", "Prepare a practice sheet for one letter and test it on someone who admits to terrible handwriting."),
  },
  {
    id: 38, group: "learning", budget: "zero", skill: "some", hours: 1,
    title: L("مراجعة ليلة الامتحان", "The night-before review"),
    text: L("ساعة واحدة لمادة إنت شاطر فيها: أهم عشر مسائل وإزاي تتحل، وبعدها نوم. لو الطالب قاصر، الحصة بموافقة أهله وبوجودهم. ومفيش وعد بدرجة.", "One hour on a subject you know well: ten important problems and how to approach them, then sleep. If the student is a minor, do it with their parents' agreement and presence. No promised grades."),
    first: L("اختار مادة واحدة وحل فيها عشر مسائل على ورق بخط مفهوم.", "Choose one subject and solve ten problems on paper in handwriting others can read."),
  },
  {
    id: 39, group: "learning", budget: "zero", skill: "some", hours: 2,
    title: L("إكسل لصاحب المحل", "Spreadsheets for a shopkeeper"),
    text: L("بعد ما الباب ينزل، ساعتين مع تاجر على أرقامه هو: جدول تكلفة وسعر ومكسب لعشرين صنف. اللي بيشوف رقمه بعينه بيتعلم أسرع.", "Once the shutter is down, spend two hours with a shop owner on their own figures: a sheet with cost, price and what is left for twenty items. People learn faster when the numbers are theirs."),
    first: L("اعمل الجدول بأرقام وهمية وخلّيه يحسب نصيب المنصة لوحده.", "Build the sheet with made-up figures and have it work out the platform fee by itself."),
  },
  {
    id: 40, group: "learning", budget: "small", skill: "some", hours: 4,
    title: L("ورشة قهوة في الكافيه بعد القفل", "A coffee class after closing"),
    text: L("الكافيه بيقفل والمكنة لسه سخنة. ورشة لستة عن الطحن والكنكة والتقديم، وكل واحد ياخد كيس بن معاه. اتفق مع صاحب المكان على الخامات والنضافة قبل السعر.", "The café has closed and the machine is still warm. A class for six on grinding, the kanaka and serving, with a bag of coffee to take home. Agree materials and cleaning with the owner before you talk about price."),
    first: L("اكتب خطة الساعتين في خمس سطور وابعتها لصاحب كافيه تعرفه.", "Write the two-hour plan in five lines and send it to a café owner you know."),
  },
];
