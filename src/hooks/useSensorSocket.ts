import { useCallback, useEffect, useRef, useState } from 'react';

export type WsConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export interface SensorStateMessage {
  type: 'state';
  pixels: number[]; // length 64, normalized 0..1023
  active_regions: number[]; // 8x4 region indices 0..31
  fps?: number;
  latency_ms?: number;
}

export interface RegionCallbacks {
  onRegionDown?: (region: number) => void;
  onRegionUp?: (region: number, allReleased: boolean) => void;
}

const DEFAULT_WS_URL = 'ws://localhost:8765';
const STORAGE_KEY = 'sensor_ws_url';
const RECONNECT_DELAY_MS = 3000;

function readInitialUrl(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && (saved.startsWith('ws://') || saved.startsWith('wss://'))) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_WS_URL;
}

export function useSensorSocket(callbacks: RegionCallbacks) {
  const [url, setUrlState] = useState<string>(readInitialUrl);
  const [status, setStatus] = useState<WsConnectionStatus>('disconnected');
  const [pixels, setPixels] = useState<number[] | null>(null);
  const [activeRegions, setActiveRegions] = useState<number[]>([]);
  const [fps, setFps] = useState<number | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [connectNonce, setConnectNonce] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeSetRef = useRef<Set<number>>(new Set());
  const callbacksRef = useRef<RegionCallbacks>(callbacks);
  callbacksRef.current = callbacks;

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const releaseAllRegions = useCallback(() => {
    if (activeSetRef.current.size === 0) return;
    const prev = Array.from(activeSetRef.current);
    activeSetRef.current.clear();
    prev.forEach((r, i) => {
      callbacksRef.current.onRegionUp?.(r, i === prev.length - 1);
    });
    setActiveRegions([]);
  }, []);

  const setUrl = useCallback((nextUrl: string) => {
    const trimmed = nextUrl.trim();
    if (!trimmed) return;
    setUrlState(trimmed);
    try {
      window.localStorage.setItem(STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage access errors
    }
    setConnectNonce((n) => n + 1);
  }, []);

  const reconnect = useCallback(() => {
    clearReconnectTimer();
    setConnectNonce((n) => n + 1);
  }, [clearReconnectTimer]);

  useEffect(() => {
    let disposed = false;

    const cleanupSocket = () => {
      clearReconnectTimer();
      const ws = socketRef.current;
      socketRef.current = null;
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          // Ignore close errors
        }
      }
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      clearReconnectTimer();
      reconnectTimerRef.current = window.setTimeout(() => {
        if (!disposed) {
          connect();
        }
      }, RECONNECT_DELAY_MS);
    };

    const connect = () => {
      if (disposed) return;
      cleanupSocket();

      if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
        setStatus('disconnected');
        setLastError('地址需以 ws:// 或 wss:// 开头');
        return;
      }

      setStatus('connecting');
      setLastError(null);

      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setStatus('disconnected');
        setLastError('无法创建 WebSocket 连接，将在 3 秒后重试');
        scheduleReconnect();
        return;
      }

      socketRef.current = ws;

      ws.onopen = () => {
        if (disposed || socketRef.current !== ws) return;
        setStatus('connected');
        setLastError(null);
      };

      ws.onmessage = (event) => {
        if (disposed || socketRef.current !== ws) return;
        let parsed: unknown;
        try {
          parsed = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (!parsed || typeof parsed !== 'object') return;
        const msg = parsed as Partial<SensorStateMessage>;
        if (msg.type !== 'state') return;

        // Parse 64-pixel array (0..1023)
        if (Array.isArray(msg.pixels) && msg.pixels.length === 64) {
          const sanitizedPixels = msg.pixels.map((v) => {
            const n = Number(v);
            if (!Number.isFinite(n)) return 0;
            return Math.max(0, Math.min(1023, Math.round(n)));
          });
          setPixels(sanitizedPixels);
        }

        // Parse metrics
        if (typeof msg.fps === 'number' && Number.isFinite(msg.fps)) {
          setFps(Math.max(0, Math.round(msg.fps)));
        }
        if (typeof msg.latency_ms === 'number' && Number.isFinite(msg.latency_ms)) {
          setLatencyMs(Math.max(0, Math.round(msg.latency_ms)));
        }

        // Diff active_regions (0..31) to trigger down/up cleanly with zero sticky keys
        if (Array.isArray(msg.active_regions)) {
          const nextSet = new Set<number>();
          for (const raw of msg.active_regions) {
            const idx = Number(raw);
            if (Number.isInteger(idx) && idx >= 0 && idx < 32) {
              nextSet.add(idx);
            }
          }

          const prevSet = activeSetRef.current;
          const added: number[] = [];
          const removed: number[] = [];

          nextSet.forEach((r) => {
            if (!prevSet.has(r)) added.push(r);
          });
          prevSet.forEach((r) => {
            if (!nextSet.has(r)) removed.push(r);
          });

          activeSetRef.current = nextSet;

          if (added.length > 0 || removed.length > 0) {
            const nextArr = Array.from(nextSet).sort((a, b) => a - b);
            setActiveRegions(nextArr);

            removed.forEach((r, i) => {
              const allReleased = nextSet.size === 0 && i === removed.length - 1;
              callbacksRef.current.onRegionUp?.(r, allReleased);
            });
            added.forEach((r) => {
              callbacksRef.current.onRegionDown?.(r);
            });
          }
        }
      };

      ws.onerror = () => {
        if (disposed || socketRef.current !== ws) return;
        setLastError('连接失败，已保持本地模拟模式，3 秒后自动重试');
      };

      ws.onclose = () => {
        if (disposed || socketRef.current !== ws) return;
        socketRef.current = null;
        setStatus('disconnected');
        releaseAllRegions();
        scheduleReconnect();
      };
    };

    connect();

    return () => {
      disposed = true;
      cleanupSocket();
      releaseAllRegions();
    };
  }, [url, connectNonce, clearReconnectTimer, releaseAllRegions]);

  return {
    url,
    setUrl,
    status,
    reconnect,
    pixels,
    activeRegions,
    fps,
    latencyMs,
    lastError,
  };
}
