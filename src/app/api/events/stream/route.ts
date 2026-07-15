export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { addClient, removeClient } from "@/lib/calendarBus";

export const runtime = "nodejs";

export async function GET() {
  const headers = new Headers({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      // id captured in closure
      let id = addClient(controller);
      controller.enqueue(new TextEncoder().encode("data: connected\n\n"));

      // attach cancel handler via controller.close override if available
      (controller as any)._sse_id = id;
    },
    cancel() {
      // Notified when client disconnects; best-effort cleanup by removing any clients with closed controllers
      // We cannot access the id here reliably; calendarBus will clean up on enqueue failures.
    },
  });

  return new NextResponse(stream, { status: 200, headers });
}
