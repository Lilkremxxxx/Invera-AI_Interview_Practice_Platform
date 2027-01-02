import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { PricingComparisonSheet } from "../components/pricing/PricingComparisonSheet";

describe("PricingComparisonSheet", () => {
  it("renders the spreadsheet-style comparison labels in English (landing mode)", () => {
    render(
      <PricingComparisonSheet
        language="en"
        mode="landing"
        billingPeriod="month"
        onSelectPlan={() => undefined}
      />,
    );

    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getAllByText("Free").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Basic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pro").length).toBeGreaterThan(0);
    expect(screen.queryByText("Premium")).toBeNull();
    expect(screen.getAllByText("Price / month").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sessions every 30 days").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /choose pro/i }).length).toBeGreaterThan(0);
  });

  it("hides the Free plan in upgrade mode", () => {
    render(
      <PricingComparisonSheet
        language="en"
        mode="upgrade"
        billingPeriod="month"
        onSelectPlan={() => undefined}
      />,
    );

    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.getAllByText("Basic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pro").length).toBeGreaterThan(0);
    expect(screen.queryByText("Premium")).toBeNull();
  });

  it.each(["vi", "en"] as const)("sells only what the backend provides (%s)", (language) => {
    const { container } = render(<PricingComparisonSheet language={language} billingPeriod="month" onSelectPlan={() => undefined} />);
    expect(container).not.toHaveTextContent(/mentor|công ty|company|ưu tiên xếp lịch|lịch ưu tiên|priority scheduling|30 ngày lịch sử|30-day|tokens/i);
  });

  it("shows the extra-session price of the plan for both billing periods, as it is charged", () => {
    const prices = (billingPeriod: "month" | "year") => {
      const { getByRole, unmount } = render(<PricingComparisonSheet language="en" billingPeriod={billingPeriod} onSelectPlan={() => undefined} />);
      const text = getByRole("rowheader", { name: "Extra session" }).closest("tr")?.textContent;
      unmount();
      return text;
    };
    expect(prices("month")).toContain("35,000 VND/session35,000 VND/session30,000 VND/session");
    expect(prices("year")).toBe(prices("month"));
  });

  it("still opens for an account that holds Premium, which is no longer sold", () => {
    render(<PricingComparisonSheet language="en" mode="upgrade" currentPlanTier={"premium" as never} billingPeriod="month" onSelectPlan={() => undefined} />);
    expect(screen.getAllByText("Pro").length).toBeGreaterThan(0);
    expect(screen.queryByText("Premium")).toBeNull();
  });
});
