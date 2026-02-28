/**
 * Component tests for the Login page.
 */

jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    refresh: jest.fn(),
  }),
}));

import { render, screen } from "@testing-library/react";
import LoginPage from "@/app/login/page";

describe("LoginPage", () => {
  it("should render the login form with username and password fields", () => {
    render(<LoginPage />);
    expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it("should render the sign in button", () => {
    render(<LoginPage />);
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });

  it("should display the DiSCa title", () => {
    render(<LoginPage />);
    expect(screen.getByText(/DiSCa Digital Scribe/)).toBeInTheDocument();
  });

  it("should display the research warning", () => {
    render(<LoginPage />);
    expect(screen.getByText(/Research Tool Only/)).toBeInTheDocument();
    expect(screen.getByText(/Do not enter real patient data/)).toBeInTheDocument();
  });

  it("should have required attributes on input fields", () => {
    render(<LoginPage />);
    const usernameInput = screen.getByLabelText(/username/i);
    const passwordInput = screen.getByLabelText(/password/i);
    expect(usernameInput).toBeRequired();
    expect(passwordInput).toBeRequired();
  });
});
