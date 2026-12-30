import { EventEmitter } from "node:events";
import { connection } from "@/db/client";

const CHANNEL = "after9_events";
const store = globalThis as typeof globalThis & { __after9Bus?: EventEmitter; __after9Listen?: Promise<unknown> };
const bus = (store.__after9Bus ??= new EventEmitter().setMaxListeners(0));

/** Topics carry no data; listeners re-read what they are allowed to see. */
export async function publish(topic: string): Promise<void> {
  if (process.env.NODE_ENV === "test") return;
  try {
    const c = await connection();
    // The control room listens to every order at once.
    for (const t of topic.startsWith("order:") ? [topic, "pulse"] : [topic]) if (c.notify) await c.notify(CHANNEL, t); else bus.emit(t);
  } catch (e) {
    console.error("[events] publish failed; clients fall back to polling", e);
  }
}

/** Server-sent events. `read` runs now and after each change; a heartbeat keeps proxies from closing the stream. */
export async function stream(request: Request, topics: readonly string[], read: () => Promise<unknown>): Promise<Response> {
  const c = await connection();
  if (c.listen) await (store.__after9Listen ??= c.listen(CHANNEL, (topic) => bus.emit(topic)).catch((e: unknown) => { store.__after9Listen = undefined; throw e; }));
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const write = (text: string) => { if (open) try { controller.enqueue(encoder.encode(text)); } catch { stop(); } };
      const send = async () => { try { write(`data: ${JSON.stringify(await read())}\n\n`); } catch { stop(); } };
      const onChange = () => void send();
      const beat = setInterval(() => write(": beat\n\n"), 25_000);
      stop = () => {
        if (!open) return;
        open = false; clearInterval(beat);
        for (const t of topics) bus.off(t, onChange);
        try { controller.close(); } catch { /* already closed by the client */ }
      };
      for (const t of topics) bus.on(t, onChange);
      request.signal.addEventListener("abort", () => stop());
      write("retry: 4000\n\n");
      await send();
    },
    cancel: () => stop(),
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}
