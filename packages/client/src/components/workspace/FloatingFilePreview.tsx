import { useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useUIStore } from "../../stores/uiStore";
import { FilePreview } from "./FilePreview";
import "./FloatingFilePreview.css";

const MIN_WIDTH = 320;
const MIN_HEIGHT = 240;

type ResizeDir = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/**
 * FloatingFilePreview renders a draggable, resizable floating window
 * that displays file content using the FilePreview component.
 * Reads state from uiStore.floatingPreview.
 */
export function FloatingFilePreview(): JSX.Element | null {
  const { t } = useTranslation();
  const preview = useUIStore((s) => s.floatingPreview);
  const closeFloatingPreview = useUIStore((s) => s.closeFloatingPreview);
  const setFloatingPreviewRect = useUIStore((s) => s.setFloatingPreviewRect);

  // Refs for drag/resize tracking without re-renders during movement
  const dragRef = useRef<{
    type: "move" | "resize";
    startX: number;
    startY: number;
    startRect: { x: number; y: number; width: number; height: number };
    resizeDir?: ResizeDir;
  } | null>(null);

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;

      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const { x, y, width, height } = d.startRect;
      const maxW = window.innerWidth * 0.85;
      const maxH = window.innerHeight * 0.85;

      if (d.type === "move") {
        setFloatingPreviewRect({
          x: Math.max(0, Math.min(x + dx, window.innerWidth - 100)),
          y: Math.max(0, Math.min(y + dy, window.innerHeight - 40)),
        });
        return;
      }

      // Resize
      const dir = d.resizeDir!;
      let newX = x;
      let newY = y;
      let newW = width;
      let newH = height;

      if (dir.includes("e")) newW = Math.min(Math.max(width + dx, MIN_WIDTH), maxW);
      if (dir.includes("w")) {
        newW = Math.min(Math.max(width - dx, MIN_WIDTH), maxW);
        newX = x + (width - newW);
      }
      if (dir.includes("s")) newH = Math.min(Math.max(height + dy, MIN_HEIGHT), maxH);
      if (dir.includes("n")) {
        newH = Math.min(Math.max(height - dy, MIN_HEIGHT), maxH);
        newY = y + (height - newH);
      }

      setFloatingPreviewRect({ x: newX, y: newY, width: newW, height: newH });
    },
    [setFloatingPreviewRect],
  );

  const handlePointerUp = useCallback(() => {
    dragRef.current = null;
    document.removeEventListener("pointermove", handlePointerMove);
    document.removeEventListener("pointerup", handlePointerUp);
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  }, [handlePointerMove]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };
  }, [handlePointerMove, handlePointerUp]);

  const startDrag = useCallback(
    (type: "move" | "resize", e: React.PointerEvent, resizeDir?: ResizeDir) => {
      if (!preview) return;
      e.preventDefault();
      e.stopPropagation();
      dragRef.current = {
        type,
        startX: e.clientX,
        startY: e.clientY,
        startRect: { x: preview.x, y: preview.y, width: preview.width, height: preview.height },
        resizeDir,
      };
      document.body.style.userSelect = "none";
      document.addEventListener("pointermove", handlePointerMove);
      document.addEventListener("pointerup", handlePointerUp);
    },
    [preview, handlePointerMove, handlePointerUp],
  );

  if (!preview) return null;

  const resizeDirs: ResizeDir[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

  const el = (
    <div
      className="floating-preview"
      style={{
        left: preview.x,
        top: preview.y,
        width: preview.width,
        height: preview.height,
      }}
      data-testid="floating-file-preview"
    >
      {/* Resize handles */}
      {resizeDirs.map((dir) => (
        <div
          key={dir}
          className={`floating-preview__handle floating-preview__handle--${dir}`}
          onPointerDown={(e) => startDrag("resize", e, dir)}
        />
      ))}

      {/* Title bar */}
      <div
        className="floating-preview__titlebar"
        onPointerDown={(e) => startDrag("move", e)}
      >
        <span className="floating-preview__filename" title={preview.fileName}>
          {preview.fileName}
        </span>
        <button
          className="floating-preview__close"
          onClick={closeFloatingPreview}
          aria-label={t("common.close")}
          type="button"
        >
          &times;
        </button>
      </div>

      {/* Content */}
      <div className="floating-preview__content">
        <FilePreview
          key={preview.absolutePath ?? `${preview.runId}/${preview.filePath}`}
          absolutePath={preview.absolutePath}
          runId={preview.runId}
          filePath={preview.filePath}
          fileName={preview.fileName}
        />
      </div>
    </div>
  );

  return createPortal(el, document.body);
}
