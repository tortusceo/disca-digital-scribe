import { render, screen, fireEvent } from "@testing-library/react";
import WarningBanner from "@/components/WarningBanner";

describe("WarningBanner", () => {
  it("should render the warning text", () => {
    render(<WarningBanner />);
    expect(screen.getByText(/Research Tool Only/)).toBeInTheDocument();
    expect(screen.getByText(/Do not enter real patient data/)).toBeInTheDocument();
  });

  it("should mention the DiSCa study", () => {
    render(<WarningBanner />);
    expect(screen.getByText(/DiSCa research study/)).toBeInTheDocument();
  });

  it("should dismiss when the dismiss button is clicked", () => {
    render(<WarningBanner />);
    const dismissBtn = screen.getByRole("button", { name: /dismiss/i });
    fireEvent.click(dismissBtn);
    expect(screen.queryByText(/Research Tool Only/)).not.toBeInTheDocument();
  });
});
