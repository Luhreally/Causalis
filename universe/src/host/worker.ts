// The worker's entry: the simulation host in its own thread, stepping as fast as
// its budget allows and sleeping when idle. The page talks to it only through
// the protocol (bridge/protocol.ts).
import type { Port, ToHost, ToMain } from "../bridge/index.ts";
import { WorkerOffload } from "./history-offload.ts";
import { SimHost } from "./host.ts";
import { IndexedDbByteStore } from "./storage.ts";
import { UNIVERSES } from "./universes.ts";
import { lineFrom } from "./saga.ts";

// A lazy chunk imports this worker entry back in production. WebKit can run the
// entry twice, replacing the live host with an empty one after the first line query.
import { ask } from "./line.ts";
lineFrom(async () => ask);

type WorkerScope = {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent) => void) | null;
  close(): void;
};
const scope = globalThis as unknown as WorkerScope;

const port: Port<ToHost, ToMain> = {
  post: (message, transfer) => scope.postMessage(message, transfer ?? []),
  onMessage: (handler) => {
    scope.onmessage = (e: MessageEvent<ToHost>) => {
      handler(e.data);
      wake();
    };
  },
  close: () => scope.close(),
};

let storage: IndexedDbByteStore | undefined;
try {
  storage = new IndexedDbByteStore();
} catch {
  storage = undefined;
}

const profile = (globalThis as { name?: string }).name;
const host = new SimHost(port, UNIVERSES, {
  clock: () => performance.now(),
  ...(storage ? { storage } : {}),
  // Phones reuse the simulation worker for history instead of retaining a second
  // copy of the world's growing dictionary. Give the foreground more time to draw.
  ...(profile === "phone"
    ? { budgetMs: 6, phone: true }
    : profile === "nohistory"
      ? {}
      : { historyOffload: new WorkerOffload() }),
});

// One loop at a time: a message during a pump waits for it (the pump reads the inbox
// again next turn); a message during the loop's sleep wakes it at once.
// A posted task yields to input and storage without the nested timer clamp.
const playback = profile === "phone" ? new MessageChannel() : null;
let queued = false;
if (playback) playback.port1.onmessage = () => {
  queued = false;
  void loop();
};
let timer: ReturnType<typeof setTimeout> | null = null,
  running = false;
function wake(): void {
  if (running || queued) return;
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(loop, 0);
}
async function loop(): Promise<void> {
  timer = null;
  running = true;
  try {
    await host.pump();
  } finally {
    running = false;
  }
  if (playback && host.behind) {
    queued = true;
    playback.port2.postMessage(null);
  } else timer = setTimeout(loop, host.idle ? 50 : 4);
}
wake();
