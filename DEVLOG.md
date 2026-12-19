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

### Events and passes

- Organisers create an event (title, time, place, optional capacity) and get a public registration link and QR code.
- Anyone with the link registers (name, email, optional phone) and gets a pass page with its own QR code and an 8-character backup code. If email sending is configured the pass link is also emailed.
- Door check-in: a camera scanner (browsers with BarcodeDetector, such as Chrome on Android) or typed code, plus a Check in button per person. A pass works once; a second scan reports the earlier time.
- Safeguards: capacity enforced inside a serializable transaction, one registration per email per event, IP and per-event rate limits, only the owner can scan or see the list, pass tokens stored only as hashes.
- Event times are shown exactly as typed (no time zone conversion).
- Verified: migration applied on a local PostgreSQL, rules unit-tested (11 tests). Not verified locally: the database calls and pages, which only the production build and a real browser can exercise.

### Photos at registration, password toggle, new look

- Events can ask each person for a photo (on by default). The browser shrinks it to 640 px and strips its metadata; the server checks the real file type from its first bytes, stores it in the private bucket, and shows it to the organiser on the scan result and in the people list. Only the organiser (and the pass holder, through the secret pass link) can open it, through links that last one minute. Photos are deleted with the registration, the event, or the account.
- Every password box has a show/hide eye button.
- Restyled the whole app with a new design system: royal-blue to violet gradient, yellow accent, navy text, Manrope and DM Sans, pill buttons, large rounded cards, soft navy shadows. All colours live in the tokens at the top of `src/app/globals.css`.
- Not verified locally: the pages themselves (only the production build and a browser can render them).

### Motion

- Landing page: staged entrance of the headline and buttons, floating QR card and badges, a scanning line over the QR code, drifting background glows, and content that rises into view while scrolling (CSS scroll-driven animation, so no scripts; browsers without it simply show the content).
- Dashboard pages ease in block by block on every navigation (`src/app/dashboard/template.tsx`); the mobile menu slides open; buttons give press feedback; the sign-in card, public pass pages and scan results pop in.
- All motion is switched off when the device asks for reduced motion.

### Sign-out safety

- The QRVault logo inside the dashboard now goes to the dashboard, not the public home page.
- Signing out asks for confirmation in a dialog ("Sign out of QRVault?"); Escape, clicking outside or "Stay signed in" keeps the session.
- Signed-in people who open the sign-in, create-account or forgot-password pages are sent to the dashboard (reset and email-verify links still work while signed in).
- Door scan photos are larger (up to 192 px) and photos in the people list open full size in a new tab.

### Organiser view on a scanned pass

- Opening a pass link while signed in as the event's organiser (for example after scanning with the ordinary phone camera) shows an organiser screen: large photo, name, contact, code, status and a Check in button. Everyone else sees the guest's own pass. The dashboard scanner still checks in automatically.

### Mobile menu as an overlay

- On phones the menu now floats over the page with a dimmed backdrop instead of pushing the content down; the page behind does not scroll while it is open. Tapping outside, Escape, or choosing a link closes it.

### Camera permission fix

- The Permissions-Policy header said `camera=()`, which made every browser refuse the door scanner's camera ("access denied") before asking the user. It is now `camera=(self)`: only QRVault's own pages may ask for the camera; other embedded sites still cannot. Microphone and location stay off.

## 2026-12-17 — The door scanner now really scans

- The camera used to rely on the phone's built-in QR reader (BarcodeDetector), which many phones and browsers do not have, so it showed the camera but never read anything. Added the `jsqr` decoder as a fallback; the built-in reader is still used first when present.
- Scanning is automatic: hold the pass inside the frame and it checks in with no tap.
- Clear results: big green CHECKED IN with name and photo; amber ALREADY CHECKED IN; red NOT REGISTERED (valid-looking pass that is not on this event's list); red INVALID QR CODE (any other QR). Phone buzzes on each result.
- Server now returns `invalid` (not a pass at all) separately from `not_found` (not registered).
- Not tested on a real phone camera from here; the decoder library is installed during the Vercel build.

## 2026-12-17 — Installable app (PWA)

- Chrome refused to install because the site had no web app manifest, no PNG icons (only an SVG) and no service worker.
- Added `src/app/manifest.ts` (name, standalone display, start at /dashboard, theme colours, shortcuts), PNG icons in `public/icons` (192, 512, maskable 512, Apple touch 180), `public/sw.js` and `RegisterSW` in the root layout.
- The service worker is network-only: it stores no pages or account data, and only shows an offline message when the phone has no connection.

## 2026-12-18 — Attendance analytics

### Attendance analytics for events for events

- Suggested by a fellow builder: organisers should see how many people actually checked in and get a better picture of attendance.
- Event pages now have an Attendance panel (rate, seats taken, first, latest and busiest arrival, arrivals chart, registrations per day) and a fourth stat for the attendance rate. Organiser only, same as the rest of the page.
- New `GET /api/events/{id}/analytics` returns the same numbers as JSON (see the README).
- Check-in times are real moments but the event start is a typed clock time, so nothing compares the two (no "late" or "early"). Arrival times show in the viewer's time zone.
- Verified: 18 new unit tests (counts, rates, empty and large events, bucket sizes, busiest time, sign-ups per day, sign-in, ownership, rate limit and error shape of the endpoint). The page was rendered with the real components and styles in a headless browser at desktop and phone widths.
- Not verified here: the page and endpoint against a live database (the Prisma engine could not be downloaded in this workspace), and `next build`.

## 2026-12-18 — Automatic deploys

- The qrvault Vercel project is now connected to the GitHub repo. Every push to `main` deploys by itself; the old custom install command was removed.

## 2026-12-19 — Typed pass code "Check in" gives feedback

- The Check in button next to the typed pass code did nothing when the box was empty, and the result card appeared above the form where it could be out of sight.
- Now: an empty box shows "Type the guest's 8-character pass code first", the button shows "Checking…" while it works, and the result card scrolls into view every time.

## 2026-12-19 — Editable capacity and representatives

- Event page: "Number of people you expect (capacity)" can be changed any time, up or down, or emptied for no limit. It cannot go below the number already registered. Registration reopens by itself when the limit is raised above the registered count.
- Representatives: someone who cannot come can pass their place on. The guest does it from their own pass page ("Can't come? Send someone in your place"); the organiser can do it for any not-yet-checked-in person in the people list. The seat stays; name, email, phone, photo, QR code and pass code are replaced, so the first pass stops working. Not possible after check-in or once the event has ended. Guest flow is rate limited; the representative's email must not already be registered.
- New tests: capacity rules.
