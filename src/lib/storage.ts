import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const storageReady = () =>
  Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);

function client() {
  if (!storageReady()) throw new Error("File storage is not configured yet.");
  return new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: true,
    // R2 rejects the SDK's default checksum on presigned uploads.
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });
}
const Bucket = () => process.env.S3_BUCKET!;

export const uploadUrl = (Key: string, ContentType: string, ContentLength: number) =>
  getSignedUrl(client(), new PutObjectCommand({ Bucket: Bucket(), Key, ContentType, ContentLength }), { expiresIn: 300 });

export function downloadUrl(Key: string, filename: string, attachment: boolean, expiresIn = 300) {
  const safe = filename.replace(/[^\w. -]+/g, "_") || "file";
  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: Bucket(), Key, ResponseContentDisposition: `${attachment ? "attachment" : "inline"}; filename="${safe}"` }),
    { expiresIn },
  );
}

export async function inspectObject(Key: string) {
  const s3 = client();
  const head = await s3.send(new HeadObjectCommand({ Bucket: Bucket(), Key }));
  const part = await s3.send(new GetObjectCommand({ Bucket: Bucket(), Key, Range: "bytes=0-15" }));
  return { size: head.ContentLength ?? 0, head: await part.Body!.transformToByteArray() };
}

export const removeObject = (Key: string) => client().send(new DeleteObjectCommand({ Bucket: Bucket(), Key }));
