# Development log

## 2026-12-08

- First implementation: accounts, dynamic QR codes, designer and exports, asset library, collections, campaigns, analytics, developer API.
- Tested without a full install (package downloads were unavailable): 8 unit tests, QR decode check of six designs with OpenCV, migration and key SQL on PostgreSQL 16.
- Not yet tested: any signed-in flow in a running app, uploads against real storage, email delivery.

### First deployment

- Live at https://qrvault-nine.vercel.app (Vercel project `qrvault`). Production build compiled and type-checked (Next.js 16).
- Checked live: landing and register pages load, `/dashboard` redirects to sign-in, the API answers 503 without a database, an unknown QR link returns 404.
- No database, storage or email is connected yet, so accounts and everything behind them do not work yet.
- Vercel's GitHub app has no access to this repository, so this deployment's install step clones the public repo. Pushes do **not** auto-deploy. After granting access, connect the repo under Project Settings → Git and reset the Install and Build Command overrides to default.
