import { Theme } from "@radix-ui/themes";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const redirect = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/projects/seo",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  redirect: (path: string) => redirect(path),
}));
import { SeoAdminShell } from "./seo-admin-shell";
import ListingPagesRoute from "./seo/page";
import NewListingRoute from "./seo/new/page";
import EditListingRoute from "./seo/[id]/page";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  redirect.mockReset();
});

describe("SEO admin has no listing pages section", () => {
  it("nav_has_no_listing_pages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ name: "SEO", email: "seo@example.com" }),
            { status: 200 },
          ),
      ),
    );
    render(
      <Theme>
        <SeoAdminShell>
          <p>content</p>
        </SeoAdminShell>
      </Theme>,
    );
    expect(
      await screen.findByRole("link", { name: /Projects/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Listing pages/ }),
    ).not.toBeInTheDocument();
  });

  it("old_listing_routes_redirect_to_projects", () => {
    ListingPagesRoute();
    NewListingRoute();
    EditListingRoute();
    expect(redirect.mock.calls).toEqual([
      ["/admin/projects/seo"],
      ["/admin/projects/seo"],
      ["/admin/projects/seo"],
    ]);
  });
});
