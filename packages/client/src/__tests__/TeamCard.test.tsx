import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Team } from "@o-team/shared";
import { TeamCard } from "../components/teams/TeamCard";
import "./i18n-test-helper";

function makeTeam(entrySkill: string | null): Team {
  return {
    _id: "t1",
    name: "Test Team",
    slug: "test-team",
    source: "zip",
    sourceMeta: { originalName: "test.zip" },
    fsPath: "/data/teams/test-team",
    claudeMdPreview: "# Test\nLine 2",
    agentCount: 3,
    entrySkill,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe("TeamCard entry-skill badge", () => {
  it("renders /boss badge when team has entrySkill 'boss'", () => {
    render(<TeamCard team={makeTeam("boss")} onClick={() => {}} />);
    expect(screen.getByText("/boss")).toBeTruthy();
  });

  it("renders /levi badge for branded alias", () => {
    render(<TeamCard team={makeTeam("levi")} onClick={() => {}} />);
    expect(screen.getByText("/levi")).toBeTruthy();
  });

  it("renders plain-prompt label when entrySkill is null", () => {
    const { container } = render(<TeamCard team={makeTeam(null)} onClick={() => {}} />);
    expect(screen.getByText(/plain prompt/i)).toBeTruthy();
    // The entry-skill badge is present but carries the --plain modifier
    const badge = container.querySelector(".team-card__entry-skill");
    expect(badge?.classList.contains("team-card__entry-skill--plain")).toBe(true);
    expect(badge?.textContent?.startsWith("/")).toBe(false);
  });
});
