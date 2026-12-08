// Production build step: ensure a private bucket with a CORS rule exists, then prove an upload works.
// It reports problems in the build log and never fails the build.
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutBucketCorsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { clientOptions, storageConfig } from "../src/lib/storage-config.mjs";

async function main() {
  const config = storageConfig();
  if (!config) return console.log("[storage] not configured: skipping.");
  if (process.env.VERCEL_ENV === "preview") return console.log("[storage] preview build: skipping.");
  const s3 = new S3Client(clientOptions(config));
  const Bucket = config.bucket;

  try {
    await s3.send(new HeadBucketCommand({ Bucket }));
    console.log("[storage] bucket exists");
  } catch (e) {
    if (e.$metadata?.httpStatusCode !== 404) throw e;
    await s3.send(new CreateBucketCommand({ Bucket }));
    console.log("[storage] private bucket created");
  }

  const origins = [process.env.APP_URL, ...[process.env.VERCEL_PROJECT_PRODUCTION_URL].map((h) => h && `https://${h}`)]
    .filter(Boolean)
    .map((u) => new URL(u).origin);
  if (origins.length) {
    await s3.send(
      new PutBucketCorsCommand({
        Bucket,
        CORSConfiguration: { CORSRules: [{ AllowedOrigins: [...new Set(origins)], AllowedMethods: ["GET", "HEAD", "PUT"], AllowedHeaders: ["content-type"] }] },
      }),
    );
    console.log("[storage] CORS set for", origins.join(", "));
  }

  const Key = `_selftest/${Date.now()}.txt`;
  const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key, ContentType: "text/plain", ContentLength: 2 }), { expiresIn: 60 });
  const put = await fetch(url, { method: "PUT", headers: { "Content-Type": "text/plain", ...(origins[0] && { Origin: origins[0] }) }, body: "ok" });
  console.log("[storage] signed upload:", put.status, "allowed origin:", put.headers.get("access-control-allow-origin"));
  const read = await fetch(await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 60 }));
  console.log("[storage] signed download:", read.status, (await read.text()) === "ok" ? "content matches" : "CONTENT MISMATCH");
  const anonymous = await fetch(`${config.endpoint.replace(/\/+$/, "")}/${Bucket}/${Key}`);
  console.log("[storage] unsigned download (should be refused):", anonymous.status);
  await s3.send(new DeleteObjectCommand({ Bucket, Key }));
}

main().catch((e) => console.error("[storage] SETUP FAILED:", e.name, e.$metadata?.httpStatusCode ?? "", e.message));
