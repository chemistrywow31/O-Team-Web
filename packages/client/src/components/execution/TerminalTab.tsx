import { useEffect, useRef } from "react";
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import "xterm/css/xterm.css";
import { socket } from "../../lib/socket-client";
import type { PtyOutputEvent } from "@o-team/shared";
import "./TerminalTab.css";

/** Props for the TerminalTab component. */
interface TerminalTabProps {
  runId: string;
  nodeId: string | null;
}

/**
 * TerminalTab renders an xterm.js terminal that displays live PTY output
 * streamed via Socket.IO pty:output events.
 *
 * Terminal is read-only (disableStdin: true) with Graffiti theme.
 * When nodeId changes, the terminal is cleared and resubscribed.
 */
export function TerminalTab({ runId, nodeId }: TerminalTabProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  // Initialize terminal on mount
  useEffect(() => {
    if (!containerRef.current) return;

    const terminal = new Terminal({
      theme: {
        background: "#0D0D0D",
        foreground: "#E0E0E0",
        cursor: "#C8FF00",
      },
      fontFamily: "JetBrains Mono, monospace",
      fontSize: 13,
      convertEol: true,
      disableStdin: true,
      scrollback: 10000,
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.open(containerRef.current);

    // Fit after opening (needs to be in next tick for dimensions)
    requestAnimationFrame(() => {
      try {
        fitAddon.fit();
      } catch {
        // Container may not have dimensions yet
      }
    });

    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;

    const handleResize = (): void => {
      try {
        fitAddon.fit();
      } catch {
        // Ignore fit errors during resize
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
    };
  }, []);

  // Subscribe to pty:output events for the selected node
  useEffect(() => {
    if (!nodeId) return;

    const terminal = terminalRef.current;
    if (!terminal) return;

    // Clear terminal when switching nodes
    terminal.clear();

    const handlePtyOutput = (event: PtyOutputEvent): void => {
      if (event.nodeId !== nodeId) return;
      terminal.write(event.data);
    };

    socket.on("pty:output", handlePtyOutput);

    return () => {
      socket.off("pty:output", handlePtyOutput);
    };
  }, [nodeId, runId]);

  return (
    <div
      className="terminal-tab"
      ref={containerRef}
      data-testid="terminal-tab"
    />
  );
}
