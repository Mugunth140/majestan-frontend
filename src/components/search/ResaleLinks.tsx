import Link from "next/link";
import type { ResaleLinks as ResaleLinksData } from "@/lib/api/resale-links";
import { PAGE_CONTAINER } from "@/components/site/project/project-ui";

const MAX_LOCALITIES = 12;

type Props = {
  data: ResaleLinksData | null;
  /** Path of the page being rendered; never linked to itself. */
  current?: string;
  /** Sale pages: show only this single link to the matching resale page. */
  sale?: { href: string; label: string };
};

const linkClass = "text-[#1645bf]! font-semibold! hover:underline!";

export function ResaleLinks({ data, current, sale }: Props) {
  if (!data) return null;

  if (sale) {
    if (data.total < 1) return null;
    return (
      <nav aria-label="Resale" className={`${PAGE_CONTAINER} py-6!`}>
        <Link href={sale.href} className={linkClass}>
          {`${sale.label} (${data.total})`}
        </Link>
      </nav>
    );
  }

  const steps = data.steps.filter((s) => s.total >= 1 && s.path !== current);
  const localities = data.localities
    .filter((l) => l.total >= 1 && l.path !== current)
    .slice(0, MAX_LOCALITIES);
  if (steps.length === 0 && localities.length === 0) return null;

  return (
    <nav aria-label="Resale links" className={`${PAGE_CONTAINER} py-6!`}>
      {steps.length > 0 && (
        <section className="mb-6!">
          <h2 className="text-lg! font-bold! text-gray-900! mb-3!">Resale by size</h2>
          <ul className="flex! flex-wrap! gap-x-6! gap-y-2!">
            {steps.map((s) => (
              <li key={s.key}>
                <Link href={s.path} className={linkClass}>{`${s.label} (${s.total})`}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {localities.length > 0 && (
        <section>
          <h2 className="text-lg! font-bold! text-gray-900! mb-3!">Resale in nearby localities</h2>
          <ul className="flex! flex-wrap! gap-x-6! gap-y-2!">
            {localities.map((l) => (
              <li key={l.path}>
                <Link href={l.path} className={linkClass}>{`${l.name} (${l.total})`}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </nav>
  );
}
