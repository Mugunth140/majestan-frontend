// site/majestan-frontend/src/components/site/project/ProjectEnquiryActions.test.tsx
import { act, render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectEnquiryActions } from "./ProjectEnquiryActions";
import { PROJECT_ENQUIRE_EVENT } from "./enquiry-events";
import { useUserAuthStore } from "@/store/userAuthStore";
import { OFF_MARKET_ENQUIRY_NOTE } from "@/lib/inventory-availability";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "",
}));

vi.mock("@/lib/api", () => ({ createProjectEnquiry: vi.fn() }));

// ProjectEnquiryActions nests UserAuthModal, which imports the OTP client.
vi.mock("@/lib/otp-auth", () => ({
  requestLoginOtp: vi.fn(),
  requestRegisterOtp: vi.fn(),
  verifyLoginOtp: vi.fn(),
  verifyRegisterOtp: vi.fn(),
}));

import { createProjectEnquiry } from "@/lib/api";

const PROJECT = {
  id: 6,
  projectCode: "PA0006",
  slug: "emerald-heights-coimbatore-pa0006",
  name: "Emerald Heights",
  projectType: "apartment",
  city: "Coimbatore",
};

function logIn() {
  useUserAuthStore.setState({
    token: "tok",
    isAuthenticated: true,
    user: { id: 7, name: "Rahul", email: "r@x.com", phone: "9876543210", role: "user" },
  });
}

afterEach(() => {
  cleanup();
  useUserAuthStore.setState({ token: null, user: null, isAuthenticated: false });
  vi.clearAllMocks();
});

describe("ProjectEnquiryActions", () => {
  it("reopens sign-in after a 401 and resumes the enquiry with the new session", async () => {
    const user = userEvent.setup();
    useUserAuthStore.setState({
      token: "expired", isAuthenticated: true,
      user: { id: 7, name: "Rahul", email: "r@x.com", phone: "9876543210", role: "user" },
    });
    vi.mocked(createProjectEnquiry).mockRejectedValueOnce(Object.assign(new Error("Session expired"), { status: 401 }));
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /enquire now/i }));
    await user.click(await screen.findByRole("button", { name: /submit enquiry/i }));
    expect(await screen.findByRole("dialog", { name: /welcome back/i })).toBeInTheDocument();
    expect(useUserAuthStore.getState().isAuthenticated).toBe(false);
    act(() => useUserAuthStore.getState().login("renewed", { id: 7, name: "Rahul", email: "r@x.com", phone: "9876543210", role: "user" }));
    vi.mocked(createProjectEnquiry).mockResolvedValueOnce({ id: 80, submitted: true });
    await user.click(await screen.findByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenLastCalledWith(expect.objectContaining({ intent: "enquiry" }), "renewed");
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
  });

  it("asks logged-out visitors to log in first, rather than opening the form", async () => {
    const user = userEvent.setup();
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /enquire now/i }));
    // auth modal opens (OTP entry) rather than the enquiry form:
    expect(await screen.findByRole("dialog", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("selects a time slot from the picker and posts intent site_visit", async () => {
    const user = userEvent.setup();
    logIn();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 78, submitted: true });
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /schedule visit/i }));

    // Tomorrow, so no slot is already past.
    const dates = within(await screen.findByRole("radiogroup", { name: /visit date/i })).getAllByRole("radio");
    await user.click(dates[1]);
    const slot = within(screen.getByRole("radiogroup", { name: /visit time/i })).getByRole("radio", { name: "8:00 AM" });
    await user.click(slot);
    expect(slot).toHaveAttribute("aria-checked", "true");

    await user.click(screen.getByRole("button", { name: /book visit/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 6, intent: "site_visit", visitSlot: "08:00" }),
      "tok",
    );
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
  });

  it("submits the contracted project payload shape with the bearer token", async () => {
    const user = userEvent.setup();
    logIn();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 77, submitted: true });
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /enquire now/i }));

    expect(await screen.findByText("Rahul")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      {
        projectId: 6,
        projectCode: "PA0006",
        slug: "emerald-heights-coimbatore-pa0006",
        name: "Rahul",
        phone: "9876543210",
        email: "r@x.com",
        intent: "enquiry",
      },
      "tok",
    );
    expect(await screen.findByText(/thank you/i)).toBeInTheDocument();
  });

  it("opens from the external enquiry event and sends its message invisibly", async () => {
    const user = userEvent.setup();
    logIn();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 79, submitted: true });
    render(<ProjectEnquiryActions project={PROJECT} />);
    fireEvent(
      window,
      new CustomEvent(PROJECT_ENQUIRE_EVENT, {
        detail: { intent: "enquire", message: "Need the floor plan" },
      }),
    );

    // dialog opened, with no visible message textarea (parity):
    expect(await screen.findByText("Rahul")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/anything specific/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 6, message: "Need the floor plan", intent: "enquiry" }),
      "tok",
    );
  });

  it("gates the external enquiry event behind login when logged out", async () => {
    render(<ProjectEnquiryActions project={PROJECT} />);
    fireEvent(
      window,
      new CustomEvent(PROJECT_ENQUIRE_EVENT, { detail: { message: "hi" } }),
    );
    expect(await screen.findByRole("dialog", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("resumes the pending event message after OTP login and sends it", async () => {
    const user = userEvent.setup();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 79, submitted: true });
    render(<ProjectEnquiryActions project={PROJECT} />);
    fireEvent(
      window,
      new CustomEvent(PROJECT_ENQUIRE_EVENT, {
        detail: { intent: "enquire", message: "Need the floor plan" },
      }),
    );
    expect(await screen.findByRole("dialog", { name: /welcome back/i })).toBeInTheDocument();

    act(() => {
      useUserAuthStore.setState({
        token: "tok",
        isAuthenticated: true,
        user: { id: 7, name: "Rahul", email: "r@x.com", phone: "9876543210", role: "user" },
      });
    });

    expect(await screen.findByText("Rahul")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/anything specific/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 6, message: "Need the floor plan", intent: "enquiry" }),
      "tok",
    );
  });

  it("opens from externalOpen while logged in", async () => {
    logIn();
    render(<ProjectEnquiryActions project={PROJECT} hideTriggers externalOpen={{ intent: "enquire", token: 1 }} />);
    expect(await screen.findByText("Rahul")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /enquire now/i })).not.toBeInTheDocument();
  });

  it("collapses contact details on the visit dialog when contact is complete", async () => {
    const user = userEvent.setup();
    logIn();
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /schedule visit/i }));

    // Summary line stands in for the full card:
    const toggle = await screen.findByRole("button", { name: /your contact details/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByPlaceholderText(/your full name/i)).not.toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Rahul")).toBeInTheDocument();
  });

  it("leaves contact open on the visit dialog when the name is missing", async () => {
    const user = userEvent.setup();
    useUserAuthStore.setState({
      token: "tok",
      isAuthenticated: true,
      user: { id: 8, name: "Majestan User", email: "", phone: "9876543210", role: "user" },
    });
    render(<ProjectEnquiryActions project={PROJECT} />);
    await user.click(screen.getByRole("button", { name: /schedule visit/i }));
    expect(await screen.findByPlaceholderText(/your full name/i)).toBeInTheDocument();
  });
});

describe("off-market projects", () => {
  it.each(["booked", "sold", "unavailable", "rented"])(
    "replaces the actions for %s with a no-longer-active notice and one enquiry",
    (status) => {
      render(<ProjectEnquiryActions project={{ ...PROJECT, status }} />);
      expect(screen.getByRole("status")).toHaveTextContent("This listing is no longer active.");
      expect(screen.getByRole("status")).toHaveTextContent(/similar projects that are still available/i);
      expect(screen.getAllByRole("button", { name: /enquire now/i })).toHaveLength(1);
      expect(screen.queryByRole("button", { name: /schedule visit/i })).not.toBeInTheDocument();
    },
  );

  it("sends logged-out visitors straight to sign-in", async () => {
    const user = userEvent.setup();
    render(<ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} />);
    await user.click(screen.getByRole("button", { name: /enquire now/i }));
    expect(await screen.findByRole("dialog", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("opens an enquiry-only dialog and tags the lead as wanting alternatives", async () => {
    const user = userEvent.setup();
    logIn();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 90, submitted: true });
    render(<ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} />);
    await user.click(screen.getByRole("button", { name: /enquire now/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("tab")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 6,
        projectCode: "PA0006",
        slug: "emerald-heights-coimbatore-pa0006",
        intent: "enquiry",
        message: OFF_MARKET_ENQUIRY_NOTE,
      }),
      "tok",
    );
    expect(await screen.findByText(/similar available options/i)).toBeInTheDocument();
  });

  it("turns a section's visit request into an alternatives enquiry, keeping its note", async () => {
    const user = userEvent.setup();
    logIn();
    vi.mocked(createProjectEnquiry).mockResolvedValue({ id: 91, submitted: true });
    render(<ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} />);
    fireEvent(
      window,
      new CustomEvent(PROJECT_ENQUIRE_EVENT, { detail: { intent: "visit", message: "Need the floor plan" } }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: /book visit/i })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /submit enquiry/i }));
    expect(createProjectEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ intent: "enquiry", message: `${OFF_MARKET_ENQUIRY_NOTE}\nNeed the floor plan` }),
      "tok",
    );
    expect(createProjectEnquiry).not.toHaveBeenCalledWith(expect.objectContaining({ intent: "site_visit" }), expect.anything());
  });

  it("opens the alternatives enquiry from a card's external visit request", async () => {
    logIn();
    render(
      <ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} hideTriggers externalOpen={{ intent: "visit", token: 1 }} />,
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /submit enquiry/i })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /book visit/i })).not.toBeInTheDocument();
  });
  it("routes section events by the current status after the project goes off-market while mounted", async () => {
    logIn();
    const { rerender } = render(<ProjectEnquiryActions project={{ ...PROJECT, status: "published" }} />);
    rerender(<ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} />);
    fireEvent(window, new CustomEvent(PROJECT_ENQUIRE_EVENT, { detail: { intent: "visit" } }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /submit enquiry/i })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /book visit/i })).not.toBeInTheDocument();
  });

  it("leaves section events to the detail page's own form, not listing cards", () => {
    logIn();
    render(<ProjectEnquiryActions project={{ ...PROJECT, status: "booked" }} hideTriggers />);
    fireEvent(window, new CustomEvent(PROJECT_ENQUIRE_EVENT, { detail: { intent: "enquire" } }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
