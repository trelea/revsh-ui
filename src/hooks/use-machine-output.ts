import { useEffect, useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import { SOCKET_URL } from "@/lib/api";
import { queryClient } from "@/lib/query-client";
import { MACHINES_QUERY_KEY } from "@/hooks/use-machines";

export interface MachineOutputEvent {
  machine_id: string;
  output: string;
}

type OutputListener = (event: MachineOutputEvent) => void;

const outputListeners = new Set<OutputListener>();

let refCount = 0;

// ── Connection state as an external store ────────────────────────────────────
export type ConnectionState = "connecting" | "connected" | "disconnected";

let connectionState: ConnectionState = "connecting";
const connectionListeners = new Set<() => void>();

function setConnectionState(state: ConnectionState) {
  connectionState = state;
  for (const listener of connectionListeners) listener();
}

function subscribeConnection(listener: () => void): () => void {
  connectionListeners.add(listener);
  return () => connectionListeners.delete(listener);
}

function getConnectionSnapshot(): ConnectionState {
  return connectionState;
}

// ── PTY resize (debounced per machine) ───────────────────────────────────────
const RESIZE_DEBOUNCE_MS = 100;

const resizeTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingResizes = new Map<string, { rows: number; cols: number }>();

function flushResize(machineId: string) {
  const pending = pendingResizes.get(machineId);
  resizeTimers.delete(machineId);
  if (!pending || !socket?.connected) return;
  pendingResizes.delete(machineId);
  socket.emit("SH_RESIZE", {
    machine_id: machineId,
    rows: pending.rows,
    cols: pending.cols,
  });
}

export function sendInput(machineId: string, data: string): boolean {
  if (!socket?.connected) return false;
  socket.emit("SH_INPUT", { machine_id: machineId, data });
  return true;
}

export function sendResize(
  machineId: string,
  rows: number,
  cols: number,
): void {
  pendingResizes.set(machineId, { rows, cols });
  const existing = resizeTimers.get(machineId);
  if (existing) clearTimeout(existing);
  resizeTimers.set(
    machineId,
    setTimeout(() => flushResize(machineId), RESIZE_DEBOUNCE_MS),
  );
}

// ── Singleton Socket.IO client (UI client — no machine_id query param) ───────
let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ["websocket"],
      reconnectionDelay: 500,
      reconnectionDelayMax: 2000,
    });

    socket.on("output", (event: MachineOutputEvent) => {
      for (const listener of outputListeners) listener(event);
    });

    // Agent connected/disconnected → refresh the machines list immediately.
    socket.on("machine_state", () => {
      queryClient.invalidateQueries({ queryKey: MACHINES_QUERY_KEY });
    });

    socket.on("connect", () => {
      if (import.meta.env.DEV) {
        console.debug("[socket] connected", new Date().toISOString());
      }
      queryClient.invalidateQueries({ queryKey: MACHINES_QUERY_KEY });
      setConnectionState("connected");
    });
    socket.on("disconnect", (reason) => {
      if (import.meta.env.DEV) {
        console.debug("[socket] disconnected:", reason, new Date().toISOString());
      }
      setConnectionState("disconnected");
    });
    socket.io.on("reconnect_attempt", (attempt) => {
      if (import.meta.env.DEV) {
        console.debug("[socket] reconnect attempt", attempt);
      }
      setConnectionState("connecting");
    });
    socket.io.on("error", (err) => {
      if (import.meta.env.DEV) {
        console.debug("[socket] engine error:", err.message);
      }
    });
  }
  return socket;
}

export function useMachineOutput(
  onOutput: (event: MachineOutputEvent) => void,
): ConnectionState {
  useEffect(() => {
    const socketInstance = getSocket();
    outputListeners.add(onOutput);
    refCount++;
    socketInstance.connect();

    return () => {
      refCount--;
      outputListeners.delete(onOutput);
      if (refCount === 0 && socket) {
        socket.disconnect();
        socket = null;
        setConnectionState("connecting");
      }
    };
  }, [onOutput]);

  return useSyncExternalStore(subscribeConnection, getConnectionSnapshot);
}
