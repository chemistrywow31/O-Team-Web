import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { BinaryRenderer } from "./BinaryRenderer";

// Configure PDF.js worker from CDN
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

/** Props for the PdfRenderer component. */
export interface PdfRendererProps {
  /** Base64-encoded PDF content */
  content: string;
  /** Original file name for download fallback */
  fileName: string;
}

/**
 * Convert a base64 string to a Uint8Array for react-pdf Document data prop.
 *
 * @param base64 - Base64-encoded string
 * @returns Uint8Array of decoded bytes
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * PdfRenderer renders PDF files page-by-page with vertical scroll using react-pdf.
 * Falls back to BinaryRenderer (download button) if the PDF fails to load.
 */
export function PdfRenderer({ content, fileName }: PdfRendererProps): JSX.Element {
  const { t } = useTranslation();
  const [numPages, setNumPages] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);

  const pdfData = base64ToUint8Array(content);

  const handleLoadSuccess = ({ numPages: total }: { numPages: number }): void => {
    setNumPages(total);
  };

  const handleLoadError = (): void => {
    setLoadError(true);
  };

  if (loadError) {
    return (
      <BinaryRenderer
        fileName={fileName}
        size={content.length}
        content={content}
        mimeType="application/pdf"
      />
    );
  }

  return (
    <div className="pdf-renderer">
      <Document
        data={pdfData}
        onLoadSuccess={handleLoadSuccess}
        onLoadError={handleLoadError}
        loading={<div className="pdf-renderer__loading">{t("workspace.loadingPdf")}</div>}
      >
        {numPages !== null &&
          Array.from({ length: numPages }, (_, i) => (
            <Page
              key={`page-${i + 1}`}
              pageNumber={i + 1}
              width={600}
              className="pdf-renderer__page"
            />
          ))}
      </Document>
    </div>
  );
}
