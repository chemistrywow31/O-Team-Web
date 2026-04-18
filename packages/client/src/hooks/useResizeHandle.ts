import { useRef, useState, useCallback, useEffect } from "react";

interface UseResizeHandleOptions {
  direction: "horizontal" | "vertical";
  /** Invert drag direction (for right-side panels: drag left = wider) */
  reverse?: boolean;
  min: number;
  max: number;
  initial: number;
  onResize: (size: number) => void;
}

interface UseResizeHandleReturn {
  handleRef: React.RefCallback<HTMLElement>;
  size: number;
  isResizing: boolean;
}

/**
 * Clamp a value between min and max.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Reusable hook for resizable panels via pointer drag and keyboard arrows.
 *
 * Supports both horizontal (left-right) and vertical (bottom panel top-edge)
 * resize directions. Pointer events are captured to prevent Canvas interference.
 * Keyboard arrow keys adjust size by 10px increments.
 *
 * @param options - Configuration for direction, min/max bounds, initial size, and callback
 * @returns handleRef to attach to the drag handle, current size, and isResizing flag
 */
export function useResizeHandle(options: UseResizeHandleOptions): UseResizeHandleReturn {
  const { direction, reverse = false, min, max, initial, onResize } = options;

  const [size, setSize] = useState(initial);
  const [isResizing, setIsResizing] = useState(false);

  // Refs to track drag state without causing re-renders
  const startPosRef = useRef(0);
  const startSizeRef = useRef(0);
  const handleElRef = useRef<HTMLElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Sync initial value when it changes externally
  useEffect(() => {
    setSize(initial);
  }, [initial]);

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      let newSize: number;
      if (direction === "vertical") {
        // Default: dragging UP increases height. reverse=true: dragging DOWN increases height.
        const delta = startPosRef.current - e.clientY;
        newSize = startSizeRef.current + (reverse ? -delta : delta);
      } else {
        // Dragging RIGHT increases width (or LEFT if reverse=true for right-side panels)
        const delta = e.clientX - startPosRef.current;
        newSize = startSizeRef.current + (reverse ? -delta : delta);
      }
      const clamped = clamp(newSize, min, max);
      setSize(clamped);
      onResize(clamped);
    },
    [direction, min, max, onResize],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent) => {
      setIsResizing(false);
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      if (handleElRef.current) {
        try {
          handleElRef.current.releasePointerCapture(e.pointerId);
        } catch {
          // Pointer capture may already be released
        }
      }
      cleanupRef.current = null;
    },
    [handlePointerMove],
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();

      setIsResizing(true);
      startPosRef.current = direction === "vertical" ? e.clientY : e.clientX;
      startSizeRef.current = size;

      if (handleElRef.current) {
        try {
          handleElRef.current.setPointerCapture(e.pointerId);
        } catch {
          // Pointer capture may not be available in test environments
        }
      }

      document.addEventListener("pointermove", handlePointerMove);
      document.addEventListener("pointerup", handlePointerUp);

      cleanupRef.current = () => {
        document.removeEventListener("pointermove", handlePointerMove);
        document.removeEventListener("pointerup", handlePointerUp);
      };
    },
    [direction, size, handlePointerMove, handlePointerUp],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const STEP = 10;
      let delta = 0;

      if (direction === "vertical") {
        if (e.key === "ArrowUp") delta = STEP;
        else if (e.key === "ArrowDown") delta = -STEP;
      } else {
        if (e.key === "ArrowRight") delta = STEP;
        else if (e.key === "ArrowLeft") delta = -STEP;
      }

      if (delta !== 0) {
        e.preventDefault();
        e.stopPropagation();
        const newSize = clamp(size + delta, min, max);
        setSize(newSize);
        onResize(newSize);
      }
    },
    [direction, size, min, max, onResize],
  );

  // Ref callback to attach/detach event listeners to the handle element
  const handleRef = useCallback(
    (el: HTMLElement | null) => {
      // Detach from previous element
      if (handleElRef.current) {
        handleElRef.current.removeEventListener("pointerdown", handlePointerDown);
        handleElRef.current.removeEventListener("keydown", handleKeyDown);
      }

      handleElRef.current = el;

      // Attach to new element
      if (el) {
        el.addEventListener("pointerdown", handlePointerDown);
        el.addEventListener("keydown", handleKeyDown);
      }
    },
    [handlePointerDown, handleKeyDown],
  );

  // Cleanup document listeners on unmount (in case unmount happens during drag)
  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  return { handleRef, size, isResizing };
}
