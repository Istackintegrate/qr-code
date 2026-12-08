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

### Database connected

- Neon connected; production redeploy applied migration `20261208000000_init`. An unknown QR link now does a real database lookup and returns 404.
- Open: signed-in flows are still untested; `npm install` reports 5 high severity advisories to review with `npm audit`.

### Menu and uploads

- Hamburger menu on phones; Create page shows image, document, video, website and other choices, with upload on the same page.
- MP4 and WebM uploads (50 MB) with an in-page player.
- Uploads still need S3/R2 storage connected. The page says so until then.

### File storage

- Uploads use Neon Object Storage (S3-compatible), through the keys the Neon integration already set. R2 remains an option through S3_* variables.
- Added a build-time bucket setup and upload self-test, and `/api/health`.
