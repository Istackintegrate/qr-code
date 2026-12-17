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
            className={`card flex flex-col gap-2 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-brand hover:shadow-lift ${active ? "border-brand ring-2 ring-brand" : ""}`}
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-pale text-brand"><Icon size={22} aria-hidden /></span>
            <span className="text-sm font-semibold">{c.label}</span>
            <span className="text-xs text-grey">{c.hint}</span>
          </Link>
        );
      })}
    </div>
  );
}
