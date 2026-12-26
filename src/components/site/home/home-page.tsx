"use client";

import type { Post } from "@/lib/blog";
import Link from "next/link";
import { Search, Handshake, TrendingUp, BarChart3, Home, BadgePercent, Store, ArrowUpRight } from "lucide-react";
import { useLocationContext } from "@/contexts/LocationContext";
import { LuxuryFeaturedSection } from "./luxury-featured-section";
import { FeaturedProjectsSection } from "./featured-projects-section";
import { BlogsSection } from "./blogs-section";
import { GoogleReviewsSection } from "./google-reviews-section";
import { HeroSection } from "./hero-section";
import { OffersCarousel } from "@/components/site/ads/offers-carousel";
import { LocalityOverviewSection } from "./locality-overview-section";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import type { HomePageData } from "@/lib/api";
import type { AdHeroBanner } from "@/lib/ads";
import Image from "next/image";
import { toLocationSlug } from "@/lib/seo-urls";
import { useEffect } from "react";
import { useMobileShell } from "@/store/mobileShellStore";





export function HomePage({ data, banners, phoneBanners = [], offers, articles = [] }: { data: HomePageData; banners: AdHeroBanner[]; phoneBanners?: AdHeroBanner[]; offers: AdHeroBanner[]; articles?: Post[] }) {
  const { location } = useLocationContext();
  // The phone search sheet reuses this page's filter lists instead of fetching.
  const setSearchFilters = useMobileShell((s) => s.setSearchFilters);
  useEffect(() => {
    setSearchFilters(data.filters);
  }, [data.filters, setSearchFilters]);
  const citySlug = toLocationSlug(location);
  

  const saleCards = [
    ["Apartment", `/apartments-for-sale-in-${citySlug}`, "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80", "for sale"],
    ["Villa", `/villas-for-sale-in-${citySlug}`, "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80", "for sale"],
    ["Individual Houses", `/independent-houses-for-sale-in-${citySlug}`, "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80", "for sale"],
    ["Plot", `/plots-for-sale-in-${citySlug}`, "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80", "for sale"],
    ["Commercial Space", `/commercial-spaces-for-sale-in-${citySlug}`, "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80", "for sale"],
  ] as const;

  const rentCards = [
    ["Office Space", `/commercial-spaces-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1631193816258-28b44b21e78b?auto=format&fit=crop&w=800&q=80", "for rent"],
    ["Warehouse", `/industrial-spaces-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80", "for rent"],
    ["Showroom", `/commercial-spaces-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80", "for rent"],
    ["Apartment", `/apartments-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80", "for rent"],
    ["Villa", `/villas-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80", "for rent"],
    ["Individual Houses", `/independent-houses-for-rent-in-${citySlug}`, "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80", "for rent"],
  ] as const;

  const helpItems = [
    ["Find Your Ideal Property", "Browse verified premium listings for plots, apartments, villas, and commercial spaces.", Search],
    ["Seamless Buying & Leasing", "Get expert, white glove assistance in property transactions, from site visits to finalizing deals.", Handshake],
    ["Investor & Seller Support", "Connect with potential buyers, tenants, and investors to maximize your property's true value.", TrendingUp],
    ["Market Insights & Updates", "Stay informed with the latest real estate trends, investment tips, and new luxury project launches.", BarChart3],
  ] as const;

  const projectCards = [
    ["Ready to Move", "/assets/images/home/ready_to_move.webp", "1545+ Projects"],
    ["Under Construction", "/assets/images/home/under_construction.webp", "148+ Projects"],
    ["New Launch", "/assets/images/home/new_launch.webp", "77+ Projects"],
    ["Resale", "/assets/images/home/resale.png", "77+ Projects"],
  ] as const;

  const serviceCards = [
    ["Property Management", "/services/property-management", "Residential and commercial leasing support from tenant search to ongoing care.", Home],
    ["Rent a Property", "/post-property", "Guided leasing support for homes, offices, warehouses, and commercial spaces.", BadgePercent],
    ["Sell a Property", "/post-property", "Market pricing, qualified leads, and hands-on support through closure.", Store],
  ] as const;

  return (
    <div id="wrapper" className="counter-scroll migrated-home">
      <SiteHeader />

      {/* pt = the fixed header's measured height, otherwise the top of the
          32:9 hero banner (and its baked-in headline) sits behind the navbar. */}
      <main className="pt-[var(--site-header-h)]!">
        <HeroSection
          sublocations={data.filters.sublocations}
          unitTypes={data.filters.unitTypes}
          banners={banners}
          phoneBanners={phoneBanners}
        />

        <section className="sale-in-cbe py-24 bg-white relative overflow-hidden max-md:py-[28px]!">
          <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 md:px-8">
            <SectionHeading
              title={`Properties for Sale in ${location}`}
              text="Explore our exclusive collection of premium residential and commercial spaces tailored to your lifestyle."
            />
            
            {/* <h3 className="mb-8 mt-12 text-xs md:text-sm font-semibold tracking-[0.15em] text-gray-400 uppercase">Explore by Category</h3> */}
            <CardRail cards={saleCards} />
          </div>
        </section>

        <LuxuryFeaturedSection 
          properties={data.handpickedProperties} 
          title="Handpicked Properties" 
          subtitle={`Curated listings across ${location}'s most sought-after localities`} 
        />

        <section className="py-24! bg-white! max-md:py-[28px]!">
          <div className="w-full! max-w-400! mx-auto! px-4! sm:px-6! md:px-8!">
            <SectionHeading
                title={`Exclusive Offers and Highlights`}
                text="Discover the latest premium updates, exclusive deals, and featured communities."
            />
            <div className="mt-12! group! max-md:mt-0! max-md:overflow-hidden! max-md:rounded-2xl!">
              <OffersCarousel ads={offers} />
            </div>
          </div>
        </section>

        <section className="py-24! pb-64! md:pb-80! lg:pb-40! max-md:py-[28px]! bg-linear-to-b! from-[#f0f4f8]! via-[#f9fafb]! to-white! relative! overflow-hidden!">
          {/* Background Image positioned at the bottom (not on phones) */}
          <div className="absolute! bottom-0! left-0! w-full! z-0! max-md:hidden!">
            <img 
              src="/assets/images/section/section-help.png" 
              alt="Majestan Support" 
              loading="lazy"
              className="w-full! h-auto! min-h-[300px]! object-cover! object-top! md:object-contain! md:object-bottom! scale-125! md:scale-100! origin-bottom!"
            />
          </div>

          <div className="w-full! max-w-[1400px]! mx-auto! px-4! sm:px-6! md:px-8! relative! z-10!">
            <div className="text-center! mb-16! max-md:mb-[18px]! max-md:text-left!">
              <h2 className="font-['Lexend',sans-serif]! text-[#0a0a0a]! leading-[1.1]! tracking-[-0.02em]! drop-shadow-sm! font-light! text-[clamp(30px,4vw,50px)]! mb-4! max-md:text-[24px]! max-md:mb-[6px]!">
                How can we help you?
              </h2>
              <p className="text-lg! font-light! text-gray-500! max-w-2xl! mx-auto! max-md:text-[14px]! max-md:line-clamp-2!">
                Supporting you at every stage of your real estate journey. From finding the perfect property to seamless transactions and market insights.
              </p>
            </div>
            
            <div className="grid! grid-cols-1! md:grid-cols-2! lg:grid-cols-4! gap-6! md:gap-8! max-md:grid-cols-2! max-md:gap-[10px]!">
              {helpItems.map(([title, text, Icon]) => (
                <article className="group! bg-white! rounded-[2rem]! p-8! max-md:rounded-[18px]! max-md:p-[14px]! shadow-[0_10px_30px_-15px_rgba(39,66,127,0.12)]! transition-all! duration-500! hover:shadow-[0_20px_40px_-15px_rgba(39,66,127,0.2)]! hover:-translate-y-2! border! border-[#27427f]/10!" key={title as string}>
                  <div className="w-14! h-14! rounded-2xl! bg-[#f9fafb]! border! border-[#27427f]/5! flex! items-center! justify-center! mb-6! max-md:mb-[10px]! max-md:w-10! max-md:h-10! transition-transform! duration-500! group-hover:scale-110! group-hover:bg-[#27427f]/5!">
                    <Icon className="w-7! h-7! text-amber-500! opacity-80!" strokeWidth={1.5} />
                  </div>
                  <h5 className="text-xl! font-['Lexend',sans-serif]! font-medium! text-[#27427f]! tracking-tight! mb-3! max-md:text-[14px]! max-md:leading-snug! max-md:mb-0!">
                    {title as string}
                  </h5>
                  <p className="text-sm! font-normal! text-[#27427f]/60! leading-relaxed! max-md:hidden!">
                    {text as string}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-24! bg-white! relative! overflow-hidden! max-md:py-[28px]!">
          <div className="w-full! max-w-[1400px]! mx-auto! px-4! sm:px-6! md:px-8!">
            <SectionHeading
              title={`Properties for Rent in ${location}`}
              text="Find the perfect rental property to match your lifestyle and business needs."
            />
            
            <CardRail cards={rentCards} gridClass="lg:grid-cols-3!" />
          </div>
        </section>

        <FeaturedProjectsSection
          projects={data.featuredProjects}
          title="Featured Projects"
          subtitle={`Explore standout new projects in ${location}`}
        />

        <LocalityOverviewSection
          items={(() => {
            const withCopy = data.filters.sublocations.filter(
              (s) => s.description && s.description.trim().length > 0
            );
            const local = withCopy.filter((s) => s.city === location);
            return (local.length > 0 ? local : withCopy).slice(0, 3);
          })()}
        />
{/* 
        <section className="pt-0 section-categories-neighborhoods tf-spacing-7">
          <div className="tf-container">
            <SectionHeading title={`Projects in ${location}`} />
            <div className="migrated-project-grid">
              {projectCards.map(([title, image, count]) => (
                <article className="box-location h-450 hover-img" key={title}>
                  <div className="image-wrap">
                    <img src={image} alt={title} />
                  </div>
                  <div className="content">
                    <h6 className="text-white">{title}</h6>
                    <span className="text-1 tf-btn style-border pd-23 text-white">
                      {count} <i className="icon-arrow-right" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section> */}

        <section className="relative! w-full! py-14! md:py-20! bg-white! overflow-hidden! max-md:py-[28px]!">
          <div className="relative! z-10! w-full! max-w-[1400px]! mx-auto! px-4! sm:px-6! md:px-8!">
            
            {/* Header Content - Centered */}
            <div className="flex! flex-col! items-center! text-center! max-w-4xl! mx-auto! mb-20! max-md:mb-[20px]!">
              <h2 className="text-4xl! md:text-5xl! lg:text-[56px]! font-light! text-slate-900! leading-tight! font-['Lexend',sans-serif]! tracking-tight! mb-6! max-md:text-[24px]! max-md:mb-[8px]!">
                Sell Your Property Fast with Majestan Realty
              </h2>
              <p className="text-slate-500! text-lg! md:text-xl! leading-relaxed! max-w-2xl! font-light! mb-10! max-md:text-[14px]! max-md:mb-[16px]!">
                Coimbatore's trusted real estate partner. Get expert guidance, quick closures, and maximum value for your home.
              </p>
              
              <Link 
                href="/post-property"
                className="inline-flex! items-center! justify-center! bg-[#ffc900]! text-slate-900! font-semibold! px-10! py-4! rounded-full! transition-all! duration-300! hover:bg-[#1e3465]! hover:text-white! hover:shadow-[0_10px_20px_-10px_rgba(39,66,127,0.4)]!"
              >
                <span className="text-md! font-normal! tracking-relaxed!">Meet Our Team</span>
              </Link>
            </div>

            {/* Cards Grid */}
            <div className="grid! grid-cols-1! md:grid-cols-3! gap-8! lg:gap-12! max-md:gap-[10px]!">
              {serviceCards.map(([title, href, text, Icon], idx) => (
                <div key={title as string} className="group/card! relative! flex! flex-col! p-8! md:p-10! max-md:p-[16px]! max-md:rounded-[18px]! rounded-4xl! bg-[#f8fafc]! border! border-slate-200/60! transition-all! duration-500! hover:bg-white! hover:shadow-[0_20px_40px_-15px_rgba(39,66,127,0.1)]! hover:-translate-y-2! hover:border-[#27427f]/20!">
                  
                  <div className="flex! items-center! gap-5! mb-8! max-md:mb-[10px]! max-md:gap-[12px]!">
                    <div className="w-14! h-14! rounded-2xl! bg-white! border! border-slate-200! flex! items-center! justify-center! transition-colors! duration-500! group-hover/card:bg-[#27427f]! group-hover/card:border-[#27427f]! shrink-0!">
                      <Icon className="w-6! h-6! text-[#27427f]! transition-colors! duration-500! group-hover/card:text-white!" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-xl! font-semibold! text-slate-900! font-['Lexend',sans-serif]! tracking-tight! leading-tight!">
                      {title as string}
                    </h3>
                  </div>
                  
                  <p className="text-slate-500! text-base! leading-relaxed! mb-10! font-light! grow! max-md:text-[14px]! max-md:mb-[10px]! max-md:line-clamp-2!">
                    {text as string}
                  </p>
                  
                  <div className="w-full! h-px! bg-slate-200! mb-6! max-md:hidden! transition-colors! duration-500! group-hover/card:bg-slate-100!"></div>
                  
                  <Link 
                    href={href as string} 
                    className="flex! items-center! text-sm! font-normal! text-slate-900! hover:text-[#27427f]! transition-colors! duration-300! uppercase! tracking-wide! max-md:normal-case! max-md:tracking-normal! max-md:font-medium! max-md:text-[#27427f]! max-md:after:absolute! max-md:after:inset-0! max-md:after:rounded-[18px]! max-md:after:content-['']!"
                  >
                    {/* Phones: the whole card is the tap target (the ::after covers it). */}
                    <span>Find out more</span>
                  </Link>
                </div>
              ))}
            </div>

          </div>
        </section>
        <BlogsSection articles={articles} />
        {/* Google reviews: the last section, right above the footer's Popular Searches */}
        <GoogleReviewsSection data={data.googleReviews ?? null} />
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({ title, text }: { title: string; text?: string }) {
  const noSubText = !text || text.trim() === "";
  
  // Split at " in " if it exists to force the city onto a new line
  const parts = title.split(" in ");
  const displayTitle = parts.length > 1 ? (
    <>
      {parts[0]} in
      <span className="!block">{parts[1]}</span>
    </>
  ) : title;

  return (
    <div className={`flex! flex-col! md:flex-row! md:items-end! md:justify-between! gap-6! mb-8! pb-4!  w-full! max-md:gap-[6px]! max-md:mb-[16px]! max-md:pb-0!`}>
      <h2 className="font-['Lexend',sans-serif]! text-[#0a0a0a]! leading-[1.1]! tracking-[-0.02em]! drop-shadow-sm! font-light! text-[clamp(30px,4vw,50px)]! !text-left! max-md:text-[24px]!">
        {displayTitle}
      </h2>
      {text ? (
        <p className="text-[15px]! md:text-base! font-normal! text-[#667085]! leading-relaxed! max-w-[45ch]! md:text-right! md:self-end! mb-1! max-md:text-[14px]! max-md:line-clamp-1!">
          {text}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Category cards. On phones a swipeable row that snaps card by card, with the
 * next card peeking in so it reads as scrollable; from md up a grid.
 * The section title already says "for sale" / "for rent", so each card's
 * label is a quiet line rather than a pill.
 */
function CardRail({
  cards,
  gridClass = "lg:grid-cols-5!"
}: {
  cards: readonly (readonly [string, string, string, string])[];
  gridClass?: string;
}) {
  return (
    <div
      className={`-mx-4! flex! snap-x! snap-mandatory! gap-3! overflow-x-auto! scroll-px-4! px-4! pb-1! [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden! sm:-mx-6! sm:scroll-px-6! sm:px-6! md:mx-0! md:grid! md:grid-cols-3! md:gap-5! md:overflow-visible! md:px-0! md:pb-0! ${gridClass}`}
    >
      {cards.map(([title, href, image, text]) => (
        <Link
          key={title}
          href={href}
          className="group! relative! isolate! flex! aspect-[4/5]! w-[72%]! shrink-0! snap-start! flex-col! justify-end! overflow-hidden! rounded-[20px]! bg-[#eef2f6]! p-5! max-md:aspect-auto! max-md:h-[140px]! max-md:w-[44%]! max-md:rounded-[16px]! max-md:p-[14px]! no-underline! focus-visible:outline-none! focus-visible:ring-2! focus-visible:ring-[#27427f]! focus-visible:ring-offset-2! sm:w-[44%]! md:aspect-auto! md:h-[320px]! md:w-auto! md:p-6!"
        >
          <img
            src={image}
            alt=""
            loading="lazy"
            className="absolute! inset-0! -z-10! h-full! w-full! object-cover! transition-transform! duration-700! ease-[cubic-bezier(0.23,1,0.32,1)]! group-hover:scale-[1.05]!"
          />
          <div
            aria-hidden="true"
            className="absolute! inset-0! -z-10! bg-[linear-gradient(180deg,rgba(10,15,28,0)_35%,rgba(10,15,28,0.25)_60%,rgba(10,15,28,0.8)_100%)]!"
          />

          {/* Corner arrow: always shown on touch, revealed on hover elsewhere */}
          <span
            aria-hidden="true"
            className="absolute! top-4! right-4! grid! h-10! w-10! max-md:top-[10px]! max-md:right-[10px]! max-md:h-[30px]! max-md:w-[30px]! place-items-center! rounded-full! bg-white/95! text-[#101828]! shadow-[0_4px_12px_-4px_rgba(10,15,28,0.35)]! transition-[opacity,transform]! duration-300! ease-[cubic-bezier(0.23,1,0.32,1)]! md:translate-y-1! md:opacity-0! md:group-hover:translate-y-0! md:group-hover:opacity-100!"
          >
            <ArrowUpRight size={18} strokeWidth={2.25} />
          </span>

          <span className="font-['Manrope',sans-serif]! text-[11px]! font-semibold! uppercase! tracking-[0.12em]! text-white/75!">
            {text}
          </span>
          <span className="mt-1.5! font-['Manrope',sans-serif]! text-[20px]! font-semibold! leading-tight! tracking-[-0.02em]! text-white! md:text-[22px]! max-md:text-[16px]!">
            {title}
          </span>
        </Link>
      ))}
    </div>
  );
}
