/**
 * Storage settings, shared by the app and the build-time setup script.
 * S3_* (e.g. Cloudflare R2) wins; otherwise Neon Object Storage, whose AWS_* names the Neon integration sets.
 * @returns {{ endpoint: string, bucket: string, region: string, accessKeyId: string, secretAccessKey: string } | null}
 */
export function storageConfig(env = process.env) {
  const own = Boolean(env.S3_ENDPOINT);
  const config = {
    endpoint: (own ? env.S3_ENDPOINT : env.AWS_ENDPOINT_URL_S3) || "",
    bucket: env.S3_BUCKET || (own ? "" : "qrvault-files"),
    region: (own ? env.S3_REGION : env.AWS_REGION) || "auto",
    accessKeyId: (own ? env.S3_ACCESS_KEY_ID : env.AWS_ACCESS_KEY_ID) || "",
    secretAccessKey: (own ? env.S3_SECRET_ACCESS_KEY : env.AWS_SECRET_ACCESS_KEY) || "",
  };
  return config.endpoint && config.bucket && config.accessKeyId && config.secretAccessKey ? config : null;
}

/** @param {NonNullable<ReturnType<typeof storageConfig>>} config */
export const clientOptions = (config) => ({
  region: config.region,
  endpoint: config.endpoint,
  forcePathStyle: true,
  // S3-compatible providers reject the SDK's default checksum on presigned uploads.
  requestChecksumCalculation: /** @type {const} */ ("WHEN_REQUIRED"),
  responseChecksumValidation: /** @type {const} */ ("WHEN_REQUIRED"),
  credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
});
