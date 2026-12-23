import type { ServerResponse } from 'node:http';

export type StudioEventKind = 'queued' | 'started' | 'stdout' | 'stderr' | 'progress' | 'result' | 'error' | 'done';

export interface StudioEvent {
  seq: number;
  ts: string;
  runId: string | null;
  kind: StudioEventKind | 'resync';
  payload?: unknown;
}

const RING = 500;
const CLIENT_CAP = 32;
const KEEPALIVE_MS = 15_000;

export class EventHub {
  #seq = 0;
  #events: StudioEvent[] = [];
  #clients = new Set<ServerResponse>();
  #keepAlive: ReturnType<typeof setInterval>;

  constructor() {
    this.#keepAlive = setInterval(() => {
      for (const client of this.#clients) client.write(': keepalive\n\n');
    }, KEEPALIVE_MS);
    this.#keepAlive.unref?.();
  }

  emit(kind: StudioEvent['kind'], runId: string | null, payload?: unknown): StudioEvent {
    const event: StudioEvent = { seq: ++this.#seq, ts: new Date().toISOString(), runId, kind, payload };
    this.#events.push(event);
    if (this.#events.length > RING) this.#events.shift();
    const frame = formatEvent(event);
    for (const client of this.#clients) client.write(frame);
    return event;
  }

  snapshot(): StudioEvent[] {
    return [...this.#events];
  }

  attach(res: ServerResponse, lastEventId: string | undefined): void {
    if (this.#clients.size >= CLIENT_CAP) {
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'Too many event stream clients.' }));
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      Connection: 'keep-alive',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    });
    res.write(': connected\n\n');
    const requested = lastEventId ? Number(lastEventId) : 0;
    const oldest = this.#events[0]?.seq ?? this.#seq + 1;
    if (requested && requested < oldest - 1) {
      const marker: StudioEvent = { seq: this.#seq, ts: new Date().toISOString(), runId: null, kind: 'resync', payload: { reason: 'evicted', from: requested } };
      res.write(formatEvent(marker));
      for (const event of this.#events) res.write(formatEvent(event));
    } else {
      for (const event of this.#events) {
        if (!requested || event.seq > requested) res.write(formatEvent(event));
      }
    }
    this.#clients.add(res);
    res.on('close', () => this.#clients.delete(res));
  }

  close(): void {
    clearInterval(this.#keepAlive);
    for (const client of this.#clients) client.end();
    this.#clients.clear();
  }
}

export function formatEvent(event: StudioEvent): string {
  return `id: ${event.seq}\nevent: studio\ndata: ${JSON.stringify(event)}\n\n`;
}
