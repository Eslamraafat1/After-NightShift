import { brand } from "@/config/brand";
import { L, type Both } from "./pick";

export type LegalSlug = "privacy" | "terms" | "seller-terms" | "returns" | "delete-account";
export interface LegalDoc { title: Both; intro: Both; updated: string; sections: { h: Both; p: Both[] }[] }

const ar = (n: number) => n.toLocaleString("ar-EG");
const nameAr = brand.name.ar;
const nameEn = brand.name.en;
const fee = brand.fees.platformBps / 100;
const cap = brand.fees.marginCapBps / 100;
const days = brand.attributionDays;
const back = brand.returnDays;
const updated = "2026-12-25";

/** Marks a line that waits for the lawyer or for the owner's details. The page shows it like any other line. Search for `awaitingLawyer(` to find them all; when a line gets its final text, turn it back into L(. */
const awaitingLawyer = L;
const { ar: draftAr, en: draftEn } = awaitingLawyer(
  "هذه مسودة قيد المراجعة القانونية وليست نصًا نهائيًا. وسيضيف مالك المنصة بيانات الشركة المشغِّلة المسجَّلة وعنوانها ووسائل التواصل الرسمية قبل الإطلاق.",
  "This is a draft pending legal review, not a final text. The owner will add the operating company's registered details, address and official contacts before launch.",
);

export const legalDocs: Record<LegalSlug, LegalDoc> = {
  privacy: {
    title: L("سياسة الخصوصية", "Privacy policy"),
    intro: L(`توضح هذه السياسة ما تجمعه منصة ${nameAr} من بيانات، ولماذا، ومن يطّلع عليها، وما خياراتك بشأنها. ${draftAr}`, `This policy explains what ${nameEn} collects, why, who can see it and what choices you have. ${draftEn}`),
    updated,
    sections: [
      { h: L("من المسؤول عن بياناتك", "Who is responsible for your data"), p: [
        awaitingLawyer("الشركة المشغِّلة للمنصة مسؤولة عن البيانات التي تُجمع من خلال الموقع والتطبيق. وستُدرج هنا بياناتها المسجَّلة ووسيلة التواصل الخاصة بالخصوصية قبل الإطلاق.", "The company operating the platform is responsible for data collected through the website and app. Its registered details and a privacy contact will be listed here before launch."),
        L("يتلقى التاجر الذي يورّد طلبك البيانات اللازمة لتنفيذه، ويتحمل بدوره مسؤولية استخدامها لهذا الغرض دون غيره.", "The shop supplying your order receives the data needed to fulfil it and is itself responsible for using it for that purpose only."),
      ] },
      { h: L("البيانات التي تقدمها لنا", "Data you give us"), p: [
        L("الحساب: الاسم، والبريد الإلكتروني، وكلمة المرور في صورة مُجزَّأة لا يمكن قراءتها، ورقم الهاتف إن أضفته، واللغة المفضلة.", "Account: name, email, a password stored as a hash we cannot read, your phone number if you add one, and preferred language."),
        L("الطلبات، ومنها طلبات الزوار دون حساب: اسم المستلم، والهاتف، والمدينة، والمنطقة، والعنوان، والملاحظات، وموقع جغرافي يُستخدم لحساب التوصيل. وعند اختيار منطقة من القائمة في الموقع نستخدم مركز المنطقة لا موقع جهازك.", "Orders, including guest orders: recipient, phone, city, area, address, notes and coordinates used to price delivery. When you choose an area from the list on the website, we use the centre of that area, not your device's location."),
        L("محتوى تكتبه: الرسائل، والتقييمات، والبلاغات، وأسباب الإرجاع، ونماذج التواصل، والاشتراك في النشرة البريدية.", "Content you write: messages, reviews, reports, return reasons, contact forms and newsletter sign-ups."),
        L("الحجوزات: الاسم ورقم الهاتف فقط. ونرجو عدم إرسال أي معلومات صحية من خلال المنصة.", "Bookings: a name and phone number only. Please do not send health information through the platform."),
      ] },
      { h: L("بيانات إضافية بحسب دورك", "Extra data depending on your role"), p: [
        L("التاجر: اسم النشاط ووصفه ونوعه وهاتفه وموقعه وسياساته وأعضاء فريقه، وأي مستندات تُطلب للتحقق.", "Shops: business name, description, trade, phone, location, policies, team members and any documents requested for verification."),
        L("البائع والوسيط: الاسم المعروض، وصفحة المتجر، ووسيلة استلام المستحقات مثل رقم المحفظة أو الحساب، وسجل المستحقات.", "Sellers and connectors: display name, store page, payout details such as a wallet or account number, and a record of what is due."),
        L("مندوب التوصيل: نوع المركبة، وحالة التوصيلات، والنقد المحصَّل، وآخر موقع أثناء توصيل نشط فقط. ويُحذف الموقع عند انتهاء التوصيل.", "Riders: vehicle type, delivery status, cash collected and the latest position during an active delivery only. The position is removed when the delivery ends."),
        L("الشخص المُرشَّح: يرسل الوسيط الاسم والهاتف ووصف الحاجة بعد إقراره بحصوله على موافقة صاحب البيانات.", "Referred people: a connector sends a name, phone and description of the need after declaring that the person agreed."),
      ] },
      { h: L("بيانات تُسجَّل تلقائيًا", "Data recorded automatically"), p: [
        L("عند تسجيل الدخول نحفظ عنوان بروتوكول الإنترنت ونوع المتصفح أو الجهاز مع الجلسة، لأغراض الأمان.", "When you sign in, we store the IP address and the browser or device type with your session, for security."),
        L("نستخدم عدّادات مؤقتة مرتبطة بصورة مُجزَّأة من عنوان الشبكة أو برقم الهاتف أو الحساب للحد من إساءة الاستخدام.", "We use short-lived counters linked to a hashed network address, a phone number or an account to limit abuse."),
        L("نحفظ سجلًا بتغيّر حالات الطلبات وبإجراءات موظفي الإدارة على المنصة.", "We keep a record of order status changes and of actions taken by platform staff."),
      ] },
      { h: L("ملفات الارتباط والتخزين على جهازك", "Cookies and storage on your device"), p: [
        L("ضروري: ملف ارتباط الجلسة لإبقائك مسجَّل الدخول، وتخزين محلي لمحتويات الحقيبة واختيارك بشأن ملفات الارتباط وتفضيلات العرض مثل المظهر والحركة والصوت.", "Essential: a session cookie that keeps you signed in, and local storage for your bag, your cookie choice and display preferences such as theme, motion and sound."),
        L("تُحفظ كذلك على جهازك آخر المنتجات التي شاهدتها وما تجرّبه في الصفحة الرئيسية، لتجدها عند عودتك. ويمكنك مسحها من بيانات المتصفح.", "The products you viewed last and what you try out on the home page are also kept on your device, so that you find them when you return. You can clear them in your browser's site data."),
        L(`اختياري بموافقتك: معرّف عشوائي يبقى على جهازك حتى ${ar(30)} يومًا، ويتيح نسبة الطلب إلى رابط البائع الذي وصلت من خلاله خلال ${ar(days)} أيام. وإن لم توافق فلا يُنشأ هذا المعرّف ولا يُنسب الطلب إلى أي بائع، ويظل بإمكانك الشراء.`, `Optional, with your consent: a random id that stays on your device for up to 30 days and lets us credit an order to the seller's link you came from within ${days} days. If you decline, the id is not created and no seller is credited. You can still buy.`),
        L("يمكنك تغيير اختيارك في أي وقت من تفضيلات الموقع.", "You can change your choice at any time in the site preferences."),
      ] },
      { h: L("لماذا نستخدم البيانات", "Why we use data"), p: [
        L("لتنفيذ الطلبات والحجوزات والتوصيل والإرجاع ورد المبالغ، ولحساب مستحقات كل طرف وصرفها.", "To carry out orders, bookings, deliveries, returns and refunds, and to calculate and pay what each party is due."),
        L("لإرسال رموز التحقق والإشعارات المتعلقة بطلبك، وللرد على رسائلك.", "To send verification codes and notifications about your order, and to answer your messages."),
        L("لحماية المنصة من الاحتيال. وقد يُعلَّم طلب آليًا للمراجعة، لكن القرار يتخذه شخص ولا تُصادر أي مستحقات آليًا.", "To protect the platform from fraud. An order may be flagged automatically, but a person decides and nothing is confiscated automatically."),
        awaitingLawyer("لا نبيع بياناتك الشخصية. ويُراجع الأساس القانوني لكل استخدام مع المستشار القانوني قبل اعتماد هذا النص.", "We do not sell your personal data. The legal basis for each use will be confirmed with counsel before this text is adopted."),
      ] },
      { h: L("من يطّلع على بيانات طلبك", "Who sees your order data"), p: [
        L("التاجر المورّد ومندوب التوصيل المعيَّن: الاسم والهاتف والعنوان وما يلزم للتنفيذ.", "The supplying shop and the assigned rider: name, phone, address and what is needed to fulfil the order."),
        L("البائع الذي وصلت من خلال رابطه: الاسم الأول وحالة الطلب ونصيبه، دون الهاتف أو العنوان.", "The seller whose link you used: first name, order status and their share, without your phone or address."),
        L("من يملك رابط التتبع: الاسم الأول والمنطقة والمحتويات والحالة. لذا يُرجى عدم نشره.", "Anyone with the tracking link: first name, area, contents and status. Please do not publish it."),
        L("موظفو الدعم والمالية والإدارة: بالقدر الذي تتطلبه مهامهم.", "Support, finance and administration staff: as far as their duties require."),
      ] },
      { h: L("مقدمو الخدمات", "Service providers"), p: [
        awaitingLawyer("قد نستعين بمقدمي خدمات للدفع الإلكتروني، والرسائل القصيرة، والبريد، وواتساب، والإشعارات، والشحن، والاستضافة وحفظ الملفات. ويتلقى كل منهم ما يلزم لخدمته فقط. وستُنشر أسماؤهم وأماكن معالجتهم للبيانات قبل الإطلاق.", "We may use providers for online payment, text messages, email, WhatsApp, push notifications, shipping, hosting and file storage. Each receives only what its service needs. Their names and processing locations will be published before launch."),
        L("تُدخل بيانات البطاقة في صفحة مزوّد الدفع. ولا نستقبل رقم البطاقة الكامل ولا رمز الأمان ولا نحفظهما.", "Card details are entered on the payment provider's page. We do not receive or store the full card number or security code."),
        L("قد نفصح عن بيانات إذا ألزمنا القانون بذلك، وبالقدر المطلوب.", "We may disclose data where the law requires it, and only to that extent."),
      ] },
      { h: L("مدة الاحتفاظ", "How long we keep data"), p: [
        L("تنتهي صلاحية رمز التحقق خلال خمس دقائق ولا يُحفظ نصه الأصلي. ولا تُستخدم نقرات الروابط في احتساب نصيب البائع بعد انقضاء مدة الاحتساب.", "A verification code expires after five minutes and its original text is not stored. Link visits are not used to credit a seller after the credit period ends."),
        L("تُحفظ سجلات الطلبات والقيود المالية لأن الحسابات يجب أن تظل متوازنة وقابلة للمراجعة.", "Order and financial records are kept because accounts must remain balanced and open to review."),
        awaitingLawyer("لم تُحدد بعد مدة نهائية لكل نوع آخر من البيانات، وسيحددها المالك مع المستشار القانوني قبل اعتماد هذه السياسة.", "Final periods for other kinds of data have not been set. The owner will decide them with counsel before this policy is adopted."),
      ] },
      { h: L("حماية البيانات", "How we protect data"), p: [
        L("نحفظ كلمات المرور ورموز التحقق في صورة لا يمكن قراءتها، ونقيّد الوصول بحسب الدور والملكية، ونسجّل الإجراءات الإدارية المؤثرة، ونستخدم أكواد تتبع يصعب تخمينها.", "Passwords and verification codes are stored in unreadable form, access is limited by role and ownership, significant administrative actions are logged, and tracking codes are hard to guess."),
        L("لا يوجد نظام آمن بصورة مطلقة. وفي حال وقوع حادث يمس بياناتك سنتخذ إجراءات الإخطار التي يوجبها القانون.", "No system is perfectly secure. If an incident affects your data, we will give the notices the law requires."),
      ] },
      { h: L("حقوقك وخياراتك", "Your rights and choices"), p: [
        L("يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها، وسحب موافقتك على المعرّف الاختياري، وإلغاء النشرة البريدية. وقد يمنحك القانون حقوقًا أخرى.", "You can ask to see, correct or delete your data, withdraw consent for the optional id and leave the newsletter. The law may give you further rights."),
        L("نتحقق من هوية مقدم الطلب قبل تنفيذه، حمايةً لصاحب الحساب.", "We check who is asking before acting, to protect the account holder."),
        L("تجد تفاصيل حذف الحساب وما يبقى بعده في صفحة حذف الحساب.", "The account deletion page explains what is removed and what remains."),
      ] },
      { h: L("القُصَّر", "Minors"), p: [
        awaitingLawyer("لا تستهدف المنصة الأطفال. وسيُحدد الحد الأدنى للعمر وأحكام موافقة ولي الأمر بعد المراجعة القانونية.", "The platform is not aimed at children. The minimum age and rules on parental consent will be set after legal review."),
        L("إذا علمت أن طفلًا قدّم بيانات دون موافقة ولي أمره فراسلنا لمراجعتها.", "If you learn that a child has given us data without a parent's consent, write to us and we will review it."),
      ] },
      { h: L("تعديل السياسة والتواصل", "Changes and contact"), p: [
        L("سنحدّث التاريخ أعلى الصفحة عند أي تعديل، ونُخطر أصحاب الحسابات بالتغييرات الجوهرية بوسيلة مناسبة.", "We will update the date at the top when this policy changes and give account holders suitable notice of significant changes."),
        awaitingLawyer("للاستفسارات أو الشكاوى استخدم صفحة التواصل إلى حين نشر وسيلة التواصل الرسمية الخاصة بالخصوصية.", "For questions or complaints, use the contact page until the official privacy contact is published."),
      ] },
    ],
  },

  terms: {
    title: L("شروط الاستخدام", "Terms of use"),
    intro: L(`تنظّم هذه الشروط استخدام منصة ${nameAr} للتصفح والشراء والحجز والبيع. ${draftAr}`, `These terms cover browsing, buying, booking and selling on ${nameEn}. ${draftEn}`),
    updated,
    sections: [
      { h: L("دور المنصة", "What the platform does"), p: [
        L("تتيح المنصة للتجار عرض منتجاتهم وخدماتهم، وللبائعين مشاركتها، وللمشترين طلبها. ويظهر اسم التاجر المورّد قبل تأكيد الطلب.", "The platform lets shops list products and services, sellers share them and buyers order them. The supplying shop is named before an order is confirmed."),
        L("التاجر هو مورّد المنتج أو الخدمة والمسؤول عن توفره ومطابقته وتجهيزه. ولا يخل ذلك بأي مسؤولية يفرضها القانون على المنصة.", "The shop supplies the product or service and is responsible for its availability, conformity and preparation. This does not remove any responsibility the law places on the platform."),
      ] },
      { h: L("الحساب", "Your account"), p: [
        L("يمكن الشراء دون حساب. وعند إنشاء حساب يجب تقديم بيانات صحيحة والمحافظة على سرية وسائل الدخول.", "You can buy without an account. If you create one, give accurate details and keep your sign-in methods private."),
        L("لا يطلب منك موظفونا كلمة المرور أو رمز التحقق. أبلغنا فورًا إذا اشتبهت في استخدام غير مصرّح به.", "Our staff will not ask for your password or verification code. Tell us promptly if you suspect unauthorised use."),
        awaitingLawyer("ستُحدد شروط السن والأهلية القانونية بعد المراجعة القانونية.", "Requirements on age and legal capacity will be set after legal review."),
      ] },
      { h: L("الأسعار والعروض الليلية", "Prices and night offers"), p: [
        L("يُعرض السعر النهائي ورسوم التوصيل قبل التأكيد، بالجنيه المصري. وقد يتضمن السعر في متجر البائع هامشًا يضيفه في حدود السقف المعلن.", "The final price and delivery fee are shown in Egyptian pounds before you confirm. A price in a seller's store may include a margin within the published cap."),
        L("تسري عروض الليل في الأيام والساعات المحددة لها بتوقيت القاهرة ووفق ساعة خوادم المنصة. وبانتهاء العرض يعود السعر المعتاد.", "Night offers apply on their stated days and hours, in Cairo time by the platform's server clock. When an offer ends, the normal price returns."),
        L("إذا تغيّر الإجمالي أثناء إتمام الطلب فلن يُقبل الطلب إلا بعد عرض المبلغ الجديد وموافقتك عليه.", "If the total changes during checkout, the order is not accepted until you have seen and agreed to the new amount."),
      ] },
      { h: L("تأكيد الطلب", "Confirming an order"), p: [
        L("يُسجَّل الطلب عند إرساله، ثم يؤكده التاجر أو يعتذر عنه. وإذا شملت الحقيبة أكثر من تاجر أُنشئ طلب مستقل لكل منهم برسوم توصيل مستقلة.", "An order is recorded when you place it, then the shop confirms or declines it. A bag with several shops becomes a separate order for each, with its own delivery fee."),
        awaitingLawyer("ستُحدد اللحظة التي ينعقد فيها عقد البيع بعد المراجعة القانونية.", "The exact moment a sales contract is formed will be stated after legal review."),
      ] },
      { h: L("الدفع", "Payment"), p: [
        L("يتاح الدفع نقدًا عند الاستلام لدى التجار الذين يقبلونه، أو إلكترونيًا من خلال مزوّد دفع.", "You can pay cash on delivery where the shop accepts it, or online through a payment provider."),
        L("في الدفع الإلكتروني تُحجز الكمية لمدة خمس عشرة دقيقة. وإذا لم يكتمل الدفع يُلغى الطلب ويعود المخزون للبيع.", "For online payment, stock is held for fifteen minutes. If payment is not completed, the order is cancelled and the stock goes back on sale."),
      ] },
      { h: L("التوصيل والتسليم", "Delivery and handover"), p: [
        L("يحدد التاجر نطاقات التوصيل ورسومها والحد الأدنى للطلب. وأي وقت متوقع هو تقدير ما لم يلتزم التاجر بموعد محدد.", "The shop sets its delivery zones, fees and minimum orders. Any expected time is an estimate unless the shop commits to a specific one."),
        L("يظهر رمز الاستلام للمشتري أثناء التوصيل، ويُقدَّم للمندوب عند تسلّم الطلب. وتقديمه لا يُسقط حقك في الإبلاغ عن عيب أو نقص.", "The delivery code appears while the order is on its way and is given to the rider at handover. Giving it does not remove your right to report a fault or a missing item."),
      ] },
      { h: L("الإلغاء والإرجاع", "Cancellation and returns"), p: [
        L("يمكن للمشتري إلغاء الطلب بنفسه قبل بدء التجهيز. وبعد ذلك يكون الإلغاء من خلال التاجر أو الدعم.", "A buyer can cancel before preparation starts. After that, cancellation goes through the shop or support."),
        L("تخضع المرتجعات لسياسة التاجر المعروضة وقت الطلب ولصفحة المرتجعات، دون الانتقاص من حقوق المستهلك المقررة قانونًا.", "Returns follow the shop's policy shown at the time of the order and the returns page, without reducing consumer rights under the law."),
      ] },
      { h: L("الحجوزات والخدمات", "Bookings and services"), p: [
        L("يُرسل الحجز كطلب، ولا يصبح مؤكدًا إلا بعد موافقة مقدم الخدمة. ومقدم الخدمة وحده مسؤول عن تنفيذها وعن تراخيصه.", "A booking is sent as a request and is confirmed only once the provider accepts it. The provider alone is responsible for the service and for its licences."),
        L("تقتصر العيادات على عرض المواعيد. ولا تقدم المنصة استشارات طبية، ولا تصلح لحالات الطوارئ.", "Clinics may list appointments only. The platform gives no medical advice and must not be used in an emergency."),
      ] },
      { h: L("المحظورات", "What is not allowed"), p: [
        L("يُحظر عرض البضائع المسروقة أو المقلّدة، والأدوية والادعاءات العلاجية، والمشروبات الكحولية، والتبغ، والأسلحة، والمقامرة، وكل ما يحظره القانون أو سياسة المنصة.", "Do not list stolen or counterfeit goods, medicines or treatment claims, alcohol, tobacco, weapons, gambling or anything prohibited by law or platform policy."),
        L("يُحظر انتحال الصفة، والتقييمات المصطنعة، والطلبات الوهمية، وجمع بيانات المستخدمين، ومحاولة تعطيل المنصة أو اختراقها.", "Do not impersonate others, fabricate reviews, place fake orders, harvest user data or try to disrupt or break into the platform."),
      ] },
      { h: L("المحتوى والتقييمات", "Content and reviews"), p: [
        L("تبقى مالكًا لمحتواك، وتمنح المنصة إذنًا بعرضه بالقدر اللازم لتشغيل الخدمة. ويجب أن تملك حق استخدام ما تنشره من صور ونصوص.", "You keep ownership of your content and permit the platform to display it as needed to run the service. You must have the right to use the images and text you post."),
        L("تُقبل التقييمات من حسابات تسلّمت المنتج، وتُراجع قبل نشرها.", "Reviews are accepted from accounts that received the item and are checked before publication."),
      ] },
      { h: L("الإبلاغ والإيقاف", "Reports and suspension"), p: [
        L("يمكن الإبلاغ عن منتج أو متجر أو تاجر أو تقييم. ويراجع البلاغات شخص، وقد يُرفض المحتوى أو يُزال أو يُوقف الحساب بحسب خطورة المخالفة.", "You can report a product, store, shop or review. A person looks at each report, and content may be refused or removed, or an account suspended, depending on how serious the breach is."),
        L("نوضح سبب القرار كلما أمكن ذلك، ويمكن طلب إعادة النظر فيه من خلال صفحة التواصل.", "Where possible we give the reason for a decision, and you can ask for a review through the contact page."),
      ] },
      { h: L("المسؤولية وتوافر الخدمة", "Liability and availability"), p: [
        L("نعمل على إتاحة المنصة باستمرار، لكننا لا نضمن خلوها من الانقطاع أو الخطأ.", "We work to keep the platform available but do not guarantee that it will be free of interruptions or errors."),
        awaitingLawyer("ستُصاغ حدود المسؤولية بمعرفة المستشار القانوني، ولن تستبعد ما لا يجيز القانون استبعاده.", "Limits of liability will be drafted by counsel and will not exclude anything the law does not allow to be excluded."),
      ] },
      { h: L("القانون الواجب التطبيق والنزاعات", "Governing law and disputes"), p: [
        L("نشجع على التواصل معنا أولًا لحل أي خلاف وديًا. ولا يمنعك ذلك من اللجوء إلى الجهات المختصة.", "We encourage you to contact us first so a disagreement can be settled amicably. This does not stop you from going to the competent authorities."),
        awaitingLawyer("سيُحدد القانون الواجب التطبيق والجهة القضائية المختصة بعد المراجعة القانونية.", "The governing law and competent courts will be specified after legal review."),
      ] },
      { h: L("تعديل الشروط", "Changes to these terms"), p: [
        L("تسري على كل طلب الأسعار والسياسات التي كانت معروضة وقت إنشائه. ولا تغيّر التعديلات اللاحقة الطلبات السابقة.", "Each order keeps the prices and policies shown when it was placed. Later changes do not alter earlier orders."),
        L("ننشر أي تعديل مع تاريخه، ونُخطر أصحاب الحسابات بالتغييرات الجوهرية بوسيلة مناسبة.", "We publish every change with its date and give account holders suitable notice of significant ones."),
      ] },
    ],
  },

  "seller-terms": {
    title: L("شروط البائعين والوسطاء", "Seller and connector terms"),
    intro: L(`تسري هذه الشروط على كل من يفتح متجرًا كبائع أو يرشّح عملاء كوسيط على ${nameAr}، إضافةً إلى شروط الاستخدام. ${draftAr}`, `These terms apply to anyone who opens a seller store or refers customers as a connector on ${nameEn}, in addition to the terms of use. ${draftEn}`),
    updated,
    sections: [
      { h: L("طبيعة العلاقة", "The relationship"), p: [
        L("يعمل البائع أو الوسيط لحسابه الخاص، ويختار ما يعرضه ومتى يعمل. ولا يُقصد بهذه الشروط إنشاء علاقة عمل، مع مراعاة ما يقرره القانون.", "A seller or connector works independently and chooses what to offer and when. These terms are not intended to create employment, subject to what the law provides."),
        L("لا يملك البائع تمثيل المنصة أو التاجر أو التعهد نيابةً عنهما بما لم يعلناه.", "A seller may not represent the platform or a shop, or make commitments on their behalf that they have not published."),
      ] },
      { h: L("الانضمام دون رسوم", "Joining is free"), p: [
        L("فتح المتجر مجاني، ولا يُشترط شراء بضاعة أو دفع اشتراك أو تأمين. ومن يطلب منك مالًا مقابل الانضمام لا يمثلنا، ونرجو الإبلاغ عنه.", "Opening a store is free. No purchase of stock, subscription or deposit is required. Anyone who asks you for money to join does not represent us, and we ask you to report them."),
        L("يلزم تقديم بيانات صحيحة، والموافقة على هذه الشروط. ولكل حساب متجر واحد.", "You must give accurate details and accept these terms. Each account can have one store."),
      ] },
      { h: L("مستوى واحد فقط", "One level only"), p: [
        L("يُستحق النصيب عن بيع فعلي أو خدمة مؤكدة فقط، ولمن أتى رابطه أو ترشيحه بالعميل مباشرةً.", "A share is due only for a real sale or a confirmed job, and only to the person whose link or referral directly brought the customer."),
        L("لا توجد مكافآت مقابل ضم أشخاص، ولا نصيب من مبيعات الآخرين، ولا رتب مدفوعة. ويُحظر الترويج للمنصة على خلاف ذلك.", "There are no rewards for recruiting people, no share of other people's sales and no paid ranks. Promoting the platform in any other way is prohibited."),
      ] },
      { h: L("هامش السعر والعمولة", "Margin and commission"), p: [
        L(`في نظام الهامش يضيف البائع نسبة إلى سعر التاجر في حدود السقف المعلن للمنتج، وبما لا يتجاوز ${ar(cap)}٪ من سعر التاجر. وفي نظام العمولة يدفع التاجر نسبة محددة من سعره.`, `With margin, a seller adds a percentage to the shop price within the product's published cap, never more than ${cap}% of the shop price. With commission, the shop pays a stated percentage of its own price.`),
        L("تُحسب النسبة على سعر التاجر الساري وقت الطلب، بما في ذلك سعر العرض الليلي. وتُثبَّت الشروط على الطلب عند إنشائه.", "The percentage is worked out on the shop price in force at the time of the order, including a night price. The terms are fixed on the order when it is placed."),
        L(`يتحمل التاجر رسوم المنصة، وقدرها ${ar(fee)}٪ من سعره، ولا تُخصم من نصيب البائع.`, `The platform fee of ${fee}% of the shop price is paid by the shop and is not deducted from the seller's share.`),
      ] },
      { h: L("احتساب الطلب للبائع", "How an order is credited"), p: [
        L(`يُنسب الطلب إلى آخر رابط صالح فتحه المشتري خلال ${ar(days)} أيام قبل الطلب، بشرط موافقته على حفظ المعرّف الاختياري وبقاء المنتج معروضًا في متجر البائع.`, `An order is credited to the last valid link the buyer opened in the ${days} days before ordering, provided they agreed to the optional id and the product is still listed in the seller's store.`),
        L("إذا رفض المشتري أو وصل مباشرةً فلا يُنسب الطلب إلى أحد. ولا يجوز الضغط على المشتري ليوافق.", "If the buyer declines or arrives directly, nobody is credited. Buyers must not be pressured to agree."),
        L("يُنسب كل طلب من تاجر واحد إلى بائع واحد على الأكثر. ويُحفظ سبب القرار ليُراجع عند الاعتراض.", "Each shop's order is credited to one seller at most. The reason is recorded so it can be checked if you object."),
      ] },
      { h: L("متى يُستحق النصيب", "When a share becomes payable"), p: [
        L("يظل النصيب معلَّقًا حتى تسليم الطلب وانقضاء مدة الإرجاع المقررة له. ولا يُعد قبل ذلك رصيدًا قابلًا للسحب.", "A share stays pending until the order is delivered and its return window has closed. Before that, it is not a balance you can withdraw."),
        L("يُلغى النصيب بإلغاء الطلب، ويُخصم منه ما يقابل القطع المرتجعة عند الإرجاع الجزئي.", "A share is reversed if the order is cancelled, and reduced in proportion when some items are returned."),
      ] },
      { h: L("السحب", "Withdrawals"), p: [
        L("يضيف البائع وسيلة استلام صحيحة، ثم يطلب سحب كامل الرصيد الجاهز. ويراجع موظف مالي الطلب وينفذ التحويل ويسجل مرجعه.", "Add correct payout details, then request the full balance that is ready. A member of the finance team reviews the request, makes the transfer and records its reference."),
        awaitingLawyer("إذا رُفض الطلب عاد المبلغ إلى الرصيد الجاهز. وستُعلن مدة التنفيذ وأي رسوم تحويل قبل الإطلاق.", "If a request is rejected, the amount returns to your ready balance. Processing times and any transfer charges will be published before launch."),
        L("يتحمل كل بائع التزاماته الضريبية والتأمينية وفق القانون.", "Each seller is responsible for their own tax and social insurance obligations under the law."),
      ] },
      { h: L("لا وعد بالدخل", "No promise of income"), p: [
        L("كل رقم تعرضه أدوات الحساب تقدير مبني على ما تُدخله، وليس ضمانًا. وقد تكون المبيعات الفعلية أقل أو منعدمة.", "Any figure shown by our calculators is an estimate based on what you enter, not a guarantee. Real sales may be lower, or none."),
        L("لا يجوز للبائع أن يعد غيره بدخل، أو أن ينشر أرباحًا غير حقيقية.", "Sellers must not promise income to others or publish earnings that are not real."),
      ] },
      { h: L("الأمانة في العرض", "Honest selling"), p: [
        L("يصف البائع المنتج كما يصفه التاجر، ويوضح أن التاجر هو المورّد، ولا يخفي رسوم التوصيل أو سياسة الإرجاع.", "Describe products as the shop does, make clear that the shop is the supplier, and do not hide the delivery fee or return policy."),
        L("تُحظر الادعاءات الطبية، والندرة المصطنعة، والتقييمات غير الحقيقية، واستخدام صور أو علامات دون حق، والرسائل المزعجة.", "Medical claims, false scarcity, fake reviews, unauthorised use of images or brands, and spam are prohibited."),
      ] },
      { h: L("بيانات المشترين", "Buyers' data"), p: [
        L("يرى البائع الاسم الأول وحالة الطلب ونصيبه فقط. ولا يجوز له استخدام المنصة لجمع أرقام المشترين أو عناوينهم.", "A seller sees only a first name, the order status and their share, and may not use the platform to collect buyers' phone numbers or addresses."),
        L("إذا أعطاك المشتري بياناته بنفسه فاستخدمها للغرض الذي وافق عليه وحده.", "If a buyer gives you their details directly, use them only for the purpose they agreed to."),
      ] },
      { h: L("أحكام خاصة بالوسطاء", "Rules for connectors"), p: [
        L("لا يُرسل الوسيط بيانات شخص إلا بعد موافقته على أن يتواصل معه النشاط المحدد، ولا يُدرج معلومات صحية أو حساسة.", "A connector may send someone's details only after they agree to be contacted by the named business, and must not include health or other sensitive information."),
        L("يُثبَّت مبلغ الترشيح وقت إرساله، ولا يُحتسب إلا إذا أكد النشاط تنفيذ العمل. وعلى النشاط ذكر السبب عند الرفض.", "The fee is fixed when the referral is sent and counts only if the business confirms the job. A business that declines must give a reason."),
        L("يجوز الاعتراض على الرفض، ويفصل فيه موظف بعد مراجعة ما قدمه الطرفان. ويُضاف المبلغ المؤكد إلى رصيد الوسيط ويُصرف مع طلب السحب التالي.", "A decline can be disputed, and a member of staff decides after reviewing what both sides provide. A confirmed fee joins the connector's balance and is paid with their next payout request."),
      ] },
      { h: L("المراجعة وإساءة الاستخدام", "Reviews and misuse"), p: [
        L("تُعلَّم آليًا بعض الحالات، مثل الشراء من الرابط الخاص، أو تكرار الهاتف أو العنوان، أو ارتفاع الإلغاءات. والتعليم ليس إدانة، بل إحالة إلى مراجعة بشرية.", "Some cases are flagged automatically, such as buying through your own link, repeated phones or addresses, or many cancellations. A flag is not a finding; it sends the case to a person."),
        L("لا تُصادر المستحقات آليًا. وللبائع أن يسألنا عن أسباب أي قرار يمس حسابه، وأن يطلب إعادة النظر فيه.", "Nothing is confiscated automatically. A seller may ask us for the reasons of any decision that affects their account, and ask for it to be reconsidered."),
      ] },
      { h: L("إنهاء المتجر", "Closing a store"), p: [
        L("يمكن للبائع إيقاف متجره أو حذف حسابه في أي وقت. ويُنصح بسحب الرصيد الجاهز قبل الحذف لأن الدخول إلى الحساب يتوقف بعده.", "You can unpublish your store or delete your account at any time. Withdraw any ready balance first, because you will not be able to sign in after deletion."),
        awaitingLawyer("يجوز إيقاف المتجر عند مخالفة جسيمة. وستُحدد معالجة المستحقات المعلَّقة عند الإنهاء بعد المراجعة القانونية.", "A store may be suspended for a serious breach. The treatment of pending shares when an account ends will be set after legal review."),
      ] },
    ],
  },

  returns: {
    title: L("سياسة الإرجاع ورد المبالغ", "Returns and refunds"),
    intro: L(`توضح هذه السياسة كيف تُرجع منتجًا اشتريته من خلال ${nameAr} وكيف يُحسب المبلغ المردود. ${draftAr}`, `This policy explains how to return something bought through ${nameEn} and how a refund is worked out. ${draftEn}`),
    updated,
    sections: [
      { h: L("السياسة التي تسري على طلبك", "Which policy applies"), p: [
        L("لكل تاجر سياسة إرجاع تظهر قبل تأكيد الطلب. وتسري على طلبك السياسة التي كانت معروضة عند إنشائه، ولا تتأثر بأي تعديل لاحق.", "Every shop has a return policy shown before you confirm. The version shown when you placed the order applies to it, whatever changes later."),
        L("لا تنتقص سياسة التاجر ولا هذه الصفحة من أي حق يقرره القانون للمستهلك.", "Neither the shop's policy nor this page reduces any right the law gives consumers."),
      ] },
      { h: L("مدة طلب الإرجاع", "The return window"), p: [
        L(`المدة المعتادة على المنصة ${ar(back)} يومًا من تاريخ التسليم، وقد يحدد التاجر مدة أخرى تظهر مع سياسته، مع مراعاة ما يوجبه القانون.`, `The usual window is ${back} days from delivery. A shop may set a different period, shown with its policy, subject to what the law requires.`),
        L("يظهر آخر موعد للإرجاع في صفحة تتبع الطلب بعد التسليم. ويجب تقديم الطلب قبله.", "The last date appears on your tracking page after delivery. Make your request before then."),
      ] },
      { h: L("ما يمكن إرجاعه", "What can be returned"), p: [
        L("المنتجات القابلة للإرجاع بالحالة التي تشترطها سياسة التاجر، مثل عدم الاستعمال ووجود العبوة والملصقات.", "Items marked as returnable, in the condition required by the shop's policy, for example unused and with packaging and labels."),
        L("إذا وصل المنتج معيبًا أو مختلفًا عن الوصف أو ناقصًا، فأبلغنا في أقرب وقت واحتفظ بصور واضحة، فقد نطلبها عند المراجعة.", "If an item arrives faulty, different from its description or incomplete, tell us as soon as you can and keep clear photos: we may ask for them during the review."),
      ] },
      { h: L("ما قد لا يُقبل إرجاعه", "What may not be returnable"), p: [
        L("يحدد التاجر عند العرض المنتجات غير القابلة للإرجاع بسبب طبيعتها، مثل الأطعمة الطازجة أو ما يتعلق بالنظافة الشخصية أو ما صُنع بطلب خاص.", "When listing, a shop can mark items as non-returnable because of what they are, such as fresh food, personal hygiene items or things made to order."),
        L("لا يحول ذلك دون الإبلاغ عن عيب أو خطأ في الطلب، وتُراجع كل حالة من خلال الدعم.", "This does not stop you from reporting a fault or an error in the order. Support reviews each case."),
      ] },
      { h: L("كيفية طلب الإرجاع", "How to request a return"), p: [
        L("يُقدَّم الطلب باستخدام كود الطلب الخاص بك، مع تحديد القطع والكميات والسبب. وإذا لم تتمكن من تقديمه من صفحة الطلب فأرسل البيانات نفسها من خلال صفحة التواصل قبل انتهاء المدة.", "Make the request with your private order code, giving the items, quantities and reason. If you cannot do it from the order page, send the same details through the contact page before the window closes."),
        L("يمكن إرجاع جزء من الطلب. ويُنصح بالاحتفاظ بالعبوة وبصور للمنتج قبل إعادته.", "You can return part of an order. Keep the packaging and take photos before sending anything back."),
      ] },
      { h: L("إعادة المنتج وفحصه", "Sending it back and inspection"), p: [
        awaitingLawyer("يتفق التاجر معك على طريقة الاستلام وموعده. وتوضح سياسته من يتحمل تكلفة الإعادة. وتُراجع القاعدة العامة لتكلفة إعادة المنتج المعيب قانونيًا قبل اعتماد هذا النص.", "The shop agrees with you how and when the item will be collected. Its policy states who pays for the return trip. The general rule on the cost of returning faulty goods will be confirmed by counsel before adoption."),
        L("يفحص التاجر المنتج ثم يقبل الإرجاع أو يرفضه مع بيان السبب.", "The shop inspects the item, then accepts the return or rejects it with a reason."),
      ] },
      { h: L("حساب المبلغ المردود", "How the refund is worked out"), p: [
        L("يُرد ما دُفع فعلًا مقابل القطع المقبول إرجاعها بعد احتساب نصيبها من أي خصم.", "You are refunded what you really paid for the accepted items, after their part of any discount."),
        L("لا تُرد رسوم التوصيل الأصلية تلقائيًا بعد التسليم. ويُراجع ذلك في حالات العيب أو الخطأ وفق القانون وظروف الحالة.", "The original delivery fee is not refunded automatically after delivery. Cases of fault or error are reviewed according to the law and the circumstances."),
        L("مثال توضيحي: قطعتان بسعر ٢٤٠ جنيهًا لكل منهما وتوصيل بقيمة ٢٥ جنيهًا. عند قبول إرجاع قطعة واحدة يكون المبلغ المردود ٢٤٠ جنيهًا.", "Example: two items at EGP 240 each and delivery at EGP 25. If the return of one is accepted, the refund is EGP 240."),
      ] },
      { h: L("طريقة رد المبلغ", "How you are refunded"), p: [
        L("يُرد المبلغ المدفوع إلكترونيًا من خلال مزوّد الدفع وبالوسيلة ذاتها. وتتوقف مدة ظهوره في حسابك على المزوّد والبنك.", "Online payments are refunded through the payment provider to the same method. How soon the money appears depends on the provider and your bank."),
        L("في الدفع النقدي يرد التاجر المبلغ إلى المشتري نقدًا أو بوسيلة يتفقان عليها.", "For cash orders, the shop returns the money in cash or in another way you both agree on."),
      ] },
      { h: L("الإلغاء قبل التجهيز", "Cancelling before preparation"), p: [
        L("يمكنك إلغاء الطلب من صفحة التتبع قبل أن يبدأ التاجر التجهيز. وإذا كان مدفوعًا إلكترونيًا أُدرج كامل المبلغ، شاملًا التوصيل، للرد.", "You can cancel from the tracking page before the shop starts preparing. If you paid online, the full amount including delivery is queued for refund."),
        L("بعد بدء التجهيز تواصل مع التاجر أو الدعم.", "Once preparation has begun, contact the shop or support."),
      ] },
      { h: L("الحجوزات والخدمات", "Bookings and services"), p: [
        L("تخضع المواعيد والدورات لشروط الإلغاء أو النقل التي يعلنها مقدم الخدمة قبل الحجز.", "Appointments and courses follow the cancellation or rescheduling terms the provider publishes before you book."),
        L("إذا ألغى مقدم الخدمة الموعد، فيحق لك استرداد ما دفعته مقابله أو الاتفاق على موعد بديل.", "If the provider cancels, you are entitled to a refund of what you paid for it, or you may agree on another time."),
      ] },
      { h: L("أثر الإرجاع على البائع", "What a return means for a seller"), p: [
        L("يُلغى نصيب البائع ورسوم المنصة عن القطع المرتجعة، ويستمر ما يقابل القطع التي احتفظ بها المشتري.", "The seller's share and the platform fee are reversed on returned items, while the part for items the buyer keeps remains."),
        L("لا يؤثر ذلك في المبلغ الذي يسترده المشتري، ولا يجوز للبائع الضغط عليه للتراجع عن الإرجاع.", "This does not affect the buyer's refund, and a seller may not pressure a buyer to drop a return."),
      ] },
      { h: L("الاعتراض", "If you disagree"), p: [
        L("إذا رُفض طلبك فراسلنا بكود الطلب والصور وسبب اعتراضك، وسيراجع أحد الموظفين ما قدمه الطرفان.", "If your request is rejected, send us the order code, photos and your reasons. A member of staff will review what both sides provide."),
        L("لا يمنعك ذلك من التواصل مع الجهات المعنية بحماية المستهلك في أي وقت.", "This does not stop you from contacting consumer protection authorities at any time."),
      ] },
    ],
  },

  "delete-account": {
    title: L("حذف الحساب", "Delete your account"),
    intro: L(`توضح هذه الصفحة كيفية حذف حسابك على ${nameAr}، وما يُحذف، وما يبقى ولماذا. ${draftAr}`, `This page explains how to delete your ${nameEn} account, what is removed, and what stays and why. ${draftEn}`),
    updated,
    sections: [
      { h: L("قبل الحذف", "Before you delete"), p: [
        L("يجب إنهاء الطلبات المفتوحة أو إلغاؤها أولًا، سواء كنت مشتريًا أو مالكًا لنشاط مسجَّل. ويتوقف الحذف تلقائيًا إذا وُجد طلب مفتوح.", "Finish or cancel open orders first, whether you are the buyer or the owner of a registered shop. Deletion stops automatically if one is still open."),
        L("اسحب أي رصيد جاهز. فبعد الحذف لن تتمكن من تسجيل الدخول لطلبه، وقد يتعذر صرف المبالغ المعلَّقة دون مراسلتنا.", "Withdraw any ready balance. You will not be able to sign in and request it afterwards, and pending amounts may not be payable unless you write to us."),
        L("احتفظ بنسخة مما تحتاج إليه، فالحذف لا يمكن التراجع عنه.", "Keep a copy of anything you need. Deletion cannot be undone."),
      ] },
      { h: L("كيفية طلب الحذف", "How to request deletion"), p: [
        L("سجّل الدخول، ثم اختر حذف الحساب من إعدادات حسابك وأكّد الطلب. ويُنفَّذ الحذف فور التأكيد.", "Sign in, choose account deletion in your account settings and confirm. Deletion takes effect as soon as you confirm."),
        L("إذا تعذّر عليك الدخول، فأرسل طلبًا من خلال صفحة التواصل مستخدمًا البريد أو الهاتف المسجَّل. وسنتحقق من ملكيتك للحساب قبل التنفيذ. ولا ترسل كلمة المرور أو رمز التحقق.", "If you cannot sign in, send a request through the contact page using your registered email or phone. We will check that the account is yours before acting. Never send a password or verification code."),
      ] },
      { h: L("ما يُحذف", "What is removed"), p: [
        L("الاسم، والبريد الإلكتروني، ورقم الهاتف، والصورة، وبيانات تسجيل الدخول، والجلسات على جميع الأجهزة.", "Your name, email, phone number, picture, sign-in details and sessions on all devices."),
        L("العناوين المحفوظة، والمفضلة، والإشعارات، ومعرّفات الأجهزة الخاصة بالإشعارات، وقائمة الحظر، والمحادثات التي بدأتها.", "Saved addresses, wishlist, notifications, device ids for notifications, your block list and conversations you started."),
        L("اسم المستلم وهاتفه وعنوانه التفصيلي وإحداثياته من الطلبات السابقة المرتبطة بالحساب، مع بقاء المدينة والمنطقة.", "The recipient, phone, detailed address and coordinates on past orders linked to the account. City and area remain."),
      ] },
      { h: L("ما يبقى ولماذا", "What stays and why"), p: [
        L("تبقى الطلبات ومحتوياتها ومبالغها والقيود المالية وعمليات الصرف، لأن الحسابات بين الأطراف يجب أن تظل متوازنة. وقد يوجب القانون الاحتفاظ ببعضها.", "Orders, their contents and amounts, accounting entries and payouts stay, because the accounts between the parties must still balance. The law may also require some of them to be kept."),
        L("تبقى التقييمات المنشورة دون اسمك، وتبقى سجلات الأمان والبلاغات بالقدر اللازم لمعالجتها.", "Published reviews stay without your name. Security records and reports stay as far as needed to deal with them."),
        awaitingLawyer("لا تُحذف آليًا في الوقت الحالي بيانات الحجوزات، والترشيحات، ونماذج التواصل، والنشرة البريدية، ووسيلة استلام المستحقات. ويمكنك طلب حذفها من خلال صفحة التواصل، وستُراجع مدد الاحتفاظ بها قبل اعتماد هذا النص.", "For now, booking details, referrals, contact forms, newsletter sign-ups and payout details are not removed automatically. You can ask for their removal through the contact page. How long they are kept will be reviewed before this text is adopted."),
      ] },
      { h: L("أثر الحذف على المتجر أو النشاط", "Effect on a store or shop"), p: [
        L("متجر البائع: يُلغى نشره ويُزال اسمه ونبذته، ولا تُنسب إليه طلبات جديدة.", "Seller store: it is unpublished, its name and introduction are removed, and no new orders are credited to it."),
        L("النشاط التجاري: يُوقف إذا كان الحساب لمالكه، وتختفي منتجاته من السوق. وإذا أردت نقل الملكية فراسلنا قبل الحذف.", "Registered shop: if the account belongs to its owner, the shop is suspended and its products leave the market. If you want to transfer ownership, write to us before deleting."),
      ] },
      { h: L("الزوار دون حساب", "If you never had an account"), p: [
        L("إذا طلبت كزائر، فأرسل كود الطلب من خلال صفحة التواصل، وسنراجع ما يمكن حذفه أو إخفاؤه بعد انتهاء الطلب ومدة الإرجاع.", "If you ordered as a guest, send the order code through the contact page. Once the order and its return window are over, we will review what can be removed or masked."),
        L("يمكنك إزالة المعرّف الاختياري من جهازك باختيار «الضروري بس» في تفضيلات الموقع، ومسح الحقيبة والتفضيلات من بيانات المتصفح.", "You can remove the optional id from your device by choosing “Essentials only” in the site preferences, and clear your bag and preferences in your browser's site data."),
      ] },
    ],
  },
};
