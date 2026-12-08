import { useEffect, useRef, useState, useCallback } from 'react';

// Endpoints/credentials from env; leave USERNAME/PASSWORD blank for the public ntfy.sh broker.
const NTFY_SERVER_URL = import.meta.env.VITE_NTFY_SERVER_URL || 'ntfy.sh';
const NTFY_DOMAIN = NTFY_SERVER_URL.replace(/^(https?:\/\/|wss?:\/\/)/, '');
const IS_LOCAL_BROKER = NTFY_DOMAIN.startsWith('localhost') || NTFY_DOMAIN.startsWith('127.0.0.1');
const WEBSOCKET_BASE = `${IS_LOCAL_BROKER ? 'ws' : 'wss'}://${NTFY_DOMAIN}`;
const PUBLISH_BASE = `${IS_LOCAL_BROKER ? 'http' : 'https'}://${NTFY_DOMAIN}`;
const NTFY_USERNAME = import.meta.env.VITE_NTFY_ADMIN_USERNAME || '';
const NTFY_PASSWORD = import.meta.env.VITE_NTFY_ADMIN_PASSWORD || '';

// Retry a rejected publish (rate-limited / transient) rather than dropping it.
const PUBLISH_MAX_ATTEMPTS = 4;
const PUBLISH_BASE_DELAY_MS = 300;

/** Build the ntfy ?auth= param (base64url of the full Authorization header value); ?auth= avoids a CORS preflight. */
function buildAuthParam(): string {
  if (!NTFY_USERNAME || !NTFY_PASSWORD) return '';
  const headerValue = `Basic ${btoa(`${NTFY_USERNAME}:${NTFY_PASSWORD}`)}`;
  // base64url-encode the full header value (no padding, url-safe chars)
  const encoded = btoa(headerValue)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `?auth=${encoded}`;
}

export function useGameSocket(gameCode: string, onMessage: (data: unknown) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const onMessageRef = useRef(onMessage);

  // Keep callback ref updated to prevent re-subscribing on every callback change
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!gameCode) return;
    const topic = `botc-companion-${gameCode.toLowerCase()}`;
    let isMounted = true;
    let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;

    function connect() {
      const wsUrl = `${WEBSOCKET_BASE}/${topic}/ws${buildAuthParam()}`;
      console.log(`[ntfy] Connecting to: ${WEBSOCKET_BASE}/${topic}/ws`);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isMounted) {
          console.log(`[ntfy] Connection opened successfully for topic: ${topic}`);
          setIsConnected(true);
        }
      };

      ws.onmessage = (event) => {
        try {
          const eventData = JSON.parse(event.data);
          if (eventData.message) {
            const payload = JSON.parse(eventData.message) as unknown;
            console.log(`[ntfy] Message received on topic ${topic}:`, payload);
            onMessageRef.current(payload);
          }
        } catch (e) {
          console.warn(`[ntfy] Non-JSON or unparseable event on topic ${topic}:`, event.data, e);
        }
      };

      ws.onclose = () => {
        if (isMounted) {
          console.warn(`[ntfy] Connection closed for topic ${topic}. Attempting reconnection in 3s...`);
          setIsConnected(false);
          reconnectTimeout = setTimeout(connect, 3000);
        }
      };

      ws.onerror = (error) => {
        console.error(`[ntfy] Error on topic ${topic}:`, error);
        ws.close();
      };
    }

    connect();

    return () => {
      isMounted = false;
      clearTimeout(reconnectTimeout);
      if (wsRef.current) {
        console.log(`[ntfy] Cleaning up connection for topic: ${topic}`);
        wsRef.current.close();
      }
    };
  }, [gameCode]);

  const sendMessage = useCallback(async (payload: unknown): Promise<boolean> => {
    if (!gameCode) return false;
    const topic = `botc-companion-${gameCode.toLowerCase()}`;
    const publishUrl = `${PUBLISH_BASE}/${topic}${buildAuthParam()}`;
    console.log(`[ntfy] Publishing message to: ${PUBLISH_BASE}/${topic}`, payload);

    // POST to the ntfy broker with backoff+jitter retries (honoring 429 Retry-After); returns whether it truly delivered — false is NOT "delivered".
    for (let attempt = 1; attempt <= PUBLISH_MAX_ATTEMPTS; attempt++) {
      let retryAfterMs: number | null = null;
      try {
        const response = await fetch(publishUrl, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (response.ok) return true;
        const retryAfter = Number(response.headers.get('Retry-After'));
        if (Number.isFinite(retryAfter) && retryAfter > 0) retryAfterMs = retryAfter * 1000;
        console.warn(`[ntfy] publish attempt ${attempt}/${PUBLISH_MAX_ATTEMPTS} failed: ${response.status} ${response.statusText}`);
      } catch (e) {
        console.warn(`[ntfy] publish attempt ${attempt}/${PUBLISH_MAX_ATTEMPTS} errored:`, e);
      }
      if (attempt < PUBLISH_MAX_ATTEMPTS) {
        const backoff = retryAfterMs ?? PUBLISH_BASE_DELAY_MS * 2 ** (attempt - 1);
        const jitter = Math.random() * PUBLISH_BASE_DELAY_MS;
        await new Promise(resolve => setTimeout(resolve, backoff + jitter));
      }
    }
    console.error(`[ntfy] HTTP POST publish permanently failed after ${PUBLISH_MAX_ATTEMPTS} attempts.`);
    return false;
  }, [gameCode]);

  return { isConnected, sendMessage };
}
