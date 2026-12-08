import Link from "next/link";
import type { Content } from "@/lib/content";
import { Field } from "./ui";

function Area({ label, name, value, required }: { label: string; name: string; value?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea name={name} rows={4} className="input" defaultValue={value} required={required} />
    </label>
  );
}

export function ContentFields({ type, value = {}, assets = [], assetId }: { type: string; value?: Content; assets?: { id: string; name: string }[]; assetId?: string | null }) {
  const f = (label: string, name: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field key={name} label={label} name={name} defaultValue={value[name]} {...extra} />
  );
  switch (type) {
    case "text":
      return <Area label="Text" name="text" value={value.text} required />;
    case "contact":
      return <>{f("Full name", "name", { required: true })}{f("Job title", "title")}{f("Company", "company")}{f("Phone", "phone", { type: "tel" })}{f("Email", "email", { type: "email" })}{f("Website", "website")}{f("Address", "address")}</>;
    case "business":
      return <>{f("Business or portfolio name", "name", { required: true })}<Area label="About" name="about" value={value.about} />{f("Phone", "phone", { type: "tel" })}{f("Email", "email", { type: "email" })}{f("Website", "website")}{f("Address", "address")}</>;
    case "product":
      return <>{f("Product name", "name", { required: true })}<Area label="Description" name="about" value={value.about} />{f("Price", "price")}{f("SKU", "sku")}{f("Product link", "website")}</>;
    case "file":
      return assets.length ? (
        <>
          <label className="block">
            <span className="label">File</span>
            <select name="assetId" className="input" defaultValue={assetId ?? ""} required>
              <option value="">Choose a file…</option>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          {f("Note shown to visitors", "note")}
        </>
      ) : (
        <p className="muted">Upload a file in the <Link href="/dashboard/assets" className="underline">Asset Library</Link> first.</p>
      );
    default:
      return f("Destination URL", "url", { required: true, placeholder: "https://example.com", inputMode: "url" });
  }
}
