import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { clientOptions, storageConfig } from "./storage-config.mjs";

export const storageReady = () => storageConfig() !== null;

function client() {
  const config = storageConfig();
  if (!config) throw new Error("File storage is not configured yet.");
  return new S3Client(clientOptions(config));
}
const Bucket = () => storageConfig()!.bucket;

export async function storageReachable() {
  if (!storageReady()) return false;
  return client().send(new HeadBucketCommand({ Bucket: Bucket() })).then(() => true, () => false);
}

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

export const putObject = (Key: string, Body: Uint8Array, ContentType: string) =>
  client().send(new PutObjectCommand({ Bucket: Bucket(), Key, Body, ContentType }));

export const removeObject = (Key: string) => client().send(new DeleteObjectCommand({ Bucket: Bucket(), Key }));
