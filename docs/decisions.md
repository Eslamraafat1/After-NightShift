# Decisions behind After9

Why things are the way they are, for whoever works on the code next.

## 2026-12-24: Name check (first check, not legal clearance)
- Web searches for "After9", "After Nine" and "بعد ٩" with Egypt, marketplace and delivery terms found no company or app using the name in this market. Night-delivery services with other names exist abroad (NightDelivery, After Hours Harrogate, Midnight City). Search results are not exhaustive.
- RDAP through rdap.org: registered: after9.com, .app, .shop, .store, .net. No record returned (404): after9eg.com, after9.co, baad9.com, baad9.app. A 404 is not proof of availability; confirm with a registrar.
- Decision: keep "After9 / بعد ٩". Nothing was purchased.

## 2026-12-24: Versions
- TypeScript 6.0 instead of 7.1: typescript-eslint 8.77 and eslint-config-next 16.5 require `<6.1.0`.
- ESLint 9 instead of 10, for the plugins bundled by eslint-config-next.

## 2026-12-24: Backend
- Phone OTP: Better Auth's phone plugin stores its generated code in clear text, so After9 ignores that code, generates its own and stores only an HMAC with expiry and an attempt counter.
- One merchant order credits at most one seller: the newest valid click among its items. Only items that click covers carry that seller's terms.
- COD orders take stock immediately and return it on cancellation. Online orders hold stock for 15 minutes until payment is confirmed.
- Coupons are funded by the merchant, so seller and platform shares do not shrink. Delivery fees are not refunded on a return.
- After a partial return, the remaining commission is released when the return window closes.
- Checkout sends the total the buyer saw; a different server total is refused instead of silently charged.
- Integration tests copy one migrated database template, cached by migration hash, to stay fast without sharing state.

## 2026-12-24: Providers (checked against official docs today)
- Paymob: Intention API at accept.paymob.com, Unified Checkout at eg.checkout.paymob.com, HMAC-SHA512 over 20 documented fields. `merchant_order_id` is outside the signature, so payments are matched by the signed `order.id`. The docs put `hmac` in the query string; confirm with a sandbox callback.
- A refund with an unknown outcome is locked for a person to check, never repeated automatically. Paymob documents no idempotency key for refunds.
- WhatsApp Cloud API v27.0 is the version in Meta's examples; confirm it is current at launch. Resend, Expo push and Twilio follow their documented contracts.
- Bosta needs a `districtId` from its own list and authenticates webhooks only by a secret header. No sandbox address is documented.
- All of these were tested only against a local mock server, never a live or sandbox account.

## 2026-12-24: Design and front end
- Images are rendered from our own Three.js sets (`npm run images`), because no image key exists. A paid provider can be switched on with `IMAGE_DRIVER`; it needs an explicit driver and model and makes 5 pictures at a time, so a key in the environment never spends money by itself.
- Long scenes use CSS sticky stages, with GSAP only moving things. Live 3D loads only on capable devices, after the page is usable; everyone else sees the rendered picture.
- Smooth scrolling starts on the first wheel event, so it costs nothing on touch devices.
- Consent is asked only when a visitor arrives through a seller's link, since that is the only optional storage.
- Tables and forms are our own small components. `@tanstack/react-table`, `react-hook-form`, `@hookform/resolvers`, `@gsap/react` and `maplibre-gl` were removed as unused.
- No map library: tracking is a drawn street, and riders are handed to the phone's own map app. This avoids a tile provider, its key and its cost.
- Open Graph pictures are made at build time with fontkit, because common tools break Arabic shaping.
- The content security policy allows inline scripts: Next writes page data that way and the marketing pages are static, so a per-request nonce is not possible there. Every other source is closed.

## 2026-12-24: Marketplace rules
- A home package has no stock of its own; it uses the stock of its parts. Its discount applies by itself when every part is in the bag, and never stacks with a coupon.
- `nightOpen` closes the whole shop for buyers; it is separate from pausing one offer.
- Confirmed referral fees join the seller's next payout.
- Riders employed by a shop hold its cash. The shop's payout balance is reduced by that cash until the rider hands it over, so it is never paid twice.
- Buyers see only the ways to pay that the server can really take. With no provider connected, that is cash.
- Orders are marked as a simulation when the shop is a demo shop.

## 2026-12-24: Mobile app
- Online classes are sold on the website only. They may need in-app purchase, so the server leaves them out of the app.
- Location is read in the foreground only, during a delivery the rider started. Background location is blocked in the manifest.
- React Compiler is on. Shared state hooks are named `useValue`, because the compiler does not treat `x.use()` as a hook.
- Tomato in the app's day theme is `#c22c13`, darker than on the website, for contrast on small text.
- Contract files (prices, order states, types) are copied from the website with `npm run sync:app`; `--check` fails if they differ.

## 2026-12-24: Accounts and operations
- Password reset links last 30 minutes, work once and sign out every device. The token travels after `#`, so it reaches no server log, and is stored hashed.
- `npm run launch` prepares a real database (tables, categories, closing hour) and makes the first admin. `npm run setup` is demo only and refuses production.
- Scheduled jobs run through one address, `/api/v1/jobs/all`; one failing job does not stop the others.
- Tests also run on real PostgreSQL: set `TEST_POSTGRES_URL` to a server where databases may be created.

## 2026-12-25: Home page speed
- Sections below the first screen arrive complete from the server and then sleep: React leaves their HTML alone until the visitor's first scroll, touch, key or pointer move, and takes them over in place afterwards, nearest first (`src/components/later.tsx`). They stay readable, clickable and visible to search engines while they sleep. What a visitor taps, types or slides before that is kept and passed on. If a section's script is lost, that section stays plain HTML and the others still wake.
- Two marks on `<html>` drive this: `data-still` (no move yet) and `data-fresh` (opened afresh, so far sections need not be laid out). The inline script in `src/lib/motion-boot.ts` sets them.
- The live 3D scenes, the scroll effects and fetching pages ahead for the header and the first two buttons also wait for that first move.
- `next-themes` was replaced by a few lines in the same inline script and in `src/lib/motion.ts`.
- Prices, whole numbers and the Cairo clock are worked out by hand (`src/lib/format.ts`, `src/lib/cairo.ts`), because opening the browser's own number and time zone tables stops a slow phone for up to a fifth of a second. Unit tests compare both with `Intl`.
- The dark veil over the first picture is a 186 byte picture instead of a CSS gradient (`scripts/veil.ts`), and the sky behind it and the shutter between pages are not drawn until they are needed. A browser that has just started must first build a drawing program for each kind of gradient, which held the first screen back by up to a second on the test computer.
- `next.config.ts` adds a compile hint, `//# allFunctionsCalledOnLoad`, to the two big framework files, so the browser compiles them off the main thread while they arrive.

## 2026-12-28: Last round
### Orders and delivery
- An online order is announced to the shop only once it is paid, and the online buyer's bag is emptied only then. Repeated payment attempts and duplicates are recorded, and money that matches no order is recorded instead of dropped.
- A shop that does not answer is reminded, then the order is cancelled after a day (`brand.ts`).
- The rider or shop closes a delivery with the buyer's code, or the shop writes a reason. Wrong codes are counted.
- Everybody but the buyer sees only the short order code.
- Only approved shops can use riders. A rider can leave only with no open run and no cash in hand. Rider steps carry a key, so a step sent twice counts once.
- Stops are numbered when the list is read, not stored. The nearest free rider is suggested; the shop decides.
- Delivery covers Greater Cairo districts only, measured from the middle of each district.

### Money
- Cards and wallets are refunded by a job after a return; the shop records cash refunds itself. A refund that gets stuck goes to a person in finance.
- What a shop owes includes the cash its riders carry. Settlements are recorded by hand.
- A payout recorded by mistake is undone with a mirror entry, never deleted. Changes to payout accounts are recorded.
- If the shop has not yet paid the platform its part, the payout screen says so (`uncovered`) but does not block the payout.
- Appointments pay no share. A booking's price never includes a seller margin.
- One commission level. A connector cannot work at the shop they brought, only shop owners confirm the link, and the fee is capped at EGP 5,000.

### People and rights
- Known customers of a shop are shown to the shop, never to the connector.
- A suspended person browses as a guest. Support staff may approve shops.
- Joining a shop team, riders or staff needs a confirmed email or phone.
- Before deleting an account, the person is told about money that is still theirs.
- In a dispute the buyer's words are kept beside the shop's.
- New photos wait for review while the old one stays up. Staff read packages before they go live.

### Links and counting
- A clean link is made with each listing. A click counts once a day per visitor who agreed to it, and a whole-store link counts only for what is in that store.
- When two devices change one bag, the last change wins.

### Site and app
- Marketing pages are built ahead; shop, order and desk pages are made on request.
- Testimonials are drawn only when real ones exist, so the site has none now.
- Share pictures have JPEG copies because some chat apps do not read newer formats.
- The article text holds marks for the name and the highest margin, filled from `brand.ts`.
- Search uses a ready JSON index. Arabic letter forms are folded for searching.
- The app says who it is with `x-client: app`, and online classes are hidden there because the stores have their own rule for digital goods.
- The app keeps the profile, the rider's runs and proof photos while offline and sends them later. The last five orders stay on the device.
- People without the app are reached by email or WhatsApp.
- Text messages have daily ceilings, so nobody can drain the balance.
- Newsletter addresses are kept apart from contact requests.
- Incoming payment notices are claimed before they are handled, so the same notice is never handled twice.
- CSV import updates products with a known code instead of repeating them.
- The showroom copy sends sign-in, share links and page reads to the API's server, because Vercel gives each its own memory and an order would be unknown to its own page. The real site has a database and uses none of this.
- The demo copy now has a Neon database on its free plan, in Frankfurt beside the site. Each build prepares its tables first and adds free appointments for the next 21 nights; it never deletes anything.
- The demo copy runs its jobs once a day, because the free plan refuses more. The real site runs them every minute.
- Live events listen on Neon's direct address, because its shared pooler hands every query to any free connection.
- Every inner page opens on a rendered place of its own: the market street, the rooftop, a shop window, a balcony, a basket on a rope, scales, locks, a front door, a newspaper kiosk, a card table and others. A small shader moves the camera through the picture with a depth map, so no 3D library is loaded there.
- Objects turn as the visitor scrolls. They are 25 rendered pictures in one file, which costs a phone far less than live 3D.
- Every scroll effect reads one number, `--p`. It is written only when motion is wanted, so a visitor who turned motion off sees each section finished.
- Edges in the depth maps are softened before use: the picture stretches there instead of tearing.
- The product page, the seller's store and order tracking are live 3D scenes built from the same models as the pictures. A picture is there first; the scene replaces it only after the visitor moves, on a device that can carry it, and with motion on.
- A shop's own uploaded photo has no 3D model, so it leans towards the pointer instead of turning.
- A cart line carries only a name, so the carton finds its model by the product's English name. A product without a model is simply not drawn; the count and the totals never depend on the drawing.
- The scooter on the tracking page shows the order's step, not the driver's real position. The real distance stays written below it.
- Pointing at a product makes it turn: 25 small views per demo product, fetched only at that moment. `npm run turns -- products` draws them again after the demo products change.
- The offline, not found and error pages are drawn inside the page itself, so they need nothing from the network.
- Desk bars are drawn as lit buildings, but keep their labels, keyboard focus and table.
- The admin desk opens on a control room: a live 3D map of Cairo where a district lights up with its orders. Distances are pressed together towards the edges, so the centre has room and the new cities still fit.
- A night there runs from noon to noon, and the window before it is cut at the same moment, so half a night is never compared with a whole one.
- The server tells the screen only that an order moved; the screen then reads again what its owner may see. Support sees no money. The map is given no name, phone or street.
- "Play a trial night" exists only on demo copies. It uses the real order engine at demo shops, and every order is marked as a simulation.
- The owner's sign, first words and contacts are kept in the database. Pages stay ready-made: they are made again when the owner saves, and otherwise at most every five minutes. The app still reads its contacts from `brand.ts`.
- The shop and the seller open on control rooms of their own, built from the same parts. "Value" there is the part that is theirs: the shop's net, or the seller's earnings.
- A seller's map lights up the districts of the shops, because a seller is told a buyer's first name and status, never their address.
- Live signals go to the shop and the seller of that order only, so nobody can count other people's orders from the timing.
- In the shop's room the orders that need an answer come before any chart: that screen is worked from all night.
- The share of visits that became orders shows only after 20 visits in the range. A share of four visits says nothing.
- Riders have a desk on the website too, with the same steps as the app. It has no offline queue; that stays with the app.
- A rider's night counts what was handed over, at the time it was, so a fee appears when it is earned. A run that failed pays nothing.
- The rider's place is shared only after they agree, for one delivery, while the desk is open, with a notice on screen and a way to stop.
- On demo copies the rider sees the door code of simulated orders, because a made-up buyer cannot read it out. A real order never shows it.
- The rider's log keeps the shop, the district and the money, and drops the buyer's name, phone and street.
