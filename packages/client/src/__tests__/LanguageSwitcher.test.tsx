import i18n from "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LanguageSwitcher } from "../components/LanguageSwitcher";

beforeEach(async () => {
  await i18n.changeLanguage("en");
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("LanguageSwitcher", () => {
  it("renders EN and Chinese buttons", () => {
    render(<LanguageSwitcher />);

    expect(screen.getByText("EN")).toBeDefined();
    expect(screen.getByText("\u4e2d")).toBeDefined();
  });

  it("EN is active by default (i18n initialized with lng: en)", () => {
    render(<LanguageSwitcher />);

    const enBtn = screen.getByText("EN");
    const zhBtn = screen.getByText("\u4e2d");

    expect(enBtn.getAttribute("aria-checked")).toBe("true");
    expect(zhBtn.getAttribute("aria-checked")).toBe("false");
  });

  it("clicking Chinese button switches language", async () => {
    const user = userEvent.setup();
    render(<LanguageSwitcher />);

    const zhBtn = screen.getByText("\u4e2d");
    await user.click(zhBtn);

    expect(zhBtn.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("EN").getAttribute("aria-checked")).toBe("false");
    expect(i18n.language).toBe("zh-TW");
  });

  it("clicking EN button switches back from Chinese", async () => {
    await i18n.changeLanguage("zh-TW");
    const user = userEvent.setup();
    render(<LanguageSwitcher />);

    const enBtn = screen.getByText("EN");
    await user.click(enBtn);

    expect(enBtn.getAttribute("aria-checked")).toBe("true");
    expect(i18n.language).toBe("en");
  });

  it("language persisted to localStorage", async () => {
    const user = userEvent.setup();
    render(<LanguageSwitcher />);

    const zhBtn = screen.getByText("\u4e2d");
    await user.click(zhBtn);

    expect(localStorage.getItem("i18n-lang")).toBe("zh-TW");
  });

  it("has radiogroup role for accessibility", () => {
    render(<LanguageSwitcher />);

    const group = screen.getByRole("radiogroup", { name: "Language" });
    expect(group).toBeDefined();
  });
});
