import assert from "node:assert/strict";
import { test } from "node:test";
import { parseContent, safeUrl, vcard } from "../src/lib/content.ts";
import { hashPassword, safeEqual, verifyPassword } from "../src/lib/crypto.ts";
import { toCsv } from "../src/lib/csv.ts";
import { matchesSignature } from "../src/lib/files.ts";
import { sameOrigin } from "../src/lib/origin.ts";
import { makePdf } from "../src/lib/pdf.ts";
import { cleanStyle, renderSvg, scanWarning, DEFAULT_STYLE } from "../src/lib/qr-svg.ts";
import { storageConfig } from "../src/lib/storage-config.mjs";
import { classifyAgent } from "../src/lib/useragent.ts";

test("passwords verify only against the right value", async () => {
  const h = await hashPassword("correct horse battery");
  assert.ok(await verifyPassword("correct horse battery", h));
  assert.ok(!(await verifyPassword("wrong", h)));
  assert.ok(!(await verifyPassword("x", "garbage")));
  assert.notEqual(h, await hashPassword("correct horse battery"));
  assert.ok(safeEqual("a", "a") && !safeEqual("a", "ab"));
});

test("unsafe destinations are rejected", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "http://localhost", "http://127.0.0.1", "http://2130706433", "http://0x7f000001", "http://192.168.1.1", "http://169.254.169.254", "http://[::1]", "https://user:pw@example.com", "intranet", ""])
    assert.throws(() => safeUrl(bad), `expected rejection: ${bad}`);
  assert.equal(safeUrl("example.com/a"), "https://example.com/a");
});

test("content is validated per type", () => {
  assert.deepEqual(parseContent("url", { url: "example.com", extra: "dropped" }), { url: "https://example.com/" });
  assert.throws(() => parseContent("url", {}), /URL is required/);
  assert.throws(() => parseContent("business", { name: "A", website: "javascript:1" }));
  assert.throws(() => parseContent("contact", { name: "A", email: "nope" }));
  assert.throws(() => parseContent("nope", {}));
});

test("vcard and csv escape hostile input", () => {
  assert.ok(vcard({ name: "A;B\nEND:VCARD" }).includes("FN:A\\;B\\nEND:VCARD"));
  assert.equal(toCsv([["=1+1", 'say "hi"']]), `"'=1+1","say ""hi"""`);
});

test("storage settings prefer S3_* and fall back to Neon's AWS_* names", () => {
  const neon = { AWS_ENDPOINT_URL_S3: "https://n.example", AWS_ACCESS_KEY_ID: "a", AWS_SECRET_ACCESS_KEY: "b", AWS_REGION: "us-east-1" };
  assert.equal(storageConfig(neon)?.bucket, "qrvault-files");
  assert.equal(storageConfig({}), null);
  // A custom endpoint never borrows the other provider's keys.
  assert.equal(storageConfig({ ...neon, S3_ENDPOINT: "https://r2.example", S3_BUCKET: "x" }), null);
});

test("file signatures", () => {
  assert.ok(matchesSignature("video/mp4", Buffer.from("\0\0\0\x18ftypmp42")));
  assert.ok(matchesSignature("video/webm", Buffer.from([0x1a, 0x45, 0xdf, 0xa3])));
  assert.ok(!matchesSignature("video/mp4", Buffer.from("<html></html>")));
  assert.ok(matchesSignature("application/pdf", Buffer.from("%PDF-1.7")));
  assert.ok(!matchesSignature("image/png", Buffer.from("<html>")));
  assert.ok(!matchesSignature("text/html", Buffer.from("PK\x03\x04")));
});

test("style input cannot inject markup, and logos force high error correction", () => {
  const s = cleanStyle({ fg: '"><script>', logo: "data:image/svg+xml;base64,AAAA", pattern: "x" });
  assert.deepEqual(s, DEFAULT_STYLE);
  assert.equal(cleanStyle({ logo: "data:image/png;base64,AAAA", ecc: "L" }).ecc, "H");
  assert.ok(!renderSvg(21, () => false, { ...DEFAULT_STYLE, label: "<script>" }).includes("<script>"));
  assert.equal(scanWarning(DEFAULT_STYLE), "");
  assert.notEqual(scanWarning({ ...DEFAULT_STYLE, fg: "#ffffff", bg: "#000000" }), "");
});

test("device classification and origin check", () => {
  assert.deepEqual(classifyAgent("Mozilla/5.0 (iPhone) AppleWebKit Version/17 Mobile Safari"), { device: "Mobile", browser: "Safari" });
  const req = (origin: string) => new Request("https://a.test/x", { headers: { origin, host: "a.test" } });
  assert.ok(sameOrigin(req("https://a.test")));
  assert.ok(!sameOrigin(req("https://evil.test")));
});

test("pdf has a valid cross-reference table", () => {
  const text = Buffer.from(makePdf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 10, 10)).toString("latin1");
  const xref = Number(text.match(/startxref\n(\d+)/)![1]);
  assert.equal(text.slice(xref, xref + 4), "xref");
  for (const [i, m] of [...text.matchAll(/^(\d{10}) 00000 n /gm)].entries()) assert.ok(text.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`));
});
