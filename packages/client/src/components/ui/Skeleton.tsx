import "./Skeleton.css";

export interface SkeletonProps {
  variant?: "text" | "rect" | "card";
  width?: string | number;
  height?: string | number;
  /** For text variant: number of lines to render with varying widths */
  count?: number;
}

const LINE_WIDTHS = ["100%", "80%", "60%"];

/** Shimmer skeleton placeholder for loading states. */
export function Skeleton({
  variant = "text",
  width,
  height,
  count = 1,
}: SkeletonProps): JSX.Element {
  const style: React.CSSProperties = {};
  if (width !== undefined) style.width = typeof width === "number" ? `${width}px` : width;
  if (height !== undefined) style.height = typeof height === "number" ? `${height}px` : height;

  if (variant === "text" && count > 1) {
    return (
      <div className="skeleton-lines">
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className="skeleton skeleton--text"
            style={{ width: LINE_WIDTHS[i % LINE_WIDTHS.length] }}
          />
        ))}
      </div>
    );
  }

  return (
    <span
      className={`skeleton skeleton--${variant}`}
      style={style}
    />
  );
}
