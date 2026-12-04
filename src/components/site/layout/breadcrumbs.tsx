import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export type BreadcrumbsProps = {
  items: BreadcrumbItem[];
  /**
   * When true, renders the page's one BreadcrumbList (JSON-LD). Pages that
   * describe their trail elsewhere (WebPage.breadcrumb) pass false.
   */
  jsonLd?: boolean;
};

/**
 * Generates JSON-LD structured data for BreadcrumbList schema.
 * @see https://schema.org/BreadcrumbList
 */
function buildBreadcrumbJsonLd(items: BreadcrumbItem[]): object {
  const baseUrl = "https://www.majestanrealty.com";
  const listItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: baseUrl,
    },
    ...items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 2,
      name: item.label,
      ...(item.href ? { item: `${baseUrl}${item.href}` } : {}),
    })),
  ];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: listItems,
  };
}

export function Breadcrumbs({ items, jsonLd = true }: BreadcrumbsProps) {
  return (
    <>
      <nav
        className="font-manrope flex items-center text-[11px]! text-gray-500 overflow-x-auto whitespace-nowrap hide-scrollbar py-1!"
        aria-label="Breadcrumb"
      >
        <ol className="flex items-center gap-0.5 min-w-0">
          <li className="flex items-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-gray-400 hover:text-[#27427f] transition-colors px-1 py-0.5!"
            >
              <Home className="w-3.5! h-3.5!" />
              <span className="sr-only">Home</span>
            </Link>
          </li>

          {items.map((item, index) => {
            const isLast = index === items.length - 1;

            return (
              <li key={`${item.label}-${index}`} className="flex items-center">
                <ChevronRight className="w-4! h-4! text-gray-400! mx-0.5! shrink-0!" />
                {isLast || !item.href ? (
                  <span
                    className="text-gray-700! tracking-wide! text-base! font-normal capitalize! truncate max-w-[200px] md:max-w-[300px] px-1 py-0.5!"
                    aria-current={isLast ? "page" : undefined}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="text-gray-500 hover:text-[#27427f] text-base! transition-colors truncate max-w-[150px] md:max-w-[250px] px-1 py-0.5!"
                  >
                    <span className="capitalize! hover:text-[#27427f] transition-colors cursor-pointer">{item.label}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(buildBreadcrumbJsonLd(items)),
          }}
        />
      )}
    </>
  );
}
