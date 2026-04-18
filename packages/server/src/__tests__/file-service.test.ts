import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";
import { FileService } from "../services/file-service.js";
import { ServiceError } from "../services/team-service.js";

let tmpDir: string;
let workspaceRoot: string;

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "file-service-test-"));
  workspaceRoot = path.join(tmpDir, "workspace");
  await fsp.mkdir(workspaceRoot, { recursive: true });
});

afterEach(async () => {
  await fsp.rm(tmpDir, { recursive: true, force: true });
});

describe("FileService.safeWorkspacePath", () => {
  it("resolves a valid relative path inside workspace", () => {
    const result = FileService.safeWorkspacePath("output/report.md", workspaceRoot);
    expect(result).toBe(path.join(workspaceRoot, "output", "report.md"));
  });

  it("throws PATH_TRAVERSAL_DETECTED for ../../etc/passwd", () => {
    expect(() => FileService.safeWorkspacePath("../../etc/passwd", workspaceRoot)).toThrowError(
      expect.objectContaining({
        code: "PATH_TRAVERSAL_DETECTED",
        status: 400,
      }),
    );
  });

  it("throws PATH_TRAVERSAL_DETECTED for absolute path /etc/passwd", () => {
    expect(() => FileService.safeWorkspacePath("/etc/passwd", workspaceRoot)).toThrowError(
      expect.objectContaining({
        code: "PATH_TRAVERSAL_DETECTED",
        status: 400,
      }),
    );
  });

  it("throws PATH_TRAVERSAL_DETECTED for sneaky traversal with encoded dots", () => {
    expect(() => FileService.safeWorkspacePath("foo/../../../etc/passwd", workspaceRoot)).toThrowError(
      expect.objectContaining({
        code: "PATH_TRAVERSAL_DETECTED",
      }),
    );
  });

  it("allows path to workspace root itself", () => {
    const result = FileService.safeWorkspacePath(".", workspaceRoot);
    expect(result).toBe(workspaceRoot);
  });
});

describe("FileService.detectMimeType", () => {
  it("returns text/markdown for .md files", async () => {
    const filePath = path.join(workspaceRoot, "report.md");
    await fsp.writeFile(filePath, "# Hello");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/markdown");
  });

  it("returns image/png for .png files", async () => {
    const filePath = path.join(workspaceRoot, "image.png");
    await fsp.writeFile(filePath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("image/png");
  });

  it("returns application/json for .json files", async () => {
    const filePath = path.join(workspaceRoot, "data.json");
    await fsp.writeFile(filePath, '{"key": "value"}');
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("application/json");
  });

  it("returns text/typescript for .ts files", async () => {
    const filePath = path.join(workspaceRoot, "code.ts");
    await fsp.writeFile(filePath, "const x = 1;");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/typescript");
  });

  it("returns text/javascript for .js files", async () => {
    const filePath = path.join(workspaceRoot, "code.js");
    await fsp.writeFile(filePath, "const x = 1;");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/javascript");
  });

  it("returns text/html for .html files", async () => {
    const filePath = path.join(workspaceRoot, "page.html");
    await fsp.writeFile(filePath, "<html></html>");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/html");
  });

  it("returns text/csv for .csv files", async () => {
    const filePath = path.join(workspaceRoot, "data.csv");
    await fsp.writeFile(filePath, "a,b,c\n1,2,3");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/csv");
  });

  it("returns text/css for .css files", async () => {
    const filePath = path.join(workspaceRoot, "style.css");
    await fsp.writeFile(filePath, "body { color: red; }");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/css");
  });

  it("returns text/plain for unknown extension with valid UTF-8 content", async () => {
    const filePath = path.join(workspaceRoot, "unknown.xyz");
    await fsp.writeFile(filePath, "Hello, this is valid UTF-8 text content");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/plain");
  });

  it("returns application/octet-stream for unknown extension with binary content", async () => {
    const filePath = path.join(workspaceRoot, "unknown.xyz");
    // Write bytes that are invalid UTF-8 sequences
    const binaryBuffer = Buffer.from([
      0x00, 0x01, 0x02, 0xff, 0xfe, 0x80, 0x81, 0x82, 0x83, 0x84,
      0xc0, 0xc1, 0xfe, 0xff, 0x00, 0x01, 0x02, 0x03,
    ]);
    await fsp.writeFile(filePath, binaryBuffer);
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("application/octet-stream");
  });

  it("returns application/pdf for .pdf files", async () => {
    const filePath = path.join(workspaceRoot, "doc.pdf");
    await fsp.writeFile(filePath, "%PDF-1.4");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("application/pdf");
  });

  it("returns image/jpeg for .jpg files", async () => {
    const filePath = path.join(workspaceRoot, "photo.jpg");
    await fsp.writeFile(filePath, Buffer.from([0xff, 0xd8, 0xff]));
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("image/jpeg");
  });

  it("returns image/jpeg for .jpeg files", async () => {
    const filePath = path.join(workspaceRoot, "photo.jpeg");
    await fsp.writeFile(filePath, Buffer.from([0xff, 0xd8, 0xff]));
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("image/jpeg");
  });

  it("returns text/yaml for .yml files", async () => {
    const filePath = path.join(workspaceRoot, "config.yml");
    await fsp.writeFile(filePath, "key: value");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/yaml");
  });

  it("returns text/yaml for .yaml files", async () => {
    const filePath = path.join(workspaceRoot, "config.yaml");
    await fsp.writeFile(filePath, "key: value");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/yaml");
  });

  it("returns image/svg+xml for .svg files", async () => {
    const filePath = path.join(workspaceRoot, "icon.svg");
    await fsp.writeFile(filePath, "<svg></svg>");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("image/svg+xml");
  });

  it("returns text/x-python for .py files", async () => {
    const filePath = path.join(workspaceRoot, "script.py");
    await fsp.writeFile(filePath, "print('hello')");
    const result = await FileService.detectMimeType(filePath, workspaceRoot);
    expect(result).toBe("text/x-python");
  });
});

describe("FileService.getEncoding", () => {
  it("returns utf8 for text/plain", () => {
    expect(FileService.getEncoding("text/plain")).toBe("utf8");
  });

  it("returns utf8 for text/markdown", () => {
    expect(FileService.getEncoding("text/markdown")).toBe("utf8");
  });

  it("returns utf8 for application/json", () => {
    expect(FileService.getEncoding("application/json")).toBe("utf8");
  });

  it("returns utf8 for text/typescript", () => {
    expect(FileService.getEncoding("text/typescript")).toBe("utf8");
  });

  it("returns utf8 for application/xml", () => {
    expect(FileService.getEncoding("application/xml")).toBe("utf8");
  });

  it("returns base64 for image/png", () => {
    expect(FileService.getEncoding("image/png")).toBe("base64");
  });

  it("returns base64 for application/octet-stream", () => {
    expect(FileService.getEncoding("application/octet-stream")).toBe("base64");
  });

  it("returns base64 for application/pdf", () => {
    expect(FileService.getEncoding("application/pdf")).toBe("base64");
  });

  it("returns base64 for image/jpeg", () => {
    expect(FileService.getEncoding("image/jpeg")).toBe("base64");
  });
});

describe("FileService.readWorkspaceFile", () => {
  it("returns full content with no truncation for small files", async () => {
    const filePath = path.join(workspaceRoot, "small.txt");
    const content = "Hello, world!";
    await fsp.writeFile(filePath, content);

    const result = await FileService.readWorkspaceFile(filePath, "text/plain", "utf8");
    expect(result.content).toBe(content);
    expect(result.size).toBe(Buffer.byteLength(content));
    expect(result.truncated).toBeUndefined();
    expect(result.originalSize).toBeUndefined();
  });

  it("returns truncated: true and originalSize for files over 5MB", async () => {
    const filePath = path.join(workspaceRoot, "large.txt");
    const largeContent = Buffer.alloc(6_000_000, "A");
    await fsp.writeFile(filePath, largeContent);

    const result = await FileService.readWorkspaceFile(filePath, "text/plain", "utf8");
    expect(result.truncated).toBe(true);
    expect(result.originalSize).toBe(6_000_000);
    expect(result.size).toBe(51_200); // TRUNCATE_SIZE
    expect(result.content.length).toBe(51_200);
  });

  it("reads binary files as base64", async () => {
    const filePath = path.join(workspaceRoot, "binary.bin");
    const binaryContent = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    await fsp.writeFile(filePath, binaryContent);

    const result = await FileService.readWorkspaceFile(filePath, "image/png", "base64");
    expect(result.content).toBe(binaryContent.toString("base64"));
    expect(result.size).toBe(binaryContent.length);
  });

  it("returns exact 5MB file without truncation (boundary)", async () => {
    const filePath = path.join(workspaceRoot, "exact5mb.txt");
    const content = Buffer.alloc(5_242_880, "B");
    await fsp.writeFile(filePath, content);

    const result = await FileService.readWorkspaceFile(filePath, "text/plain", "utf8");
    expect(result.truncated).toBeUndefined();
    expect(result.originalSize).toBeUndefined();
  });
});

describe("FileService.scanDirectory", () => {
  it("returns recursive FileNode[] tree", async () => {
    // Create directory structure
    await fsp.mkdir(path.join(workspaceRoot, "subdir"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, "readme.md"), "# Hello");
    await fsp.writeFile(path.join(workspaceRoot, "subdir", "code.ts"), "const x = 1;");

    const result = await FileService.scanDirectory(workspaceRoot, workspaceRoot);
    expect(result.length).toBe(2); // subdir + readme.md

    // Directories first
    const dirNode = result[0];
    expect(dirNode.type).toBe("directory");
    expect(dirNode.name).toBe("subdir");
    expect(dirNode.children).toBeDefined();
    expect(dirNode.children!.length).toBe(1);
    expect(dirNode.children![0].name).toBe("code.ts");
    expect(dirNode.children![0].type).toBe("file");

    // Then files
    const fileNode = result[1];
    expect(fileNode.type).toBe("file");
    expect(fileNode.name).toBe("readme.md");
    expect(fileNode.size).toBeGreaterThan(0);
    expect(fileNode.mtime).toBeDefined();
  });

  it("excludes node_modules, .git, __pycache__, .DS_Store", async () => {
    await fsp.mkdir(path.join(workspaceRoot, "node_modules"), { recursive: true });
    await fsp.mkdir(path.join(workspaceRoot, ".git"), { recursive: true });
    await fsp.mkdir(path.join(workspaceRoot, "__pycache__"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, ".DS_Store"), "");
    await fsp.writeFile(path.join(workspaceRoot, "real-file.txt"), "content");
    await fsp.writeFile(path.join(workspaceRoot, "node_modules", "pkg.json"), "{}");
    await fsp.writeFile(path.join(workspaceRoot, ".git", "config"), "data");

    const result = await FileService.scanDirectory(workspaceRoot, workspaceRoot);
    const names = result.map((n) => n.name);
    expect(names).toContain("real-file.txt");
    expect(names).not.toContain("node_modules");
    expect(names).not.toContain(".git");
    expect(names).not.toContain("__pycache__");
    expect(names).not.toContain(".DS_Store");
  });

  it("respects maxDepth of 10", async () => {
    // Create deep nested structure (12 levels)
    let currentPath = workspaceRoot;
    for (let i = 0; i < 12; i++) {
      currentPath = path.join(currentPath, `level${i}`);
      await fsp.mkdir(currentPath, { recursive: true });
    }
    await fsp.writeFile(path.join(currentPath, "deep.txt"), "deep content");

    const result = await FileService.scanDirectory(workspaceRoot, workspaceRoot);

    // Navigate down the tree to verify depth limit
    let node = result[0]; // level0
    let depth = 1;
    while (node && node.children && node.children.length > 0) {
      const childDir = node.children.find((c) => c.type === "directory");
      if (!childDir) break;
      node = childDir;
      depth++;
    }
    // Should stop at depth 10 (maxDepth)
    expect(depth).toBeLessThanOrEqual(10);
  });

  it("sorts directories first, then files, both alphabetically", async () => {
    await fsp.mkdir(path.join(workspaceRoot, "beta-dir"), { recursive: true });
    await fsp.mkdir(path.join(workspaceRoot, "alpha-dir"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, "zebra.txt"), "z");
    await fsp.writeFile(path.join(workspaceRoot, "apple.txt"), "a");

    const result = await FileService.scanDirectory(workspaceRoot, workspaceRoot);
    const names = result.map((n) => n.name);
    expect(names).toEqual(["alpha-dir", "beta-dir", "apple.txt", "zebra.txt"]);
  });

  it("returns empty array for empty directory", async () => {
    const emptyDir = path.join(workspaceRoot, "empty");
    await fsp.mkdir(emptyDir, { recursive: true });

    const result = await FileService.scanDirectory(emptyDir, emptyDir);
    expect(result).toEqual([]);
  });

  it("includes relative path from workspace root", async () => {
    await fsp.mkdir(path.join(workspaceRoot, "sub"), { recursive: true });
    await fsp.writeFile(path.join(workspaceRoot, "sub", "file.txt"), "content");

    const result = await FileService.scanDirectory(workspaceRoot, workspaceRoot);
    const subDir = result.find((n) => n.name === "sub");
    expect(subDir).toBeDefined();
    expect(subDir!.path).toBe("sub");
    expect(subDir!.children![0].path).toBe("sub/file.txt");
  });
});
