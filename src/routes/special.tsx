import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CustomizePage } from "./customize";
import { LocaleSync } from "@/components/locale-sync";
import { storefrontDetailCopy } from "@/lib/storefront-detail-copy";
import { useStore } from "@/lib/store";
import { requestedLocale } from "@/lib/locale-preference";

export const Route = createFileRoute("/special")({
  validateSearch: (search: Record<string, unknown>): { lang?: ReturnType<typeof requestedLocale> } => ({ lang: requestedLocale(search.lang) }),
  head: () => ({ meta: [
    { title: "JIDOKAAN · Special Studio" },
    { name: "robots", content: "noindex, nofollow, noarchive" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: CustomerSpecialPage,
});

function CustomerSpecialPage() {
  const { lang } = Route.useSearch();
  const locale = useStore(s => s.locale);
  const copy = storefrontDetailCopy(lang ?? locale);
  // Older links carry their customer key only in the fragment. A plain URL
  // opens the same released catalog without requiring a key.
  const [token, setToken] = useState<string | null | undefined>(null);
  useEffect(() => {
    const readLink = () => {
      const hash = window.location.hash;
      if (!hash) {
        setToken(undefined);
        return;
      }
      const value = new URLSearchParams(hash.slice(1)).get("key") ?? "";
      setToken(/^[a-f0-9]{64}$/.test(value) ? value : "");
    };
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  if (token === null || token === "") return (
    <main className="flex min-h-dvh items-center justify-center bg-white px-6 text-center text-black">
      <LocaleSync requestedLocale={lang} />
      <div className="max-w-sm">
        <h1 className="text-2xl font-black tracking-wide">JIDOKAAN</h1>
        <p role={token === null ? "status" : "alert"} className="mt-4 text-sm text-neutral-600">
          {token === null ? copy.loading : copy.invalidLink}
        </p>
      </div>
    </main>
  );
  return <CustomizePage key={token ?? "customer"} lang={lang} entry="customer" shareToken={token} />;
}
