import "./i18n-test-helper";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// Mock react-pdf (heavy dependency with native worker)
vi.mock("react-pdf", () => {
  const MockDocument = ({
    data,
    onLoadSuccess,
    children,
  }: {
    data: Uint8Array;
    onLoadSuccess: (args: { numPages: number }) => void;
    onLoadError?: () => void;
    loading?: JSX.Element;
    children: React.ReactNode;
  }) => {
    // Simulate calling onLoadSuccess after render
    setTimeout(() => onLoadSuccess({ numPages: 2 }), 0);
    return (
      <div data-testid="pdf-document" data-size={data.length}>
        {children}
      </div>
    );
  };

  const MockPage = ({
    pageNumber,
    width,
  }: {
    pageNumber: number;
    width: number;
    className?: string;
  }) => (
    <div data-testid={`pdf-page-${pageNumber}`} data-width={width}>
      Page {pageNumber}
    </div>
  );

  return {
    Document: MockDocument,
    Page: MockPage,
    pdfjs: {
      version: "4.0.0",
      GlobalWorkerOptions: { workerSrc: "" },
    },
  };
});

vi.mock("react-pdf/dist/Page/AnnotationLayer.css", () => ({}));
vi.mock("react-pdf/dist/Page/TextLayer.css", () => ({}));

import { PdfRenderer } from "../components/workspace/renderers/PdfRenderer";
import { ImageRenderer } from "../components/workspace/renderers/ImageRenderer";
import { HtmlRenderer } from "../components/workspace/renderers/HtmlRenderer";
import { CsvRenderer } from "../components/workspace/renderers/CsvRenderer";
import { BinaryRenderer } from "../components/workspace/renderers/BinaryRenderer";

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("PdfRenderer", () => {
  it("renders Document component with base64 content converted to Uint8Array", () => {
    // btoa("hello") = "aGVsbG8="
    render(<PdfRenderer content="aGVsbG8=" fileName="test.pdf" />);

    const doc = screen.getByTestId("pdf-document");
    expect(doc).toBeDefined();
    // "hello" = 5 bytes
    expect(doc.getAttribute("data-size")).toBe("5");
  });

  it("renders Page components after Document loads", async () => {
    render(<PdfRenderer content="aGVsbG8=" fileName="test.pdf" />);

    // Wait for the async onLoadSuccess
    await vi.waitFor(() => {
      expect(screen.getByTestId("pdf-page-1")).toBeDefined();
      expect(screen.getByTestId("pdf-page-2")).toBeDefined();
    });
  });
});

describe("ImageRenderer", () => {
  it("renders img tag with correct data URL", () => {
    render(
      <ImageRenderer
        content="iVBORw0KGgo="
        mimeType="image/png"
        fileName="photo.png"
      />
    );

    const img = screen.getByRole("img");
    expect(img).toBeDefined();
    expect(img.getAttribute("src")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(img.getAttribute("alt")).toBe("photo.png");
  });

  it("renders SVG via img tag (not inline SVG)", () => {
    render(
      <ImageRenderer
        content="PHN2Zz48L3N2Zz4="
        mimeType="image/svg+xml"
        fileName="icon.svg"
      />
    );

    const img = screen.getByRole("img");
    expect(img).toBeDefined();
    expect(img.getAttribute("src")).toContain("data:image/svg+xml;base64,");
  });

  it("has responsive class on img element", () => {
    render(
      <ImageRenderer content="AAAA" mimeType="image/jpeg" fileName="photo.jpg" />
    );

    const img = screen.getByRole("img");
    expect(img.className).toBe("image-renderer__img");
  });
});

describe("HtmlRenderer", () => {
  it("renders iframe with sandbox attribute (no allow-scripts)", () => {
    render(<HtmlRenderer content="<h1>Hello</h1>" />);

    const iframe = document.querySelector("iframe");
    expect(iframe).toBeDefined();
    expect(iframe?.getAttribute("sandbox")).toBe("");
  });

  it("sets srcDoc with the HTML content", () => {
    const htmlContent = "<p>Test content</p>";
    render(<HtmlRenderer content={htmlContent} />);

    const iframe = document.querySelector("iframe");
    expect(iframe?.getAttribute("srcdoc")).toBe(htmlContent);
  });

  it("has accessible title attribute", () => {
    render(<HtmlRenderer content="<div>Test</div>" />);

    const iframe = document.querySelector("iframe");
    expect(iframe?.getAttribute("title")).toBe("HTML Preview");
  });
});

describe("CsvRenderer", () => {
  it("renders table with headers and data rows from CSV string", () => {
    const csv = "Name,Age,City\nAlice,30,NYC\nBob,25,LA";
    render(<CsvRenderer content={csv} />);

    const table = document.querySelector(".csv-renderer__table");
    expect(table).toBeDefined();

    const headers = table?.querySelectorAll("th");
    expect(headers?.length).toBe(3);
    expect(headers?.[0].textContent).toBe("Name");
    expect(headers?.[1].textContent).toBe("Age");
    expect(headers?.[2].textContent).toBe("City");

    const rows = table?.querySelectorAll("tbody tr");
    expect(rows?.length).toBe(2);
    expect(rows?.[0].querySelectorAll("td")[0].textContent).toBe("Alice");
    expect(rows?.[1].querySelectorAll("td")[2].textContent).toBe("LA");
  });

  it("truncates at 1000 rows and shows notice", () => {
    // Generate CSV with header + 1500 data rows
    const header = "id,value";
    const dataRows = Array.from({ length: 1500 }, (_, i) => `${i},val${i}`);
    const csv = [header, ...dataRows].join("\n");

    render(<CsvRenderer content={csv} />);

    const rows = document.querySelectorAll("tbody tr");
    expect(rows.length).toBe(1000);

    const truncation = document.querySelector(".csv-renderer__truncation");
    expect(truncation).toBeDefined();
    expect(truncation?.textContent).toContain("1,000");
    expect(truncation?.textContent).toContain("1,500");
  });

  it("handles quoted fields with commas", () => {
    const csv = 'Name,Description\nAlice,"Lives in NYC, works in tech"';
    render(<CsvRenderer content={csv} />);

    const cells = document.querySelectorAll("tbody td");
    expect(cells[1].textContent).toBe("Lives in NYC, works in tech");
  });

  it("shows empty message for empty CSV", () => {
    render(<CsvRenderer content="" />);

    expect(screen.getByText("Empty CSV file")).toBeDefined();
  });
});

describe("BinaryRenderer", () => {
  it("renders download button with correct filename", () => {
    render(
      <BinaryRenderer
        fileName="archive.zip"
        size={2048}
        content="UEsDBBQAAAA="
        mimeType="application/zip"
      />
    );

    const button = screen.getByRole("button", { name: /download/i });
    expect(button).toBeDefined();
    expect(screen.getByText("archive.zip")).toBeDefined();
    expect(screen.getByText("2.0 KB")).toBeDefined();
  });
});
