import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Building, Store } from "lucide-react";
import { PhoneMenu, type PhoneMenuProps } from "./phone-menu";

afterEach(cleanup);

const props = (over: Partial<PhoneMenuProps> = {}): PhoneMenuProps => ({
  buyLinks: [{ text: "Apartments", href: "/apartments-for-sale-in-coimbatore", icon: <Building size={18} /> }],
  rentLinks: [{ text: "Commercial", href: "/commercial-spaces-for-rent-in-coimbatore", icon: <Store size={18} /> }],
  serviceLinks: [{ text: "NRI Services", href: "/services/nri-property-investment", icon: <Store size={18} /> }],
  signedIn: false,
  savedCount: 0,
  onClose: vi.fn(),
  onSignIn: vi.fn(),
  onLogout: vi.fn(),
  ...over,
});

describe("PhoneMenu", () => {
  it("is a phone-only full menu with a Buy / Rent / Services switch", () => {
    render(<PhoneMenu {...props()} />);
    const menu = screen.getByRole("dialog", { name: "All categories" });
    expect(menu).toHaveAttribute("id", "phone-menu");
    expect(menu.className).toContain("md:hidden!");
    const rail = screen.getByRole("tablist", { name: "Categories" });
    expect(within(rail).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Buy", "Rent", "Services"]);
  });

  it("opens on Buy and switches the panel when another category is picked", () => {
    render(<PhoneMenu {...props()} />);
    expect(screen.getByRole("tab", { name: "Buy" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("link", { name: "Apartments" })).toHaveAttribute("href", "/apartments-for-sale-in-coimbatore");
    fireEvent.click(screen.getByRole("tab", { name: "Rent" }));
    expect(screen.getByRole("tab", { name: "Rent" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("link", { name: "Apartments" })).toBeNull();
    expect(screen.getByRole("link", { name: "Commercial" })).toHaveAttribute("href", "/commercial-spaces-for-rent-in-coimbatore");
  });

  it("offers projects under Buy and services under Services", () => {
    render(<PhoneMenu {...props()} />);
    expect(screen.getByRole("link", { name: "New projects" })).toHaveAttribute("href", "/projects");
    fireEvent.click(screen.getByRole("tab", { name: "Services" }));
    expect(screen.getByRole("link", { name: "NRI Services" })).toBeInTheDocument();
  });

  it("always shows the help links, whichever category is picked", () => {
    render(<PhoneMenu {...props()} />);
    const help = screen.getByRole("navigation", { name: "Help and company" });
    expect(within(help).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact-us");
    fireEvent.click(screen.getByRole("tab", { name: "Rent" }));
    expect(within(help).getByRole("link", { name: "Blogs" })).toHaveAttribute("href", "/blogs");
  });

  it("closes when a link is followed", () => {
    const p = props();
    render(<PhoneMenu {...p} />);
    fireEvent.click(screen.getByRole("link", { name: "Apartments" }));
    expect(p.onClose).toHaveBeenCalled();
  });

  it("greets a visitor with a sign-in card", () => {
    const p = props();
    render(<PhoneMenu {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(p.onSignIn).toHaveBeenCalled();
  });

  it("shows a signed-in user's name, saved count and log out", () => {
    const p = props({ signedIn: true, displayName: "Priya", savedCount: 3 });
    render(<PhoneMenu {...p} />);
    expect(screen.getByText("Priya")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Saved properties · 3" })).toHaveAttribute("href", "/wishlist");
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(p.onLogout).toHaveBeenCalled();
  });

  it("leaves posting to the header and tab bar: no post card in the menu", () => {
    render(<PhoneMenu {...props()} />);
    expect(screen.queryByRole("link", { name: /post/i })).toBeNull();
  });

  it("keeps type light to medium: no semibold or bold", () => {
    render(<PhoneMenu {...props({ signedIn: true, displayName: "Priya" })} />);
    expect(document.getElementById("phone-menu")!.outerHTML).not.toMatch(/font-(semibold|bold|extrabold)/);
  });
});
