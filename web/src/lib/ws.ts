import { useEffect, useState } from "react";

export type ProgressEventType =
  | "work_progress"
  | "file_progress"
  | "file_completed"
  | "job_log"
  | "job_started"
  | "job_completed"
  | "job_failed"
  | "queue_empty"
  | "tool_progress"
  | "tool_completed"
  | "transcode_progress"
  | "transcode_completed"
  | "queue_updated"
  | "settings_updated"
  | "server_shutting_down"
  | "server_restarting";

export interface ProgressEvent {
  type: ProgressEventType;
  rj_id?: string;
  file_id?: string;
  file?: string;
  tool?: string;
  job_name?: string;
  bytes?: number;
  current?: number;
  total?: number;
  message?: string;
  error?: string;
  level?: string;
  mirror?: string;
  result?: unknown;
}

function getWebSocketUrl(): string {
  if (typeof window === "undefined") {
    return "ws://127.0.0.1:8000/ws/progress";
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws/progress`;
}

class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners: ((event: ProgressEvent) => void)[] = [];
  private connectionListeners: ((isConnected: boolean) => void)[] = [];
  private shutdownListeners: ((isStopped: boolean) => void)[] = [];
  private restartListeners: ((isRestarting: boolean) => void)[] = [];
  private transferListeners: ((transfers: ProgressEvent[]) => void)[] = [];
  private transferMap = new Map<string, ProgressEvent>();
  private intentionallyStopped = false;
  private restarting = false;
  private reconnectDelay = 1000;
  private maxReconnectDelay = 30000;

  constructor() {
    if (typeof window !== "undefined") {
      this.connect();
    }
  }

  private connect() {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)
    ) {
      return;
    }

    this.ws = new WebSocket(getWebSocketUrl());

    this.ws.onopen = () => {
      this.reconnectDelay = 1000;
      const wasRestarting = this.restarting;
      if (this.intentionallyStopped) {
        this.intentionallyStopped = false;
        this.notifyShutdownState(false);
      }
      if (this.restarting) {
        this.restarting = false;
        this.notifyRestartState(false);
      }
      this.notifyConnectionState(true);
      if (wasRestarting && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("asmr:server-restarted"));
      }
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as ProgressEvent;
        if (data.type === "server_shutting_down") {
          this.markShuttingDown();
        } else if (data.type === "server_restarting") {
          this.markRestarting();
        }
        this.notifyListeners(data);
      } catch {
        // Ignore malformed WebSocket payloads
      }
    };

    this.ws.onclose = () => {
      this.notifyConnectionState(false);
      this.ws = null;
      if (!this.intentionallyStopped) {
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    const waitMs = this.restarting ? Math.min(this.reconnectDelay, 900) : this.reconnectDelay;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = this.restarting
        ? 800
        : Math.min(this.reconnectDelay * 1.5, this.maxReconnectDelay);
      this.connect();
    }, waitMs);
  }

  public subscribe(callback: (event: ProgressEvent) => void) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  public markShuttingDown() {
    this.intentionallyStopped = true;
    this.restarting = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.notifyRestartState(false);
    this.notifyShutdownState(true);
  }

  public markRestarting() {
    this.restarting = true;
    this.intentionallyStopped = false;
    this.reconnectDelay = 700;
    this.notifyShutdownState(false);
    this.notifyRestartState(true);
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.scheduleReconnect();
  }

  public reconnectNow() {
    this.intentionallyStopped = false;
    this.restarting = false;
    this.reconnectDelay = 1000;
    this.notifyRestartState(false);
    this.notifyShutdownState(false);
    this.connect();
  }

  public subscribeConnection(callback: (isConnected: boolean) => void) {
    this.connectionListeners.push(callback);
    callback(this.ws?.readyState === WebSocket.OPEN);
    return () => {
      this.connectionListeners = this.connectionListeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeShutdown(callback: (isStopped: boolean) => void) {
    this.shutdownListeners.push(callback);
    callback(this.intentionallyStopped);
    return () => {
      this.shutdownListeners = this.shutdownListeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeRestart(callback: (isRestarting: boolean) => void) {
    this.restartListeners.push(callback);
    callback(this.restarting);
    return () => {
      this.restartListeners = this.restartListeners.filter((cb) => cb !== callback);
    };
  }

  public getSortedActiveTransfers(): ProgressEvent[] {
    return sortActiveTransfers(Array.from(this.transferMap.values()));
  }

  public subscribeTransfers(callback: (transfers: ProgressEvent[]) => void) {
    this.transferListeners.push(callback);
    callback(this.getSortedActiveTransfers());
    return () => {
      this.transferListeners = this.transferListeners.filter((cb) => cb !== callback);
    };
  }

  private applyTransferEvent(event: ProgressEvent): boolean {
    if ((event.type === "file_progress" || event.type === "work_progress") && event.file_id) {
      const key = `${event.type}::${event.rj_id ?? ""}::${event.file_id}`;
      this.transferMap.set(key, event);
      return true;
    }
    if (event.type === "file_completed" && event.file_id) {
      return this.transferMap.delete(`file_progress::${event.rj_id ?? ""}::${event.file_id}`);
    }
    if (event.type === "job_completed" || event.type === "job_failed") {
      if (!event.rj_id) return false;
      let removed = false;
      for (const [key, val] of this.transferMap.entries()) {
        if (val.rj_id === event.rj_id) {
          this.transferMap.delete(key);
          removed = true;
        }
      }
      return removed;
    }
    if (event.type === "queue_empty") {
      if (this.transferMap.size === 0) return false;
      this.transferMap.clear();
      return true;
    }
    return false;
  }

  private notifyListeners(event: ProgressEvent) {
    if (this.applyTransferEvent(event)) {
      const snapshot = this.getSortedActiveTransfers();
      this.transferListeners.forEach((cb) => cb(snapshot));
    }
    this.listeners.forEach((cb) => cb(event));
  }

  private notifyConnectionState(isConnected: boolean) {
    this.connectionListeners.forEach((cb) => cb(isConnected));
  }

  private notifyShutdownState(isStopped: boolean) {
    this.shutdownListeners.forEach((cb) => cb(isStopped));
  }

  private notifyRestartState(isRestarting: boolean) {
    this.restartListeners.forEach((cb) => cb(isRestarting));
  }
}

export function sortActiveTransfers(items: ReadonlyArray<ProgressEvent>): ProgressEvent[] {
  return items
    .filter((p) => p.bytes !== undefined && p.total !== undefined && p.bytes < p.total)
    .slice()
    .sort((a, b) => {
      const rankA = a.type === "work_progress" ? 0 : 1;
      const rankB = b.type === "work_progress" ? 0 : 1;
      if (rankA !== rankB) return rankA - rankB;
      const rjDiff = (a.rj_id ?? "").localeCompare(b.rj_id ?? "");
      if (rjDiff !== 0) return rjDiff;
      return (a.file_id ?? "").localeCompare(b.file_id ?? "");
    });
}

export const wsClient = new WebSocketClient();

export function useActiveTransfers() {
  const [transfers, setTransfers] = useState<ProgressEvent[]>(() =>
    wsClient.getSortedActiveTransfers(),
  );

  useEffect(() => {
    return wsClient.subscribeTransfers(setTransfers);
  }, []);

  return transfers;
}

export function useProgressEvents() {
  const [events, setEvents] = useState<ProgressEvent[]>([]);

  useEffect(() => {
    const unsubscribe = wsClient.subscribe((event) => {
      setEvents((prev) => {
        const next = [...prev, event];
        return next.length > 500 ? next.slice(next.length - 500) : next;
      });
    });
    return unsubscribe;
  }, []);

  return events;
}

export function useWsConnection() {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    return wsClient.subscribeConnection(setIsConnected);
  }, []);

  return isConnected;
}

export function useServerStopped() {
  const [isStopped, setIsStopped] = useState(false);

  useEffect(() => {
    return wsClient.subscribeShutdown(setIsStopped);
  }, []);

  return isStopped;
}

export function useServerRestarting() {
  const [isRestarting, setIsRestarting] = useState(false);

  useEffect(() => {
    return wsClient.subscribeRestart(setIsRestarting);
  }, []);

  return isRestarting;
}
