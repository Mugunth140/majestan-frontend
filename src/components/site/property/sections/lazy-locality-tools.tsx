"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { WhenNear } from "@/components/ui/when-near";
import type { LocalityGoogleMap as MapComponent } from "./LocalityGoogleMap";
import type { PlaceDistanceSearch as SearchComponent } from "../PlaceDistanceSearch";

/*
 * Both load Google Maps (its loader plus Google's own scripts) and sit far
 * down the page, so neither is fetched until the visitor scrolls near it.
 */
const GoogleMap = dynamic(() => import("./LocalityGoogleMap").then((m) => m.LocalityGoogleMap), { ssr: false });
const DistanceSearch = dynamic(() => import("../PlaceDistanceSearch").then((m) => m.PlaceDistanceSearch), { ssr: false });

export function LazyLocalityGoogleMap(props: ComponentProps<typeof MapComponent>) {
  return (
    <WhenNear className="h-[400px]!">
      <GoogleMap {...props} />
    </WhenNear>
  );
}

export function LazyPlaceDistanceSearch(props: ComponentProps<typeof SearchComponent>) {
  return (
    <WhenNear className="h-[180px]!">
      <DistanceSearch {...props} />
    </WhenNear>
  );
}
