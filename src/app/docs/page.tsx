import { Logo } from "@/components/ui";

export const metadata = { title: "API documentation" };

const endpoints = [
  ["GET /api/v1/codes", "List your latest 100 QR codes."],
  ["POST /api/v1/codes", 'Create a code. Body: {"type":"url","label":"Menu","url":"https://example.com"}. Types: url, text, contact, business, product, file (with assetId).'],
  ["GET /api/v1/codes/{id}", "Retrieve one code."],
  ["PATCH /api/v1/codes/{id}", 'Change destination or status. Body: {"content":{"url":"https://example.com/new"},"active":true}'],
  ["GET /api/v1/codes/{id}/analytics?days=30", "Scan analytics for 7, 30, 90 or 365 days."],
  ["GET /api/v1/codes/{id}/svg", "The designed QR code as SVG."],
  ["GET /api/v1/assets", "List your latest 100 assets."],
];

export default function Docs() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <Logo />
      <h1 className="mt-6 text-3xl font-bold">API</h1>
      <p className="mt-2">Create a key under Dashboard → API Keys and send it as <code>Authorization: Bearer qrv_…</code>. The limit is 120 requests per minute per account.</p>
      <div className="mt-6 space-y-3">
        {endpoints.map(([route, text]) => (
          <div key={route} className="card">
            <code className="font-semibold break-all">{route}</code>
            <p className="muted mt-1 break-words">{text}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
