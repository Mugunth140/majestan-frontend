import { buildResaleSlug, parsePseoSlug, type PropertyTypeSlug } from "./seo-urls";

// Category URLs from the two earlier websites, still linked from old pages
// and still crawled by Google (Search Console, 2026-12-04):
//   /buy-apartments-coimbatore, /rent-co-working-peelamedu      (short URLs)
//   /apartment-sell-coimbatore, /apartment-sell-coimbatore/2    (footer links)
//   /flats-sale-rs-puram, /commercialspace-rent-sai-baba-colony (oldest site)
// The location is a city or a bare locality. New listing pages always end in
// the city, so a bare locality gets "-coimbatore" (the old sites were
// Coimbatore-only). Next config redirects can't tell the two apart, which is
// why "/commercialspace-rent-sai-baba-colony" used to land on a 404.

const TYPES: Record<string, string> = {
  apartment: "apartments",
  apartments: "apartments",
  flat: "apartments",
  flats: "apartments",
  villa: "villas",
  villas: "villas",
  independenthouse: "independent-houses",
  independenthouses: "independent-houses",
  "independent-houses": "independent-houses",
  plot: "plots",
  plots: "plots",
  farmland: "farmlands",
  farmlands: "farmlands",
  commercialspace: "commercial-spaces",
  commercialspaces: "commercial-spaces",
  "commercial-space": "commercial-spaces",
  industrialspace: "industrial-spaces",
  industrialspaces: "industrial-spaces",
  industrials: "industrial-spaces",
  coworking: "coworking",
  "co-working": "coworking",
};

const CITIES = ["coimbatore", "bangalore", "chennai"];

const typeAlternation = Object.keys(TYPES)
  .sort((a, b) => b.length - a.length)
  .join("|");

// /buy-apartments-coimbatore, /rent-co-working-peelamedu
const SHORT = new RegExp(`^/(buy|rent)-(${typeAlternation})-([a-z0-9]+(?:-[a-z0-9]+)*)$`);
// /apartment-sell-coimbatore(/2), /flats-sale-rs-puram
const FOOTER = new RegExp(`^/(${typeAlternation})-(sell|sale|rent)-([a-z0-9]+(?:-[a-z0-9]+)*)(?:/\\d+)?$`);
// Listing URLs end in a type code and id ("-ap318"); never treat those as categories.
const LISTING_CODE = /-[a-z]{1,3}\d+$/;

// 99acres-style resale aliases: /resale-flats-in-{loc}, /resale-3-bhk-flats-in-{loc}
const RESALE_TYPES: Record<string, PropertyTypeSlug> = {
  flats: "apartments",
  villas: "villas",
  "independent-house": "independent-houses",
};
const RESALE_ALIAS = /^\/resale-(?:(\d)-bhk-)?(flats|villas|independent-house)-in-([a-z0-9]+(?:-[a-z0-9]+)*)$/;
// /2bhk-apartments-for-resale-in-x, /4-plus-bhk-villas-for-sale-in-x
const BHK_ALIAS = /^\/(?:(\d)bhk|(4)-plus-bhk)-([a-z-]+-for-(?:resale|sale)-in-[a-z0-9-]+)$/;

function resaleAliasDestination(path: string): string | null {
  const bhk = BHK_ALIAS.exec(path);
  if (bhk) {
    const dest = `/${bhk[1] ?? bhk[2]}-bhk-${bhk[3]}`;
    return dest !== path && parsePseoSlug(dest.slice(1)) ? dest : null;
  }
  const resale = RESALE_ALIAS.exec(path);
  if (resale) {
    const tokens = resale[3].split("-");
    const city = tokens[tokens.length - 1];
    const locality = tokens.length > 1 ? tokens.slice(0, -1).join("-") : undefined;
    const slug = buildResaleSlug(
      RESALE_TYPES[resale[2]],
      city,
      locality,
      resale[1] ? `${resale[1]}-bhk` : undefined
    );
    return slug !== path.slice(1) && parsePseoSlug(slug) ? `/${slug}` : null;
  }
  return null;
}

function withCity(location: string): string {
  return CITIES.some((city) => location === city || location.endsWith(`-${city}`))
    ? location
    : `${location}-coimbatore`;
}

/** The current listing-page path for an old category URL, or null. */
export function legacyCategoryDestination(rawPath: string): string | null {
  const path = rawPath.toLowerCase();
  const alias = resaleAliasDestination(path);
  if (alias) return alias;
  const short = SHORT.exec(path);
  if (short && !LISTING_CODE.test(short[3])) {
    const mode = short[1] === "rent" ? "rent" : "sale";
    return `/${TYPES[short[2]]}-for-${mode}-in-${withCity(short[3])}`;
  }
  const footer = FOOTER.exec(path);
  if (footer && !LISTING_CODE.test(footer[3])) {
    const mode = footer[2] === "rent" ? "rent" : "sale";
    return `/${TYPES[footer[1]]}-for-${mode}-in-${withCity(footer[3])}`;
  }
  return null;
}
