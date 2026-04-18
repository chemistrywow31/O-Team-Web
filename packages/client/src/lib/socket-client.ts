import { io } from "socket.io-client";
import { useUIStore } from "../stores/uiStore";

/**
 * Singleton Socket.IO client instance.
 *
 * Uses the same origin (Vite proxy handles /socket.io in dev mode).
 * Created with autoConnect=false so connection is established explicitly
 * when needed (e.g., when a run is started).
 * Reconnection uses Socket.IO defaults: reconnection=true,
 * reconnectionDelay=1000ms, reconnectionDelayMax=5000ms, factor=2.
 */
export const socket = io({ autoConnect: false });

/**
 * Global connection state listeners.
 * Track connection status and reconnect attempts in uiStore.
 */
socket.on("connect", () => {
  useUIStore.getState().setConnected(true);
  useUIStore.getState().setReconnectAttempts(0);
});

socket.on("disconnect", () => {
  useUIStore.getState().setConnected(false);
});

socket.io.on("reconnect_attempt", (attempt: number) => {
  useUIStore.getState().setReconnectAttempts(attempt);
});

/**
 * Connect the socket if not already connected.
 * Safe to call multiple times.
 */
export function connectSocket(): void {
  if (!socket.connected) {
    socket.connect();
  }
}

/**
 * Disconnect the socket. Used for cleanup.
 */
export function disconnectSocket(): void {
  socket.disconnect();
}
