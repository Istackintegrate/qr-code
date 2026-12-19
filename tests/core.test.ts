import assert from "node:assert/strict";
import { test } from "node:test";
import { parseContent, safeUrl, vcard } from "../src/lib/content.ts";
import { hashPassword, safeEqual, verifyPassword } from "../src/lib/crypto.ts";
import { toCsv } from "../src/lib/csv.ts";
import { matchesSignature } from "../src/lib/files.ts";
import { sameOrigin } from "../src/lib/origin.ts";
import { makePdf } from "../src/lib/pdf.ts";
import { cleanStyle, renderSvg, scanWarning, DEFAULT_STYLE } from "../src/lib/qr-svg.ts";
import { detectPhoto, eventInput, newPassCode, parseFloatingTime, parsePass, registrationInput, registrationState } from "../src/lib/events.ts";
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

test("events: floating times, capacity rules and pass parsing", () => {
  assert.equal(parseFloatingTime("2026-12-20T18:30")?.toISOString(), "2026-12-20T18:30:00.000Z");
  assert.equal(parseFloatingTime("2026-02-31T10:00"), null);
  assert.equal(parseFloatingTime("tomorrow"), null);

  const ev = { closed: false, capacity: 2, startsAt: new Date("2026-12-20T18:00:00Z") };
  const before = new Date("2026-12-10T00:00:00Z");
  assert.equal(registrationState(ev, 1, before), "open");
  assert.equal(registrationState(ev, 2, before), "full");
  assert.equal(registrationState({ ...ev, closed: true }, 0, before), "closed");
  assert.equal(registrationState({ ...ev, capacity: null }, 99999, before), "open");
  assert.equal(registrationState(ev, 0, new Date("2026-12-22T00:00:00Z")), "ended");

  const token = "A".repeat(32);
  assert.deepEqual(parsePass(`https://x.app/pass/${token}`), { token });
  assert.deepEqual(parsePass(token), { token });
  assert.deepEqual(parsePass("abcd-2345"), { code: "ABCD2345" });
  assert.equal(parsePass("ABCD0123"), null); // 0 and 1 are never in a code
  assert.equal(parsePass("https://evil.example/other"), null);
  assert.match(newPassCode(), /^[A-HJ-NP-Z2-9]{8}$/);
});

test("events: capacity can be changed but never below who has registered", async () => {
  const { capacityChange } = await import("../src/lib/events.ts");
  assert.deepEqual(capacityChange("1000", 5), { capacity: 1000 });
  assert.deepEqual(capacityChange("", 5), { capacity: null });
  assert.deepEqual(capacityChange("5", 5), { capacity: 5 });
  assert.ok("error" in capacityChange("4", 5));
  assert.ok("error" in capacityChange("0", 0));
  assert.ok("error" in capacityChange("abc", 0));
  assert.ok("error" in capacityChange("10001", 0));
});

test("events: input validation", () => {
  const ok = eventInput.safeParse({ title: "Launch", description: "", location: "", startsAt: "2026-12-20T18:30", capacity: "" });
  assert.equal(ok.success && ok.data.capacity, null);
  assert.equal(eventInput.safeParse({ title: "Launch", description: "", location: "", startsAt: "2026-12-20T18:30", capacity: "0" }).success, false);
  assert.equal(eventInput.safeParse({ title: "L", description: "", location: "", startsAt: "bad", capacity: "" }).success, false);
  const reg = registrationInput.safeParse({ name: "Aisha", email: " Aisha@Example.COM ", phone: "+234 80 1234" });
  assert.equal(reg.success && reg.data.email, "aisha@example.com");
  assert.equal(registrationInput.safeParse({ name: "Aisha", email: "nope", phone: "" }).success, false);
  assert.equal(registrationInput.safeParse({ name: "Aisha", email: "a@b.co", phone: "<script>" }).success, false);
});

test("events: photos are identified by content, not by claimed type", () => {
  assert.equal(detectPhoto(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))?.ext, "jpg");
  assert.equal(detectPhoto(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext, "png");
  assert.equal(detectPhoto(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.ext, "webp");
  assert.equal(detectPhoto(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0, 0])), null); // gif is not accepted
  assert.equal(detectPhoto(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.equal(detectPhoto(new Uint8Array(0)), null);
});
