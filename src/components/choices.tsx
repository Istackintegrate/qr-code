import { Contact, FileText, Globe, Image, Package, Store, Type, Video, Youtube } from "lucide-react";
import Link from "next/link";
import { CHOICES } from "@/lib/choices";

const icons = { image: Image, document: FileText, video: Video, website: Globe, videolink: Youtube, text: Type, contact: Contact, business: Store, product: Package };

export function Choices({ selected }: { selected?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {CHOICES.map((c) => {
        const Icon = icons[c.id];
        const active = c.id === selected;
        return (
          <Link
            key={c.id}
            href={`/dashboard/create?choice=${c.id}#details`}
            aria-current={active ? "true" : undefined}
            className={`card flex flex-col gap-2 p-4 hover:border-brand ${active ? "border-brand ring-2 ring-brand" : ""}`}
          >
            <Icon size={22} className="text-brand-dark" aria-hidden />
            <span className="text-sm font-semibold">{c.label}</span>
            <span className="text-xs text-slate-500">{c.hint}</span>
          </Link>
        );
      })}
    </div>
  );
}
