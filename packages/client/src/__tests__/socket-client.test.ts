import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("socket.io-client", () => {
  const mockSocket = {
    connect: vi.fn(),
    disconnect: vi.fn(),
    connected: false,
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    io: {
      on: vi.fn(),
    },
  };
  return {
    io: vi.fn(() => mockSocket),
  };
});

import { socket, connectSocket, disconnectSocket } from "../lib/socket-client";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("socket-client", () => {
  it("exports a Socket.IO client instance", () => {
    expect(socket).toBeDefined();
    expect(socket.on).toBeDefined();
    expect(socket.emit).toBeDefined();
  });

  it("connectSocket calls socket.connect() when not connected", () => {
    Object.defineProperty(socket, "connected", { value: false, writable: true });
    connectSocket();
    expect(socket.connect).toHaveBeenCalled();
  });

  it("connectSocket does not call connect() when already connected", () => {
    Object.defineProperty(socket, "connected", { value: true, writable: true });
    connectSocket();
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it("disconnectSocket calls socket.disconnect()", () => {
    disconnectSocket();
    expect(socket.disconnect).toHaveBeenCalled();
  });
});
