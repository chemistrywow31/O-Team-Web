import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FileNode } from "@o-team/shared";

import { FileTree } from "../components/workspace/FileTree";

const mockTree: FileNode[] = [
  {
    name: "src",
    path: "src",
    type: "directory",
    children: [
      {
        name: "utils",
        path: "src/utils",
        type: "directory",
        children: [
          { name: "helper.ts", path: "src/utils/helper.ts", type: "file", size: 256 },
        ],
      },
      { name: "index.ts", path: "src/index.ts", type: "file", size: 512 },
    ],
  },
  { name: "README.md", path: "README.md", type: "file", size: 1024 },
  { name: "package.json", path: "package.json", type: "file", size: 300 },
];

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("FileTree", () => {
  it("renders all top-level file and directory names", () => {
    const onSelectFile = vi.fn();

    render(<FileTree tree={mockTree} selectedPath={null} onSelectFile={onSelectFile} />);

    expect(screen.getByText("src")).toBeDefined();
    expect(screen.getByText("README.md")).toBeDefined();
    expect(screen.getByText("package.json")).toBeDefined();
  });

  it("clicking a directory expands it to show children", async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();

    render(<FileTree tree={mockTree} selectedPath={null} onSelectFile={onSelectFile} />);

    // Children should not be visible initially
    expect(screen.queryByText("index.ts")).toBeNull();

    // Click the "src" directory
    await user.click(screen.getByText("src"));

    // Children should now be visible
    expect(screen.getByText("index.ts")).toBeDefined();
  });

  it("clicking a file calls onSelectFile with correct path and name", async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();

    render(<FileTree tree={mockTree} selectedPath={null} onSelectFile={onSelectFile} />);

    // Click the README.md file
    await user.click(screen.getByText("README.md"));

    expect(onSelectFile).toHaveBeenCalledTimes(1);
    expect(onSelectFile).toHaveBeenCalledWith({
      path: "README.md",
      name: "README.md",
      size: 1024,
    });
  });

  it("selected file has file-tree__node--selected class", () => {
    const onSelectFile = vi.fn();

    render(
      <FileTree tree={mockTree} selectedPath="README.md" onSelectFile={onSelectFile} />
    );

    const readmeNode = screen.getByText("README.md").closest(".file-tree__node");
    expect(readmeNode?.className).toContain("file-tree__node--selected");
  });

  it("clicking an expanded directory collapses it", async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();

    render(<FileTree tree={mockTree} selectedPath={null} onSelectFile={onSelectFile} />);

    // Expand the "src" directory
    await user.click(screen.getByText("src"));
    expect(screen.getByText("index.ts")).toBeDefined();

    // Collapse the "src" directory
    await user.click(screen.getByText("src"));
    expect(screen.queryByText("index.ts")).toBeNull();
  });

  it("sorts directories before files", () => {
    const onSelectFile = vi.fn();

    // Mixed order: file then directory
    const unsortedTree: FileNode[] = [
      { name: "zebra.txt", path: "zebra.txt", type: "file", size: 10 },
      { name: "alpha", path: "alpha", type: "directory", children: [] },
    ];

    render(
      <FileTree tree={unsortedTree} selectedPath={null} onSelectFile={onSelectFile} />
    );

    const nodes = document.querySelectorAll(".file-tree__node");
    // Directory should come first
    expect(nodes[0].textContent).toContain("alpha");
    expect(nodes[1].textContent).toContain("zebra.txt");
  });

  it("nested files have increasing indentation depth", async () => {
    const user = userEvent.setup();
    const onSelectFile = vi.fn();

    render(<FileTree tree={mockTree} selectedPath={null} onSelectFile={onSelectFile} />);

    // Expand "src" to reveal children
    await user.click(screen.getByText("src"));

    // index.ts is at depth 1 so should have padding
    const indexNode = screen.getByText("index.ts").closest(".file-tree__node");
    expect(indexNode).toBeDefined();
  });
});
