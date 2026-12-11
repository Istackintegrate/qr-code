# QRVault

Your digital world, one scan away. Dynamic QR codes, private file sharing and scan analytics.

## Stack

Next.js (App Router, server actions), TypeScript, Tailwind CSS, Prisma, PostgreSQL, S3-compatible storage (Cloudflare R2), Resend for email. shadcn/ui is not used; the few UI primitives live in `src/components`.

## Run locally

```bash
cp .env.example .env     # fill in DATABASE_URL and DATABASE_URL_UNPOOLED at minimum
npm install
npm run db:migrate
npm run dev
npm test && npm run typecheck
```

## Deploy on Vercel

1. **Database:** in the project, open Storage, create a Neon database and connect it. This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
2. **`APP_URL`:** set it to the final public domain **before printing any code**, because it is encoded into every QR image.
3. **Uploads:** with the Neon integration, nothing to do: production builds create a private `qrvault-files` bucket in Neon Object Storage and set its CORS rule (check the `[storage]` lines in the build log, and `/api/health`). To use Cloudflare R2 instead, create a private bucket and set `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION=auto`. Add this CORS rule to the bucket:
   ```json
   [{ "AllowedOrigins": ["https://your-domain"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"] }]
   ```
4. **Email (optional):** set `RESEND_API_KEY` and `EMAIL_FROM` to enable password reset and verification.
5. Redeploy. Production builds run `prisma migrate deploy`. Preview builds skip it unless `MIGRATE_PREVIEW=1`.
6. If Deployment Protection is on, scanners without a Vercel login are blocked on protected URLs. Use the production domain or a custom domain.

## Events and passes

Sign in, open **Events and Passes**, create an event and share its link (or print its QR code). Each person who registers gets a pass page with a QR code and a backup code. At the door open **Scan passes at the door** (camera works in browsers with BarcodeDetector, such as Chrome on Android), or type the code, or press Check in next to a name. Set `RESEND_API_KEY` and `EMAIL_FROM` to also email each pass link. Event times are shown exactly as typed.

## Layout

| Path | Purpose |
| --- | --- |
| `src/app/r/[slug]` | Permanent address inside every QR code |
| `src/app/s/[slug]` | Public scan page, password gate, file access |
| `src/app/dashboard` | Signed-in application |
| `src/app/api/v1` | Developer API (documented at `/docs`) |
| `src/lib` | Auth, validation, storage, analytics, QR rendering |
| `prisma` | Schema and migrations |

## Database

`User` owns `Session`, `AuthToken`, `Asset` → `AssetVersion`, `QrCode` → `DestinationHistory` / `ScanEvent`, `Collection` → `CollectionItem`, `Campaign`, `ApiKey` and `AuditLog`. `RateLimit` holds throttling counters. Deleting a user cascades to everything they own.

## Security notes

Passwords use scrypt. Session, reset and API tokens are stored only as SHA-256 hashes. Every query is scoped to the owner. Files are private and served through 5-minute signed URLs. Scan data stores no IP address. This has not had an independent security review.

## Maintenance

Change the schema in `prisma/schema.prisma`, create a migration with `npx prisma migrate dev`, and commit both. After the first `npm install`, commit `package-lock.json` so builds are reproducible.

## Not built yet

Organizations, team roles and invitations; paid billing; social sign-in; notifications; per-user collection permissions (sharing is link on/off); trusted-domain or malware checks on destinations and uploads; consent banner (review the privacy obligations for your markets); end-to-end browser tests.
