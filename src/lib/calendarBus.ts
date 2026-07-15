type SSEClient = {
  id: number;
  controller: ReadableStreamDefaultController<Uint8Array>;
};

let clients: SSEClient[] = [];
let nextId = 1;

export function addClient(controller: ReadableStreamDefaultController<Uint8Array>) {
  const id = nextId++;
  clients.push({ id, controller });
  return id;
}

export function removeClient(id: number) {
  clients = clients.filter((c) => c.id !== id);
}

export function broadcastEvent(event: string, data: any = {}) {
  const payloadStr = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  const payload = new TextEncoder().encode(payloadStr);
  clients.forEach((c) => {
    try {
      c.controller.enqueue(payload);
    } catch (e) {
      // remove bad controller
      clients = clients.filter((x) => x.id !== c.id);
    }
  });
}

export function getClientCount() {
  return clients.length;
}

export default { addClient, removeClient, broadcastEvent, getClientCount };
