import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

/** Mutable mock UI store state for testing. */
let mockUIStoreState = {
  isConnected: true,
  reconnectAttempts: 0,
};

vi.mock("../stores/uiStore", () => ({
  useUIStore: (selector?: (state: typeof mockUIStoreState) => unknown) => {
    if (typeof selector === "function") {
      return selector(mockUIStoreState);
    }
    return mockUIStoreState;
  },
}));

import { DisconnectionBanner } from "../components/DisconnectionBanner";

beforeEach(() => {
  vi.clearAllMocks();
  mockUIStoreState = {
    isConnected: true,
    reconnectAttempts: 0,
  };
});

afterEach(() => {
  cleanup();
});

describe("DisconnectionBanner", () => {
  it("renders nothing when isConnected is true", () => {
    mockUIStoreState.isConnected = true;

    const { container } = render(<DisconnectionBanner />);

    expect(container.innerHTML).toBe("");
  });

  it("renders full-width banner when isConnected is false", () => {
    mockUIStoreState.isConnected = false;
    mockUIStoreState.reconnectAttempts = 1;

    render(<DisconnectionBanner />);

    const banner = screen.getByRole("alert");
    expect(banner).toBeDefined();
    expect(banner.className).toContain("disconnection-banner");
  });

  it("shows base text without attempt count when reconnectAttempts <= 2", () => {
    mockUIStoreState.isConnected = false;
    mockUIStoreState.reconnectAttempts = 2;

    render(<DisconnectionBanner />);

    const banner = screen.getByRole("alert");
    expect(banner.textContent).toContain("Connection lost, reconnecting...");
    expect(banner.textContent).not.toContain("(attempt");
  });

  it("shows attempt count when reconnectAttempts > 2", () => {
    mockUIStoreState.isConnected = false;
    mockUIStoreState.reconnectAttempts = 3;

    render(<DisconnectionBanner />);

    const banner = screen.getByRole("alert");
    expect(banner.textContent).toContain("(attempt 3)");
  });

  it("has correct CSS class for styling", () => {
    mockUIStoreState.isConnected = false;

    render(<DisconnectionBanner />);

    const banner = screen.getByRole("alert");
    expect(banner.className).toBe("disconnection-banner");
  });

  it("disappears when isConnected transitions from false to true", () => {
    mockUIStoreState.isConnected = false;

    const { container, rerender } = render(<DisconnectionBanner />);
    expect(screen.getByRole("alert")).toBeDefined();

    // Simulate reconnection
    mockUIStoreState.isConnected = true;
    rerender(<DisconnectionBanner />);

    expect(container.innerHTML).toBe("");
  });
});
