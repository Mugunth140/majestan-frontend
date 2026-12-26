"use client";

import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import type { AdHeroBanner } from "@/lib/ads";
import { resolveAdHref } from "@/lib/ads";
import { responsiveImage } from "@/lib/responsive-images";

import "swiper/css";

interface HeroCarouselProps {
  banners: AdHeroBanner[];
  citySlug: string;
  /**
   * default: 4:5 on phones, 32:9 from md up (today's hero).
   * desktop-only / phone-short: used together when short phone banners exist.
   */
  variant?: "default" | "desktop-only" | "phone-short";
}

/** 1×1 transparent GIF: what a hidden variant's <picture> resolves to. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

const BOX = {
  // Phones: a square card (the 4:5 art loses a little top and bottom).
  default: "relative w-full aspect-square md:aspect-[32/9] overflow-hidden bg-white max-md:rounded-2xl",
  // Phones show the short creative instead; this one never loads there.
  "desktop-only": "relative w-full md:aspect-[32/9] overflow-hidden bg-white max-md:hidden!",
  // The short 2:1 phone banner (hero_mobile ads, one image each).
  "phone-short": "relative w-full aspect-[2/1] overflow-hidden rounded-2xl bg-[#eef1f6] md:hidden!",
} as const;

// Contained banner carousel. The slide box keeps the exact ad aspect ratio
// (32:9 on desktop, 4:5 or 2:1 on phones) so baked-in creative text is never
// cropped — unlike a full-bleed background. Resized per screen through the
// site's own optimizer: the uploads are 110-140 KB, about twice what a phone
// needs, and come from another host. First image eager (LCP), rest lazy.
const sized = (src: string) => responsiveImage(src, "100vw");

export function HeroCarousel({ banners, citySlug, variant = "default" }: HeroCarouselProps) {
  if (banners.length === 0) return null;
  const phoneImage = (banner: AdHeroBanner) => (variant === "default" ? banner.mobileImage : banner.desktopImage);
  const firstDesktop = sized(banners[0].desktopImage);
  const firstPhone = sized(phoneImage(banners[0]));
  return (
    <div className={BOX[variant]}>
      {/* The first banner is the page's largest paint. In the <head> (React
          moves it there) it starts before the browser reads this far down. */}
      {variant !== "phone-short" && (
        <link rel="preload" as="image" href={firstDesktop.src} imageSrcSet={firstDesktop.srcSet} imageSizes="100vw" media="(min-width: 768px)" fetchPriority="high" />
      )}
      {variant !== "desktop-only" && (
        <link rel="preload" as="image" href={firstPhone.src} imageSrcSet={firstPhone.srcSet} imageSizes="100vw" media="(max-width: 767px)" fetchPriority="high" />
      )}
      <Swiper
        modules={[Autoplay]}
        slidesPerView={1}
        loop={banners.length > 1}
        autoplay={{ delay: 5000, disableOnInteraction: false }}
        className="w-full! h-full!"
      >
        {banners.map((banner, i) => (
          <SwiperSlide key={banner.id}>
            <Link
              href={resolveAdHref(banner, citySlug)}
              aria-label={banner.title || "Promotion"}
              className="absolute! inset-0!"
            >
              {/* One <picture> so each device downloads only its creative. Two
                  CSS-toggled <img>s both fetched eagerly at high priority, so
                  phones also pulled the desktop banner and the LCP image
                  shared bandwidth with it. 768px = Tailwind's md breakpoint.
                  A variant hidden at some width points that width at a blank
                  data URI, so the hidden banner costs no request. */}
              <picture>
                {variant === "default" && <source media="(min-width: 768px)" srcSet={sized(banner.desktopImage).srcSet ?? banner.desktopImage} sizes="100vw" />}
                {variant === "desktop-only" && <source media="(max-width: 767px)" srcSet={BLANK} />}
                {variant === "phone-short" && <source media="(min-width: 768px)" srcSet={BLANK} />}
                <img
                  src={sized(phoneImage(banner)).src}
                  srcSet={sized(phoneImage(banner)).srcSet}
                  sizes="100vw"
                  alt={banner.title || "Promotion"}
                  className="absolute! inset-0! w-full! h-full! object-cover! object-center! max-md:object-top! select-none! pointer-events-none!"
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                />
              </picture>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
