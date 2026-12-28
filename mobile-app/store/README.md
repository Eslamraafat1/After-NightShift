# Store folder

| File | Use |
|---|---|
| `listing.json` | Name, subtitle, keywords, promotional text, short and full descriptions and release notes, in Arabic and English |
| `privacy.md` | Apple privacy labels and Google data safety answers |
| `age-rating.md` | Age rating answers |
| `payments-policy.md` | Why there is no in-app purchase |
| `review-notes.md` | Text and accounts for the reviewers |
| `screenshots/apple` | 1320 × 2868, for the 6.9-inch display |
| `screenshots/google` | 1080 × 1920 |
| `feature-ar.png`, `feature-en.png` | Google Play feature graphic, 1024 × 500 |
| `icon-512.png` | Google Play icon |

Check everything with `node store/check.mjs`.

**About the screenshots:** they show the real app with demo data, taken from its **web build** at phone size, because the computer it was built on had no iPhone, simulator or Android SDK. Before you submit, take the same screens again on a real phone: both stores want pictures of the app as it looks on the device, and demo shops should be replaced with real ones.

**Rules checked on 24 December 2026**
- Google Play: new apps and updates must target Android 16 (API 36). This project targets 36.
- Apple: uploads must be built with Xcode 26 or later and the iOS 26 SDK. EAS chooses the Xcode version; check it in the build log.
- Apple's list of accepted picture sizes was read from third-party guides, not from Apple's own table. App Store Connect shows the current list when you upload.
