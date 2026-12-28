# Privacy answers for both stores

Taken from what the code sends, as of version 1.0.0. If the code changes, change these answers. The owner signs these declarations, so please have them read before submission.

**Tracking: no.** There is no advertising SDK, no analytics SDK and no data broker. Nothing is combined with other companies' data for advertising.

| What | Where it comes from | Apple: type | Google: type | Linked to the person | Required |
|---|---|---|---|---|---|
| Name | Account, guest checkout, booking | Contact Info > Name | Personal info > Name | Yes | To order |
| Email | Account | Contact Info > Email Address | Personal info > Email address | Yes | For an account |
| Phone | Checkout, booking, phone sign-in | Contact Info > Phone Number | Personal info > Phone number | Yes | To order |
| Address | Checkout, saved addresses | Contact Info > Physical Address | Personal info > Address | Yes | To order |
| Precise location | **Riders only**, while a delivery they started is open | Location > Precise Location | Location > Precise location | Yes | No |
| Orders | Checkout | Purchases > Purchase History | Financial info > Purchase history | Yes | To order |
| Payout account | Sellers and shops asking for a payout | Financial Info > Other Financial Info | Financial info > User payment info | Yes | For a payout |
| Photos | Product photos, proof of delivery | User Content > Photos or Videos | Photos and videos > Photos | Yes | No |
| Messages | Chat with a shop or support | User Content > Emails or Text Messages; Customer Support | Messages > Other in-app messages | Yes | No |
| Reviews, reports, return reasons | Written by the person | User Content > Other User Content | App activity > Other user-generated content | Yes | No |
| Account id | Account | Identifiers > User ID | Personal info > User IDs | Yes | For an account |
| Push token | After the person turns notifications on | Identifiers > Device ID | Device or other IDs | Yes | No |
| Visit to a seller's link | Only after the person agrees | Usage Data > Product Interaction | App activity > App interactions | Yes, once they order | No |

**Purpose for every row:** App Functionality (Apple) / App functionality, and Account management for the account rows (Google). The seller-link row is used to credit the seller; it is not used for advertising.

**Card details:** typed on the payment company's own page, which opens in the browser. The app and our server never receive them, so they are not declared as collected.

**Shared with others (Google's question):** the shop and its rider receive name, phone and address to carry out the order the person placed. This is a transfer the person starts, for a purpose they expect. Hosting, messaging and payment companies act as service providers.

**Security:** sent over HTTPS in a production build. The sign-in token is kept in the phone's secure storage.

**Deletion:** in the app at Me > Delete account, and on the web at `/ar/delete-account` and `/en/delete-account`. Google asks for the web address.

**Permissions**

| Permission | When it is asked | Without it |
|---|---|---|
| Location while using the app | A rider presses "start delivery", after an explanation | The delivery still works; the buyer sees stages, not a moving point |
| Camera | Taking a product or proof photo | Choose an existing photo, or use the code |
| Notifications | The person presses the button | Alerts stay in the in-app inbox |

Background location, microphone and wide photo-library access are not requested. They are blocked in `app.config.ts` on Android.
