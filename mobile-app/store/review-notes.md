# Notes for the app reviewers

Paste the English part into App Store Connect > App Review Information, and into Play Console > App access.

> **Before you submit** (this part is for you, not for the reviewers): the reviewers need a server they can reach and accounts that work. The build they approve is the build people download, so a version for release must use the live site.
>
> **On the live site.** Make four accounts on the site with an email and a password, one for each row of the table below, and write them there. Make the shop your own test shop and name one of its products in step 1, so that a reviewer's order reaches nobody else. Then open the shop desk on the site and add the rider to that shop, under Riders, with the rider's email. Delete the sentence about the demo server under Payments.
>
> **On a private test server, for a test build only.** This is where the demo accounts below work. Give it a new database of its own.
> - Where you run `npm run setup`, set `DATABASE_URL` to that database, `ALLOW_DEMO_DATA=1`, and `DEMO_PASSWORD` to a password of your own. Without the last two, setup refuses a database that is not on your computer.
> - On the server set `ALLOW_DEMO_DATA=1` too. Without it the demo accounts cannot sign in.
> - With Docker, put `ALLOW_DEMO_DATA=1` and `DEMO_PASSWORD` in `.env`, and add the demo data before the first full start: `docker compose run --rm launch npm run setup`, then `docker compose up -d --build`. Use another server than the live one, because two copies on one server share the database.
> - Write your password in the table in place of `after9-demo-2026`.

---

After9 is a marketplace for shops in Egypt that sell after closing time. One app serves four roles. You can browse, open a product and place a cash order **without an account**.

| Role | Email | Password |
|---|---|---|
| Buyer | buyer@demo.after9.test | after9-demo-2026 |
| Seller | seller@demo.after9.test | after9-demo-2026 |
| Shop | merchant@demo.after9.test | after9-demo-2026 |
| Rider | rider@demo.after9.test | after9-demo-2026 |

**To change role:** Me > Open another shop, then tap the role.

**A short path**
1. As a guest, open Tonight, choose a product, add it to the bag, choose an area in Cairo and confirm with cash.
2. Sign in as the shop: the order appears under Orders. Accept it, prepare it, choose the rider.
3. Sign in as the rider: start the delivery. The location request appears here, after an explanation. You can decline and continue.
4. The buyer's order page shows the four-digit code. The rider enters it and the order is complete.

**Location** is read only while the app is open and only during a delivery the rider started. A bar on the screen shows that it is on and has a stop button.

**User content:** every product, shop, store, review and chat can be reported with the flag on its own screen, and shops and sellers' stores can be hidden. Products are reviewed before they appear.

**Account deletion:** Me > Delete account.

**Payments:** physical goods and in-person services only, so no in-app purchase. Orders on the demo server are marked as a simulation and nothing is shipped.

**Commission:** one level, for a completed sale. Nobody earns by recruiting.

Contact: *(the owner's name, phone and email go here)*
