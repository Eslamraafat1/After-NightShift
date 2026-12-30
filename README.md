# بعد ٩ / After9

<div dir="rtl">

«بعد ٩» سوق مصري أونلاين بيخلّي المحلات تبيع بعد ما تقفل، وبيخلّي أي حد يبيع لها بلينك وياخد نصيبه لما البيعة تكمل. هنا الموقع، وتطبيق أندرويد وآيفون، والـ API اللي وراهم، بالعربي والإنجليزي. المشروع شخصي، من تصميم وبرمجة إسلام رأفت. الدليل الكامل بالعربي في أول [HANDOVER.md](HANDOVER.md).

</div>

After9 is an Egyptian online marketplace for the hours after shops close. Shops put up night offers, sellers share links to them and earn a share of each completed sale, buyers order with or without an account, and riders deliver. Everything is in Arabic and English.

**[Open the live demo](https://after9-demo.vercel.app)** · [Read the case study](https://new-portfolio-ashy-xi.vercel.app/work/after9-night-marketplace)

## What is here

| Folder | What it holds |
|---|---|
| `website/` | The public site, the marketplace, the desks for shops, sellers and staff, and the API behind both the site and the app |
| `mobile-app/` | One app for Android and iPhone, for buyers, sellers, shops and riders |
| `mobile-app/store/` | What the app stores ask for: texts, pictures, privacy answers and notes for reviewers |

## Start it on your computer

You need Node.js 24 (24.3 or later). No keys and no accounts are needed.

**Website**

```bash
cd website
npm ci
npm run setup
npm run dev
```

Open http://localhost:3000. `npm run setup` creates a local database with demo data. The demo accounts and their password are in [HANDOVER.md](HANDOVER.md).

To watch a whole night of orders play out, run `npm run simulate` in a second terminal while the website is running.

**App**, with the website running

```bash
cd mobile-app
npm ci
```

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to your computer's address on the network, for example `http://192.168.1.5:3000`. Then:

```bash
npx expo start
```

[HANDOVER.md](HANDOVER.md) says how to open it on a phone.

## The demo data is simulated

The shops, products, offers, orders and people that `npm run setup` adds are invented, and the site marks them as a simulation. A live site starts without them.

## The full guide

[HANDOVER.md](HANDOVER.md), first in Arabic and then in English: what to change and where, the keys, going live, the app stores and what is still open.

## Ownership

After9 is a personal project, designed and built by Eslam Raafat. It is not client work. All rights are reserved: you are welcome to read the code, but copying, reusing or publishing it needs written permission. Packages, fonts and other parts made by others keep their own licences, listed in `website/public/licences.txt`.

---

Built by [Eslam Raafat](https://new-portfolio-ashy-xi.vercel.app), freelance frontend developer in Egypt.
