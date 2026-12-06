import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { ESPACES_A_VENIR } from "@/lib/spaces";

/** Espaces pas encore construits : page honnête qui dit ce qui arrive et quand. */
export const dynamicParams = false;

export function generateStaticParams() {
  return ESPACES_A_VENIR.map((e) => ({ espace: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[espace]">): Promise<Metadata> {
  const { espace } = await params;
  return { title: ESPACES_A_VENIR.find((e) => e.slug === espace)?.nom };
}

export default async function EspaceAVenir({ params }: PageProps<"/[espace]">) {
  const { espace } = await params;
  const e = ESPACES_A_VENIR.find((x) => x.slug === espace);
  if (!e) notFound();
  const Icone = e.icone;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary-light">
          <Icone className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{e.nom}</h1>
          <p className="text-sm text-muted">Pas encore disponible — prévu en phase {e.phase}.</p>
        </div>
      </header>
      <section className="rounded-2xl border border-dashed border-line bg-card p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Construction className="size-4 text-warning" /> Ce que contiendra cet espace
        </div>
        <ul className="flex flex-col gap-2 text-sm text-muted">
          {e.contenu.map((c) => (
            <li key={c} className="flex gap-2">
              <span className="text-subtle">•</span>
              {c}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
