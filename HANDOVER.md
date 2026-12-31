# تسليم «بعد ٩ / After9»

[English version below](#handover-english)

## ١. اتعمل إيه

- **`website/`**: موقع التعريف والسوق ومحلات البيّاعين ولوحات التاجر والبيّاع والإدارة، والـ API اللي الموقع والتطبيق شغالين عليه. عربي وإنجليزي، ليل ونهار.
- **`mobile-app/`**: تطبيق واحد لأندرويد وآيفون فيه المشتري والبيّاع والتاجر والطيّار.
- **`mobile-app/store/`**: نصوص المتاجر وصورها وإجابات الخصوصية وملاحظات المراجعين.

## ٢. التشغيل على جهازك

محتاج Node.js إصدار 24 (24.3 أو أحدث). افتح نافذة أوامر في فولدر المشروع.

**الموقع**
```bash
cd website
npm ci
npm run setup
npm run dev
```
افتح http://localhost:3000. أمر `setup` بيعمل قاعدة بيانات محلية وبيانات عرض، ومش محتاج أي مفاتيح. لو عايز تشوف ليلة كاملة بتتلعب قدامك: `npm run simulate` في نافذة تانية والموقع شغال.

المهام اللي بتشتغل كل دقيقة (التنبيهات، إلغاء الطلبات اللي محدش رد عليها، نزول العمولة) محتاجة على جهازك نافذة تانية فيها `npm run jobs`. على السيرفر بتشتغل لوحدها. وبعد ما تجيب نسخة جديدة من الكود كرر `npm ci` و`npm run setup`.

الموقع على جهازك مبيبعتش رسايل حقيقية. كود الدخول برقم الموبايل ولينك «نسيت كلمة السر» بيتكتبوا في النافذة اللي شغال فيها `npm run dev`.

**التطبيق** (والموقع شغال)
```bash
cd mobile-app
npm ci
```
انسخ `.env.example` باسم `.env`، واكتب فيه عنوان جهازك على الشبكة، مثلًا `http://192.168.1.5:3000`، وبعدها:
```bash
npx expo start
```
للتجربة على المتصفح اضغط `w`. على موبايل أندرويد محتاج نسخة تطوير: بعد `login` و`init` في القسم ٧ شغّل `npx eas-cli build --profile development --platform android`، ونزّل الملف اللي يطلع على الموبايل، وبعدها `npx expo start` وامسح الكود بالكاميرا.

## ٣. حسابات العرض

كلمة السر لكل الحسابات: `after9-demo-2026`

| الدور | البريد | تفتح فين |
|---|---|---|
| مشتري | buyer@demo.after9.test | `/ar/account` |
| بيّاعة | seller@demo.after9.test | `/ar/seller` |
| وسيط | seller2@demo.after9.test | `/ar/seller` |
| تاجر | merchant@demo.after9.test | `/ar/merchant` |
| موظف محل | staff@demo.after9.test | `/ar/merchant` |
| طيّار | rider@demo.after9.test | `/ar/rider` أو التطبيق |
| دعم | support@demo.after9.test | `/ar/admin` |
| مالية | finance@demo.after9.test | `/ar/admin` |
| إدارة | admin@demo.after9.test | `/ar/admin` |

الحسابات دي للعرض بس، وكلمة سرها مكتوبة هنا. عشان كده أمر `setup` بيرفض أي قاعدة بيانات مش على جهازك، والموقع الحقيقي مبيدخّلش أي حساب عرض. لو محتاج سيرفر تجربة خاص، لمراجعي المتاجر مثلًا، حط على السيرفر ده بس `ALLOW_DEMO_DATA=1` و`DEMO_PASSWORD` بكلمة سر من عندك.

## ٤. تغيّر إيه وفين

| عايز تغيّر | الملف |
|---|---|
| اليافطة اللي فوق الموقع، أول كلام في الرئيسية، الإيميل والتليفون والواتساب والسوشيال | من غير كود: لوحة الإدارة، «كلام الموقع» (`/ar/admin/site`) |
| الاسم، الجملة، الإيميل، التليفون، السوشيال، بيانات الشركة | `website/src/config/brand.ts` |
| نسبة المنصة، أقصى فرق سعر، مدة الاسترجاع الافتراضية | نفس الملف، في `fees` و`returnDays` |
| الألوان في الموقع | أول `website/src/app/globals.css` |
| الألوان في التطبيق | `mobile-app/src/lib/prefs.ts` |
| كلام الأزرار والرسائل في الموقع | `website/src/messages/ar.json` و`en.json` |
| كلام التطبيق | `mobile-app/src/lib/words.ts` |
| كلام الصفحات والمساعدة والقانوني | `website/src/content/` |
| المقالات | النص في `website/content/blog/`، والعنوان والتاريخ والصورة في `website/src/content/blog.ts`. المقال الجديد محتاج الاتنين |

اللي يتكتب في «كلام الموقع» بيسبق اللي في `brand.ts` على الموقع. التطبيق بياخد من `brand.ts` بس.

بعد تغيير `brand.ts` شغّل `npm run sync:app` من فولدر `website` عشان التطبيق ياخد نفس القيم.

- **لو غيّرت الاسم:** شغّل `npm run assets` عشان صور المشاركة، وبعدها دوّر في المشروع على `After9` و`بعد ٩` وراجع اللي فاضل واحد واحد، لأن «بعد ٩» أوقات معناها الساعة مش الاسم. المقالات بتاخد الاسم لوحدها. اللي بيفضل بإيدك: `mobile-app/store/listing.json` و`review-notes.md`، وصورة Google Play لأن الاسم مرسوم جواها. وآخر حاجة `npm run licences`.
- **لو غيّرت نسبة المنصة أو أقصى فرق سعر:** الطلبات القديمة مش بتتغير، لأن النسبة بتتثبّت وقت الشراء. بس الأرقام مكتوبة جوه خمس مقالات، فعدّلها باللغتين: `fair-commission` و`first-night` و`home-packages` و`pricing-margin` و`returns-that-build-trust`.

أي حاجة فاضية في `brand.ts` (تليفون، إيميل، سوشيال، بيانات الشركة) مش بتظهر في الموقع. أول ما تكتبها بتظهر في آخر كل صفحة، وبيانات الشركة بتظهر كمان في الصفحات القانونية.

## ٥. المفاتيح

كلها مكتوبة بالشرح في `website/.env.example`. انسخه باسم `.env.local` على جهازك، أو `.env` مع Docker، أو حط القيم في إعدادات Vercel. **متبعتش المفاتيح لحد ومتحطهاش في git.**

**متحطش `DATABASE_URL` بتاع السيرفر في `.env.local`.** أمر `npm run dev` بيقرا الملف ده، وهيشتغل على طلبات حقيقية.

| المتغير | ضروري؟ | منين |
|---|---|---|
| `DATABASE_URL` | آه | شركة قاعدة البيانات. مع Docker بيتظبط لوحده |
| `NEXT_PUBLIC_SITE_URL` | آه | دومينك، بـ https |
| `BETTER_AUTH_SECRET`، `JOBS_SECRET` | آه | ٣٢ حرف عشوائي أو أكتر لكل واحد: `openssl rand -hex 32` |
| `CRON_SECRET` | مع Vercel | زيهم |
| `DATABASE_POOL` | اختياري | عدد الاتصالات بالقاعدة: 10، ومع Vercel حوالي 3 |
| `SMS_DAILY_MAX` | اختياري | سقف رسايل SMS في اليوم، عشان محدش يستنزف رصيدك: 2000 |
| `ALLOW_DEMO_DATA`، `DEMO_PASSWORD` | لسيرفر تجربة خاص بس | `1`، وكلمة سر من عندك ١٠ حروف أو أكتر |
| `EMAIL_DRIVER=resend` + المفتاح والمرسل | آه عمليًا | resend.com. من غيره «نسيت كلمة السر» وأخبار الطلب مش هتتبعت |
| `PAYMENT_DRIVER=paymob` + المفاتيح | للكارت والمحفظة | لوحة Paymob. من غيره الموقع بيعرض كاش بس |
| `SMS_DRIVER=twilio` + المفاتيح | للدخول برقم الموبايل وإضافة الطيّارين | twilio.com. من غيره الدخول بالإيميل وكلمة السر، ومفيش طيّارين في التطبيق لأن المحل بيضيف الطيّار برقم متأكد بكود. ساعتها المحل بيحرّك حالة الطلب بنفسه |
| `WHATSAPP_DRIVER=cloud` + المفاتيح | لرسايل الطلبات | Meta for Developers، ومحتاج قالب معتمد (القسم ٩) |
| `PUSH_DRIVER=expo` + المفتاح | لإشعارات التطبيق | expo.dev |
| `STORAGE_DRIVER=s3` + المفاتيح | آه مع Vercel | أي تخزين متوافق مع S3. مع Docker الصور بتتحفظ على السيرفر |
| `SHIPPING_DRIVER=bosta` + المفتاح | غير مكتمل | شوف القسم ٩ |
| `IMAGE_DRIVER` + المفتاح والموديل | اختياري | لتوليد صور بشركة خارجية، وكل صورة بفلوس. الصور الموجودة إحنا اللي عاملينها |
| `APPLE_TEAM_ID`، `ANDROID_CERT_SHA256` | لما التطبيق ينزل | عشان لينكات الموقع تفتح التطبيق |

## ٦. النشر

### أ. سيرفر خاص (VPS) بـ Docker

1. سيرفر Linux عليه Docker، وذاكرة ٤ جيجا أو أكتر للبناء، والدومين متوجّه لعنوانه، والمنافذ 80 و443 مفتوحة.
2. ارفع فولدر `website`، واعمل **جواه**، جنب ملف `compose.yaml`، ملف اسمه `.env` فيه على الأقل:
   ```
   DOMAIN=example.com
   DB_PASSWORD=حروف-إنجليزي-وأرقام-بس
   BETTER_AUTH_SECRET=...
   JOBS_SECRET=...
   ```
3. `docker compose up -d --build`. ده بيبني الموقع ويجهّز الجداول والتصنيفات ويشغّل المهام كل دقيقة ويطلّع شهادة https.
4. اعمل حساب من الموقع بالإيميل وكلمة السر، وبعدها خلّيه إدارة: `docker compose run --rm launch npm run launch -- --admin=you@example.com`. بعدها اخرج من الحساب وادخل تاني، وافتح `/ar/admin`. لو الموقع مفتحش من الأول: `docker compose logs launch`.
5. للتحديث: انقل أي نسخ احتياطية بره الفولدر، وسيب ملف `.env` مكانه، وامسح كل حاجة تانية فيه، وارفع النسخة الجديدة مكانها، وكرر أمر الخطوة ٣. الطلبات والصور محفوظة جوه Docker مش في الفولدر، فمتستعملش `docker compose down -v` لأنه بيمسحها.

### ب. Vercel وقاعدة PostgreSQL مُدارة

1. حط الكود في مستودع **خاص**، واربطه بـ Vercel، واختار `website` كـ Root Directory.
2. محتاج خطة Pro: المهام بتشتغل كل دقيقة، والخطة المجانية بتسمح بمرة في اليوم وبترفض النشر.
3. اعمل قاعدة PostgreSQL وتخزين S3، وحط المفاتيح من الجدول. قلل `DATABASE_POOL` (مثلًا 3) حسب حد الاتصالات عندك.
4. من جهازك، في فولدر `website` بعد `npm ci`، جهّز القاعدة وعنوانها مكتوب في الأمر نفسه، بعلامة تنصيص مفردة:
   - ويندوز (PowerShell): `$env:DATABASE_URL='postgres://...'; npm run launch`
   - ماك أو لينكس: `DATABASE_URL='postgres://...' npm run launch`

   بعد النشر اعمل حساب على الموقع بالإيميل وكلمة السر، وكرر نفس الأمر وزوّد في آخره ` -- --admin=you@example.com`. واقفل النافذة بعدها، عشان مفيش أمر تاني يشتغل على القاعدة الحقيقية.
5. انشر. مع كل تحديث فيه جداول جديدة شغّل `npm run launch` الأول.

### ج. نسخة عرض على Vercel (الخطة المجانية)

للفرجة والتجربة بس، والبيانات كلها محاكاة. الخطة المجانية للاستخدام غير التجاري. اعمل لها مشروع لوحدها، واختار `website` كـ Root Directory، وحط:

`ALLOW_DEMO_DATA=1` و`DEMO_PASSWORD` بكلمة سر من عندك و`NEXT_PUBLIC_SITE_URL` و`BETTER_AUTH_SECRET` و`JOBS_SECRET` و`CRON_SECRET` (٣٢ حرف عشوائي على الأقل) و`STORAGE_DIR=/tmp/uploads`.

بعدها اختار واحدة:

- **بقاعدة بيانات (الأحسن، والشغالة دلوقتي):** وصّل Neon من صفحة Storage في Vercel، وهو هيحط `DATABASE_URL` و`DATABASE_URL_UNPOOLED` لوحده. زوّد `DATABASE_POOL=3`. الطلبات والحسابات بتفضل محفوظة. كل رفع بيجهّز الجداول ويزوّد مواعيد العيادات والورش لـ٢١ ليلة، ومش بيمسح حاجة.
- **من غير قاعدة:** حط `DEMO_MEMORY=1` وسيب `DATABASE_URL` فاضي. أي طلب أو حساب جديد بيختفي.

حدودها: الصور اللي بتترفع بتتمسح بعد شوية لأنها على `/tmp`، والمهام بتشتغل مرة في اليوم. متحطش `ALLOW_DEMO_DATA` ولا `DEMO_MEMORY` أبدًا في الموقع الحقيقي، واعمل له قاعدة جديدة فاضية.

**منطقة السيرفر:** من Settings ثم Functions في Vercel، اختار نفس منطقة قاعدة البيانات (نسخة العرض: فرانكفورت `fra1`). لما كانوا بعيد عن بعض، تأكيد الطلب أخد ٤ ثواني بدل ربع ثانية. ده ينطبق على الموقع الحقيقي كمان.

### النسخ الاحتياطي

- **Docker**، كل يوم، وانقل النسخ بره السيرفر:
  ```bash
  docker compose exec -T db pg_dump -U after9 -Fc after9 > after9-$(date +%F).dump
  docker compose cp web:/data/uploads/. ./uploads-$(date +%F)
  ```
- **الاسترجاع**، القاعدة وبعدها الصور:
  ```bash
  docker compose stop web jobs
  docker compose exec -T db pg_restore -U after9 -d after9 --clean --if-exists --single-transaction < after9-YYYY-MM-DD.dump
  docker compose up -d
  docker compose cp ./uploads-YYYY-MM-DD/. web:/data/uploads
  docker compose exec -u root web chown -R node:node /data/uploads
  ```
- **قاعدة مُدارة:** فعّل النسخ اليومي عند الشركة.
- جرّب الاسترجاع مرة قبل الافتتاح. نسخة عمرها ما اتجربت مش نسخة.
- شغّل `npm audit` في الفولدرين كل شهر تقريبًا، وحدّث المكتبات اللي عليها تنبيه.

## ٧. التطبيق على المتاجر

محتاج: حساب Expo، وحساب Apple Developer (باشتراك سنوي)، وحساب Google Play Console (برسوم مرة واحدة)، والموقع منشور بـ https.

```bash
cd mobile-app
npm ci
npx eas-cli login
npx eas-cli init          # بيطلّع رقم المشروع
```
حط الرقم في `easProject` جوه `website/src/config/brand.ts`، وشغّل `npm run sync:app` من فولدر `website`. من غيره الإشعارات والبناء على السحابة مش هيشتغلوا.

في `eas.json` غيّر `https://REPLACE-WITH-YOUR-DOMAIN` لدومينك في المكانين. بعدها:

```bash
npx eas-cli build --profile preview --platform android      # ملف APK تجربه على موبايلك
npx eas-cli build --profile production --platform all       # AAB و IPA للمتاجر
npx eas-cli submit --profile production --platform android  # بيروح للاختبار الداخلي بس
npx eas-cli submit --profile production --platform ios      # بيروح TestFlight
```

1. قبل أي رفع: صوّر الشاشات من موبايل حقيقي، وانسخ النصوص من `mobile-app/store/`، وراجع إجابات الخصوصية.
2. أول نسخة أندرويد بتترفع يدوي من Play Console. ولو حسابك شخصي وجديد، Google ممكن تطلب فترة اختبار مقفول قبل النشر العام.
3. اعمل حسابات حقيقية للمراجعين. التفاصيل في `store/review-notes.md`.
4. الإشعارات محتاجة مفتاح Firebase لأندرويد ومفتاح Apple، وأمر `npx eas-cli credentials` بيمشي معاك فيهم. أندرويد محتاج كمان ملف `google-services.json` من مشروع Firebase بتاعك (للتطبيق `app.after9.mobile`). حطه في `mobile-app/` واحفظه مع الكود في المستودع الخاص، عشان البناء على السحابة يلاقيه. الملف ده فيه أرقام تعريف مش أسرار. أما ملف مفتاح الحساب (service account) اللي بيطلبه `credentials` فهو سر: ارفعه لـ Expo بس، ومتحطوش في المستودع.
5. معرّف التطبيق `app.after9.mobile` مبيتغيرش بعد أول نشر. غيّره دلوقتي من `brand.ts` لو عايز.

## ٨. لازم منك قبل الافتتاح

- [ ] تأكيد الاسم قانونيًا وتسجيل العلامة والدومين. بحثنا كان مبدئي مش فحص قانوني. **يوم 24 ديسمبر 2026 كانت `after9.com` و`.app` و`.shop` و`.store` و`.net` محجوزة لغيرنا.** مالقيناش تسجيل لـ `after9eg.com` و`after9.co` و`baad9.com` و`baad9.app`، وده مش تأكيد إنها متاحة. اتأكد من شركة دومينات قبل ما تطبع أي حاجة.
- [ ] اسم الشركة وسجلها وعنوانها ووسائل التواصل في `brand.ts`.
- [ ] محامي يراجع الشروط والخصوصية والاسترجاع واتفاق البيّاعين. كل صفحة مكتوب عليها إنها مسودة. السطور اللي مستنية المحامي أو بياناتك كلها متعلّمة في `website/src/content/legal.ts`: دوّر على `awaitingLawyer(` وبدّل كل سطر بالنص النهائي باللغتين.
- [ ] رأي ضريبي في نصيب المنصة ونصيب البيّاعين والفواتير.
- [ ] عقود التجار والطيّارين، ومين مسؤول عن الكاش.
- [ ] موعد تنفيذ السحب وأي رسوم. الفلوس بتتحول يدوي والموظف بيسجل رقم العملية.
- [ ] تراخيص الأكل والعيادات لو هتقبلهم.
- [ ] مراجعة عربية أخيرة لصوت البراند.
- [ ] بيانات حقيقية بدل العرض. قاعدة البيانات الجديدة بتبدأ فاضية.

## ٩. مش متجرّب أو ناقص

**اتجرّب واشتغل**

- الموقع: اختبارات الحسابات والمحرّكات والـ API على PGlite وعلى PostgreSQL 17 حقيقي، واختبارات متصفح باللغتين من نشر المنتج لحد نزول العمولة والاسترجاع.
- التطبيق: اختباراته، و`expo-doctor`، وتصدير Android وiOS، ورحلة بيع كاملة على **نسخة الويب** من التطبيق باللغتين.

**متجرّبش، ومحتاج منك جهاز أو حساب**

- **التطبيق على موبايل حقيقي أو محاكي.** الجهاز اللي اتبنى عليه ويندوز ومن غير Android SDK. جرّب بالذات: الكاميرا، الموقع، الإشعارات، الشغل من غير نت، والدخول برقم الموبايل. ملفات iOS الأصلية نفسها محتاجة Mac أو EAS.
- **النشر الحقيقي.** نسخة عرض خاصة اتبنت واشتغلت على Vercel يوم 28 ديسمبر 2026، ببيانات تجريبية محفوظة في ذاكرة السيرفر، من غير PostgreSQL ولا تخزين صور ولا المهام اللي كل دقيقة. دي للفرجة بس: أي طلب أو حساب جديد فيها ممكن يختفي. الموقع اشتغل كمان بوضع الإنتاج على PostgreSQL على جهاز التطوير. صورة Docker نفسها ما اتبنتش.
- **الخدمات الخارجية:** Paymob وTwilio وWhatsApp وResend وExpo Push وS3 وBosta ومولّدات الصور. كلها اتجربت قدام سيرفرات وهمية بنفس شكل الردود، مش الخدمة الحقيقية. اعمل عملية واحدة على حساب تجريبي قبل الافتتاح. في Paymob اتأكد إن الـ `hmac` جاي في اللينك، وفي Twilio إن الرسالة بترجع بنجاح.

**ناقص عن قصد أو محدود**

- **Bosta:** الكود يعرف يعمل شحنة ويلغيها، بس الموقع مش بيستعمله لسه، واستقبال حالة الشحنة ما اتعملش. محتاج كمان جدول يربط مناطقنا بمناطقهم من حسابك. لحد كده التوصيل بطيّار المحل.
- **واتساب:** رسايل الطلب جاهزة، ومحتاجة قالب تعتمده Meta. اسمه `order_update` (أو غيّره في `WHATSAPP_ORDER_TEMPLATE`) باللغتين، وفيه ٣ خانات: الاسم الأول، والخبر، واللينك. مثال: «أهلًا {{1}}، {{2}}. تابع طلبك: {{3}}».
- **الزائر من غير حساب** بيوصله واتساب بس، لأننا مبنطلبش إيميله. ولينك المتابعة بيظهرله بعد الطلب.
- **الفواتير:** كل طلب بيتسلّم بياخد رقم متسلسل في جدول `invoices`. دي مش فاتورة ضريبية ولا متوصلة بمنظومة الفاتورة الإلكترونية.
- **تحويل السحوبات** يدوي، والدفتر بيسجله. لو اتسجّل تحويل غلط، المالية بتلغيه بقيد عكسي. وشاشة المالية بتقول لو جزء من سحب بيّاع محله لسه ما دفعش نصيب المنصة.
- **فلوس الكاش:** لما المحل بيحصّل كاش بيبقى عليه رسوم المنصة ونصيب البيّاع. المبلغ بيظهر له وللمالية في «الأرصدة»، والتسوية بتتسجّل يدوي. اتفق مع المحلات على مواعيد الدفع في العقد.
- **استرجاع الفلوس:** الكارت والمحفظة بيرجعوا لوحدهم من شركة الدفع، واللي يتعطل بيظهر للمالية في «الاسترجاعات». الكاش المحل بيرجّعه بنفسه ويسجّله. سيب الكاش شغال لحد ما الدفع الأونلاين يتجرب.
- **غرفة التحكم (`/ar/admin`):** الأرقام من قاعدة البيانات وبتتحرك لوحدها مع كل طلب. الليلة محسوبة من ١٢ الضهر لـ ١٢ الضهر. الدعم بيشوف الطلبات من غير الفلوس. زرار «شغّل ليلة تجريبية» بيظهر في النسخة التجريبية بس وبيعمل طلبات محاكاة.
- **لوحة المحل (`/ar/merchant`) ولوحة البيّاع (`/ar/seller`):** نفس الفكرة، وكل واحد بيشوف طلباته هو بس. المحل بيشوف صافيه والأحياء اللي بيطلب منها زباينه. البيّاع بيشوف كسبه وزيارات لينكاته وأحياء المحلات، ومبيشوفش مكان الزبون. العيادات بتتحسب بالمواعيد مش بالطلبات. زرار الليلة التجريبية بيظهر للمحلات التجريبية وفي النسخة التجريبية بس.
- **لوحة الطيّار (`/ar/rider`):** الطيّار بيشتغل منها من المتصفح: يفتح ويقفل شغله، يشوف محطاته بالترتيب، يستلم ويسلّم بالكود أو بصورة، ويعرف كاش كل محل عليه. بتحتاج نت طول الوقت. اللي بيكمّل والنت قاطع هو التطبيق. على نسخة العرض بس، كود المشتري بيظهر للطيّار في طلبات المحاكاة عشان تقدر تجرّب التسليم.
- **الطلب اللي محدش رد عليه:** المحل بيتنبّه بعد ١٠ دقايق، والطلب بيتلغي بعد ٢٤ ساعة. الأرقام في `brand.ts`. نفس قالب واتساب بيبلّغ المحل كمان، ومعاه إيميل.
- **المناطق:** القاهرة الكبرى بس، والتوصيل بيتقاس من نص المنطقة مش من باب البيت. القايمة في `website/src/lib/areas.ts`، وبعد أي تعديل شغّل `npm run sync:app`.
- **مفيش خريطة جوه الموقع ولا التطبيق.** الطيّار بيفتح خرايط الموبايل بالعنوان المكتوب، ومشاركة مكانه بتقف طول ما هو جوه تطبيق الخرايط.
- **تأكيد الإيميل:** لازم للي هينضم لفريق محل أو طيّارين أو موظفين. من غير `EMAIL_DRIVER` محدش يقدر يأكد إيميله.
- **النشرة البريدية:** العناوين بتتجمّع في لوحة الإدارة، والإرسال بإيدك أو بخدمة بريد، ولازم كل رسالة يبقى فيها طريقة إلغاء.
- **الصور والباقات الجديدة** بتستنى مراجعة موظف قبل ما تظهر للناس.
- أداتان للبناء بس (`drizzle-kit` و`@expo/fingerprint`) بيعتمدوا على مكتبات عليها تنبيهات متوسطة في `npm audit`. مش بيتشغلوا قدام الزوار، والتصليح المتاح بيكسر النسخة.

**السرعة: الهدف ٩٠ في الأداء اتحقق في القياس الأخير**

Lighthouse موبايل، وسيط ٣ مرات في متصفح لسه مفتوح، يوم 28 ديسمبر 2026، على نسخة الإنتاج وهي شغالة على جهاز التطوير. الأرقام بين القوسين هي المرات التلاتة:

| الصفحة | الأداء | سهولة الوصول | الممارسات | SEO | جافاسكريبت أول التحميل (كيلوبايت) |
|---|---|---|---|---|---|
| `/ar` | 100 (100، 100، 100) | 100 | 100 | 100 | 182 |
| `/ar/merchants` | 100 (79، 100، 100) | 100 | 100 | 100 | 200 |
| `/ar/p/double-six-dominoes` | 100 (100، 100، 100) | 100 | 100 | 100 | 184 |
| `/ar/blog/first-night` | 100 (100، 100، 100) | 100 | 100 | 100 | 184 |

أكبر عنصر بيظهر في 0.9 لـ 1.3 ثانية والصفحة مبتتهزش. الرئيسية بتحمّل باقي الجافاسكريبت أول ما الزائر يلمس الصفحة أو ينزل.

الرقم بيتأثر بالجهاز: نفس الجهاز وهو مشغول جاب للرئيسية من 61 لـ 78 يوم 25 ديسمبر، قبل آخر تحسينات. قيس تاني بعد النشر على السيرفر الحقيقي قبل ما تعتمد أي رقم.

---

# Handover: English

## 1. What was built

- **`website/`**: marketing site, marketplace, seller stores, shop, seller and admin desks, and the API used by both the site and the app. Arabic and English, night and day.
- **`mobile-app/`**: one Android and iPhone app for buyers, sellers, shops and riders.
- **`mobile-app/store/`**: store texts, pictures, privacy answers and reviewer notes.

## 2. Run it on your computer

You need Node.js 24 (24.3 or later). Open a terminal in the project folder.

**Website**
```bash
cd website
npm ci
npm run setup
npm run dev
```
Open http://localhost:3000. `setup` creates a local database with demo data and needs no keys. To watch a whole night play out, run `npm run simulate` in a second terminal while the site is running.

The jobs that run every minute (reminders, cancelling orders nobody answered, releasing commissions) need `npm run jobs` in another terminal on your computer. On a server they run by themselves. After getting a new version of the code, repeat `npm ci` and `npm run setup`.

On your computer the site sends no real messages. Phone sign-in codes and "forgot password" links are written in the window running `npm run dev`.

**App** (with the website running)
```bash
cd mobile-app
npm ci
```
Copy `.env.example` to `.env` and set your computer's network address, for example `http://192.168.1.5:3000`. Then:
```bash
npx expo start
```
Press `w` to try it in a browser. An Android phone needs a development build: after `login` and `init` in section 7, run `npx eas-cli build --profile development --platform android`, install the file it gives you on the phone, then run `npx expo start` and scan the code.

## 3. Demo accounts

The password for all of them is `after9-demo-2026`.

| Role | Email | Open |
|---|---|---|
| Buyer | buyer@demo.after9.test | `/en/account` |
| Seller | seller@demo.after9.test | `/en/seller` |
| Connector | seller2@demo.after9.test | `/en/seller` |
| Shop owner | merchant@demo.after9.test | `/en/merchant` |
| Shop staff | staff@demo.after9.test | `/en/merchant` |
| Rider | rider@demo.after9.test | `/en/rider` or the app |
| Support | support@demo.after9.test | `/en/admin` |
| Finance | finance@demo.after9.test | `/en/admin` |
| Admin | admin@demo.after9.test | `/en/admin` |

These are for demonstration only, and their password is printed here. So `setup` refuses any database that is not on your own computer, and a live site lets no demo account in. If you need a private test server, for the store reviewers for example, set `ALLOW_DEMO_DATA=1` and a `DEMO_PASSWORD` of your own on that server only.

## 4. What to change, and where

| To change | File |
|---|---|
| The sign above the site, the first words of the home page, email, phone, WhatsApp and social links | No code: the admin desk, “Site words” (`/en/admin/site`) |
| Name, tagline, email, phone, social links, company details | `website/src/config/brand.ts` |
| Platform fee, highest seller margin, default return period | the same file: `fees` and `returnDays` |
| Website colours | top of `website/src/app/globals.css` |
| App colours | `mobile-app/src/lib/prefs.ts` |
| Buttons and messages on the website | `website/src/messages/ar.json` and `en.json` |
| Words in the app | `mobile-app/src/lib/words.ts` |
| Pages, help and legal text | `website/src/content/` |
| Articles | The text is in `website/content/blog/`; the title, date and picture are in `website/src/content/blog.ts`. A new article needs both |

On the website, what is written in “Site words” wins over `brand.ts`. The app reads only `brand.ts`.

After changing `brand.ts`, run `npm run sync:app` in the `website` folder so the app gets the same values.

- **If you changed the name:** run `npm run assets` for the share pictures, then search the project for `After9` and `بعد ٩` and check what is left one by one, because the Arabic words sometimes mean the hour. The articles pick the name up by themselves. What is left to do by hand: `mobile-app/store/listing.json` and `review-notes.md`, and the Google Play picture, which has the name drawn in it. Finish with `npm run licences`.
- **If you changed the platform fee or the highest seller margin:** older orders do not change, because fees are fixed when an order is placed. The numbers are also written inside five articles, so edit them in both languages: `fair-commission`, `first-night`, `home-packages`, `pricing-margin` and `returns-that-build-trust`.

Anything left empty in `brand.ts` (phone, email, social links, company details) is not shown on the site. Once filled in, it appears at the foot of every page, and the company details also appear on the legal pages.

## 5. Keys

All of them are explained in `website/.env.example`. Copy it to `.env.local` on your computer, to `.env` with Docker, or put the values in Vercel's settings. **Never send keys to anyone or commit them to git.**

**Never put the live `DATABASE_URL` in `.env.local`.** `npm run dev` reads that file and would work on real orders.

| Variable | Needed? | Where from |
|---|---|---|
| `DATABASE_URL` | Yes | Your database company. Docker sets it for you |
| `NEXT_PUBLIC_SITE_URL` | Yes | Your domain, with https |
| `BETTER_AUTH_SECRET`, `JOBS_SECRET` | Yes | 32 or more random characters each: `openssl rand -hex 32` |
| `CRON_SECRET` | With Vercel | The same way |
| `DATABASE_POOL` | Optional | Connections to the database: 10, or about 3 with Vercel |
| `SMS_DAILY_MAX` | Optional | The most text messages in a day, so nobody can drain your credit: 2000 |
| `ALLOW_DEMO_DATA`, `DEMO_PASSWORD` | Only for a private test server | `1`, and a password of your own with 10 characters or more |
| `EMAIL_DRIVER=resend` with key and sender | In practice, yes | resend.com. Without it, "forgot password" and order news cannot send |
| `PAYMENT_DRIVER=paymob` with keys | For cards and wallets | Paymob dashboard. Without it, the site offers cash only |
| `SMS_DRIVER=twilio` with keys | For phone sign-in and for adding riders | twilio.com. Without it, people sign in with email and a password, and the app has no riders, because a shop adds a rider by a number verified with a code. The shop then moves each order along itself |
| `WHATSAPP_DRIVER=cloud` with keys | For order messages | Meta for Developers; needs an approved template (section 9) |
| `PUSH_DRIVER=expo` with token | For app notifications | expo.dev |
| `STORAGE_DRIVER=s3` with keys | Yes with Vercel | Any S3-compatible storage. Docker keeps pictures on the server |
| `SHIPPING_DRIVER=bosta` with key | Not complete | See section 9 |
| `IMAGE_DRIVER` with key and model | Optional | Makes pictures with an outside company, and each one costs money. The pictures supplied are our own |
| `APPLE_TEAM_ID`, `ANDROID_CERT_SHA256` | When the app ships | Lets website links open the app |

## 6. Going live

### A. Your own server (VPS) with Docker

1. A Linux server with Docker, at least 4 GB of memory for the build, your domain pointing to it, and ports 80 and 443 open.
2. Upload the `website` folder and create a `.env` file **in it**, next to `compose.yaml`, with at least:
   ```
   DOMAIN=example.com
   DB_PASSWORD=letters-and-numbers-only
   BETTER_AUTH_SECRET=...
   JOBS_SECRET=...
   ```
3. `docker compose up -d --build`. This builds the site, prepares tables and categories, runs the scheduled jobs every minute and gets an https certificate.
4. Sign up on the site with an email and password, then make that account an admin: `docker compose run --rm launch npm run launch -- --admin=you@example.com`. Then sign out, sign in again and open `/en/admin`. If the site does not open at all, read `docker compose logs launch`.
5. To update, move any backups out of the folder, keep its `.env` file, delete everything else in it, put the new version in its place and repeat step 3. Orders and pictures are kept inside Docker, not in the folder, so never use `docker compose down -v`: it deletes them.

### B. Vercel with managed PostgreSQL

1. Put the code in a **private** repository, connect it to Vercel and choose `website` as the Root Directory.
2. You need the Pro plan: jobs run every minute, while the free plan allows one run a day and refuses the deployment.
3. Create a PostgreSQL database and S3 storage, and add the keys from the table. Lower `DATABASE_POOL` (for example 3) to suit your connection limit.
4. From your computer, in the `website` folder after `npm ci`, prepare the database. Its address goes in the command itself, in single quotes:
   - Windows (PowerShell): `$env:DATABASE_URL='postgres://...'; npm run launch`
   - Mac or Linux: `DATABASE_URL='postgres://...' npm run launch`

   After deploying, sign up on the site with an email and password, then repeat the same command with ` -- --admin=you@example.com` at the end. Close the window afterwards, so that no other command works on the live database.
5. Deploy. For an update with new tables, run `npm run launch` first.

### C. A demo copy on Vercel (free plan)

Only for looking and trying; all data is simulated. The free plan is for non-commercial use. Give it a project of its own with `website` as the Root Directory, and set:

`ALLOW_DEMO_DATA=1`, a `DEMO_PASSWORD` of your own, `NEXT_PUBLIC_SITE_URL`, `BETTER_AUTH_SECRET`, `JOBS_SECRET`, `CRON_SECRET` (at least 32 random characters) and `STORAGE_DIR=/tmp/uploads`.

Then choose one:

- **With a database (better, and what runs today):** connect Neon from the Storage page in Vercel, which adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` by itself. Add `DATABASE_POOL=3`. Orders and accounts are kept. Every push prepares the tables and adds appointments for the next 21 nights, and deletes nothing.
- **Without one:** set `DEMO_MEMORY=1` and leave `DATABASE_URL` empty. New orders and accounts disappear.

Limits: uploaded pictures disappear after a while, because they are kept in `/tmp`, and jobs run once a day. Never set `ALLOW_DEMO_DATA` or `DEMO_MEMORY` on the real site, and give it a new, empty database.

**Server region:** in Vercel, under Settings then Functions, choose the same region as the database (Frankfurt, `fra1`, for the demo copy). When they were far apart, placing an order took 4 seconds instead of a quarter of one. This applies to the real site too.

### Backups

- **Docker**, daily, with copies kept off the server:
  ```bash
  docker compose exec -T db pg_dump -U after9 -Fc after9 > after9-$(date +%F).dump
  docker compose cp web:/data/uploads/. ./uploads-$(date +%F)
  ```
- **Restore**, the database and then the pictures:
  ```bash
  docker compose stop web jobs
  docker compose exec -T db pg_restore -U after9 -d after9 --clean --if-exists --single-transaction < after9-YYYY-MM-DD.dump
  docker compose up -d
  docker compose cp ./uploads-YYYY-MM-DD/. web:/data/uploads
  docker compose exec -u root web chown -R node:node /data/uploads
  ```
- **Managed database:** turn on the company's daily backups.
- Practise one restore before you open.
- Run `npm audit` in both folders about once a month and update any package it warns about.

## 7. The app stores

You need an Expo account, an Apple Developer account (yearly fee), a Google Play Console account (one-time fee), and the website live on https.

```bash
cd mobile-app
npm ci
npx eas-cli login
npx eas-cli init          # prints the project id
```
Put that id in `easProject` in `website/src/config/brand.ts`, then run `npm run sync:app` in the `website` folder. Cloud builds and notifications do not work without it.

In `eas.json`, replace `https://REPLACE-WITH-YOUR-DOMAIN` with your domain. Then:

```bash
npx eas-cli build --profile preview --platform android      # an APK to try on your phone
npx eas-cli build --profile production --platform all       # AAB and IPA for the stores
npx eas-cli submit --profile production --platform android  # goes to internal testing only
npx eas-cli submit --profile production --platform ios      # goes to TestFlight
```

1. Before uploading, take the screenshots again on a real phone, copy the texts from `mobile-app/store/` and check the privacy answers.
2. The first Android version is uploaded by hand in Play Console. For a new personal account, Google may ask for a closed test before public release.
3. Create real accounts for the reviewers. See `store/review-notes.md`.
4. Notifications need a Firebase key for Android and an Apple key. `npx eas-cli credentials` guides you. Android also needs the file `google-services.json` from your own Firebase project (for the app `app.after9.mobile`). Put it in `mobile-app/` and commit it to your private repository, so that the cloud build finds it. It holds identifiers, not secrets. The service account key that `credentials` asks for is a secret: give it to Expo only and keep it out of the repository.
5. The app id `app.after9.mobile` cannot change after the first release. Change it now in `brand.ts` if you want another.

## 8. Needed from you before opening

- [ ] Legal clearance of the name, plus the trademark and domain. Our search was a first look, not legal clearance. **On 24 December 2026, `after9.com`, `.app`, `.shop`, `.store` and `.net` were already registered by others.** We found no record for `after9eg.com`, `after9.co`, `baad9.com` or `baad9.app`, which does not prove they are free. Check with a registrar before you print anything.
- [ ] Company name, registration, address and contacts in `brand.ts`.
- [ ] A lawyer's review of the terms, privacy, returns and seller agreement. Each page says it is a draft. Every line that waits for the lawyer or for your details is marked in `website/src/content/legal.ts`: search for `awaitingLawyer(` and replace each one with the final text in both languages.
- [ ] Tax advice on the platform fee, seller shares and invoices.
- [ ] Contracts with shops and riders, including who answers for cash.
- [ ] Payout timing and any fees. Transfers are made by hand and staff record the reference.
- [ ] Food and clinic licences, if you accept those trades.
- [ ] A last Arabic read for the brand's voice.
- [ ] Real data in place of the demo. A new live database starts empty.

## 9. Not tested, or incomplete

**Tested and working**

- Website: unit, engine and API tests on PGlite and on a real PostgreSQL 17, plus browser tests in both languages, from listing a product to releasing the commission and handling a return.
- App: its tests, `expo-doctor`, Android and iOS exports, and a complete sale on the app's **web build** in both languages.

**Not tested: needs a device or an account from you**

- **The app on a real phone or simulator.** It was built on a Windows computer without the Android SDK. Check the camera, location, notifications, offline work and phone sign-in in particular. The native iOS project needs a Mac or EAS.
- **A real deployment.** A private demo copy was built and ran on Vercel on 28 December 2026, with demo data held in the server's memory and without PostgreSQL, picture storage or the every-minute jobs. It is only for looking: a new order or account in it can disappear. The site also ran in production mode on PostgreSQL on the development computer. The Docker image was never built.
- **Outside services:** Paymob, Twilio, WhatsApp, Resend, Expo Push, S3, Bosta and the image makers. All were tested against local stand-ins that answer in the same shape, not the real service. Make one transaction on a test account before opening. With Paymob, confirm that `hmac` arrives in the link; with Twilio, that a sent message is reported as a success.

**Incomplete or limited**

- **Bosta:** the code can create and cancel a shipment, but the site does not use it yet, and receiving a shipment's status is not built. It also needs a table matching our areas to theirs, from your account. Until then, each shop's own rider delivers.
- **WhatsApp:** order messages are ready and need a template approved by Meta, named `order_update` (or set `WHATSAPP_ORDER_TEMPLATE`), in both languages, with three values: first name, news, link. For example: "Hello {{1}}, {{2}}. Follow your order: {{3}}".
- **Guests** get WhatsApp only, because we do not ask for their email. They see their tracking link after ordering.
- **Invoices:** every delivered order gets a serial number in the `invoices` table. This is not a tax invoice and is not connected to the Egyptian e-invoicing system.
- **Payout transfers** are made by hand; the ledger records them. Finance can undo a transfer recorded by mistake, with a reversing entry. The finance desk also says when the shop has not yet paid the platform the part a seller is asking for.
- **Cash money:** when a shop collects cash it owes the platform fee and the seller's share. The amount is shown to the shop and to finance under Balances, and settling it is recorded by hand. Agree with shops in the contract on when they pay.
- **Refunds:** cards and wallets go back by themselves through the payment company, and any that get stuck are shown to finance under Refunds. Cash is given back by the shop, which records it. Keep cash on until online payment has been tried.
- **Control room (`/en/admin`):** the numbers come from the database and move by themselves with every order. A night is counted from noon to noon. Support sees orders without money. “Play a trial night” appears only on a demo copy and makes simulated orders.
- **Shop desk (`/en/merchant`) and seller desk (`/en/seller`):** the same idea, and each sees only their own orders. A shop sees its net and the districts its buyers order from. A seller sees their earnings, visits to their links and the districts of the shops, never where a buyer lives. Clinics are counted in appointments, not orders. The trial night appears only on a demo copy, for demo shops.
- **Rider desk (`/en/rider`):** a rider works from the browser: goes on and off duty, sees the stops in order, picks up, delivers with the buyer's code or a photo, and sees the cash owed to each shop. It needs a connection; only the app keeps working without one. On a demo copy only, the buyer's code is shown to the rider on simulated orders, so that a delivery can be tried out.
- **Orders nobody answers:** the shop is reminded after 10 minutes and the order is cancelled after 24 hours. Both numbers are in `brand.ts`. The same WhatsApp template tells the shop too, along with an email.
- **Areas:** Greater Cairo only, and delivery is measured from the middle of the district, not from the door. The list is in `website/src/lib/areas.ts`; run `npm run sync:app` after any change.
- **There is no map inside the site or the app.** Riders open the phone's own map with the written address, and sharing their position pauses while they are in the map app.
- **Email confirmation** is needed by anyone who joins a shop's team, its riders or the staff. Without `EMAIL_DRIVER` nobody can confirm an address.
- **Newsletter:** addresses are collected in the admin desk. You send it by hand or with a mailing service, and every message needs a way to stop it.
- **New photos and packages** wait for a member of staff before people see them.
- Two build tools (`drizzle-kit` and `@expo/fingerprint`) depend on packages with `npm audit` warnings. They never run for visitors, and the available fixes break the version in use.

**Speed: the target of 90 for performance was met in the last measurement**

Lighthouse mobile, median of three runs in a freshly opened browser, 28 December 2026, on the production build running on the development computer. The figures in brackets are the three runs:

| Page | Performance | Accessibility | Best practices | SEO | JavaScript on first load (KB) |
|---|---|---|---|---|---|
| `/ar` | 100 (100, 100, 100) | 100 | 100 | 100 | 182 |
| `/ar/merchants` | 100 (79, 100, 100) | 100 | 100 | 100 | 200 |
| `/ar/p/double-six-dominoes` | 100 (100, 100, 100) | 100 | 100 | 100 | 184 |
| `/ar/blog/first-night` | 100 (100, 100, 100) | 100 | 100 | 100 | 184 |

The largest element appears in 0.9 to 1.3 seconds and the layout stays still. The home page fetches the rest of its JavaScript when the visitor first touches or scrolls the page.

The score depends on the computer: the same one, while busy, gave the home page 61 to 78 on 25 December, before the last improvements. Measure again on the real server before relying on any figure.
