import Link from "next/link";
import type { SeoSnapshot } from "@/lib/seo-engine";
import type { RelatedGroup } from "@/lib/related-listings";

/**
 * The generated SEO of a listing page, under its results: the intro from live
 * inventory, the FAQs that the page's FAQPage schema marks up, and links to
 * related listing pages.
 */
export function ListingSeoSection({ seo, related }: { seo: SeoSnapshot; related: RelatedGroup[] }) {
  const intro = typeof seo.intro_content === "string" ? seo.intro_content.trim() : "";
  const faqs: { question: string; answer: string }[] = Array.isArray(seo.faqs) ? seo.faqs : [];
  const groups = related.filter((g) => g.links.length > 0);
  if (!intro && !faqs.length && !groups.length) return null;
  return (
    <section className="max-w-7xl! mx-auto! px-6! py-10! space-y-8! font-manrope-page" aria-label="About these listings">
      {intro && <p className="text-base! leading-relaxed! text-slate-700! max-w-3xl!">{intro}</p>}
      {faqs.length > 0 && (
        <div>
          <h2 className="text-2xl! font-semibold! mb-6!">Frequently asked questions</h2>
          {faqs.map((f, i) => (
            <details key={i} className="rounded-lg! border! border-slate-200! p-4! mb-4! bg-white!">
              <summary className="font-semibold! cursor-pointer!">{f.question}</summary>
              <p className="mt-4!">{f.answer}</p>
            </details>
          ))}
        </div>
      )}
      {groups.length > 0 && (
        <nav aria-label="Related searches" className="grid! gap-6! sm:grid-cols-2! lg:grid-cols-3!">
          {groups.map((group) => (
            <div key={group.title}>
              <h2 className="text-lg! font-semibold! mb-3!">{group.title}</h2>
              <ul className="space-y-2!">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-emerald-700! hover:underline!">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      )}
    </section>
  );
}
