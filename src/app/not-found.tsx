import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <p className="text-5xl font-semibold text-primary-light">404</p>
      <h1 className="text-xl font-semibold">Cette page n&apos;existe pas</h1>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-white">
        Retour à Mon Jour
      </Link>
    </div>
  );
}
