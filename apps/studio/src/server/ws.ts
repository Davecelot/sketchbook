import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const BUFFER_CAP = 64 * 1024;

export interface SocketLike {
  send(data: string): void;
  close(): void;
  onMessage(handler: (data: string) => void): void;
  onClose(handler: () => void): void;
}

export function acceptKey(key: string): string {
  return createHash('sha1').update(key + GUID).digest('base64');
}

export function upgradeWebSocket(req: IncomingMessage, socket: Duplex, head: Buffer): SocketLike | null {
  const key = req.headers['sec-websocket-key'];
  if (typeof key !== 'string' || req.headers.upgrade?.toLowerCase() !== 'websocket') {
    socket.destroy();
    return null;
  }
  socket.write(
    ['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Accept: ${acceptKey(key)}`, '', ''].join('\r\n'),
  );
  if (head.length) socket.unshift(head);

  const messageHandlers: Array<(data: string) => void> = [];
  const closeHandlers: Array<() => void> = [];
  let closed = false;
  let buffer = Buffer.alloc(0);

  const fail = () => {
    if (closed) return;
    closed = true;
    socket.destroy();
    for (const handler of closeHandlers) handler();
  };

  const sendFrame = (opcode: number, payload: Buffer) => {
    if (closed) return;
    const len = payload.length;
    let header: Buffer;
    if (len < 126) {
      header = Buffer.alloc(2);
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[1] = 127;
      header.writeUInt32BE(0, 2);
      header.writeUInt32BE(len, 6);
    }
    header[0] = 0x80 | opcode;
    socket.write(Buffer.concat([header, payload]));
  };

  socket.on('data', (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (buffer.length > BUFFER_CAP) {
      fail();
      return;
    }
    while (buffer.length >= 2) {
      const first = buffer[0] ?? 0;
      const second = buffer[1] ?? 0;
      const opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let len = second & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buffer.length < 4) return;
        len = buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buffer.length < 10) return;
        len = buffer.readUInt32BE(6);
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + len) return;
      const mask = masked ? buffer.subarray(offset, offset + 4) : null;
      const start = offset + maskLen;
      const payload = Buffer.from(buffer.subarray(start, start + len));
      buffer = buffer.subarray(start + len);
      if (mask) {
        for (let i = 0; i < payload.length; i += 1) payload[i] = (payload[i] ?? 0) ^ (mask[i % 4] ?? 0);
      }
      if (opcode === 0x8) {
        sendFrame(0x8, Buffer.alloc(0));
        fail();
        return;
      }
      if (opcode === 0x9) {
        sendFrame(0xa, payload);
        continue;
      }
      if (opcode === 0x1 || opcode === 0x2) {
        const text = payload.toString('utf8');
        for (const handler of messageHandlers) handler(text);
      }
    }
  });
  socket.on('close', fail);
  socket.on('error', fail);

  return {
    send(data: string) {
      sendFrame(0x1, Buffer.from(data, 'utf8'));
    },
    close() {
      sendFrame(0x8, Buffer.alloc(0));
      fail();
    },
    onMessage(handler) {
      messageHandlers.push(handler);
    },
    onClose(handler) {
      closeHandlers.push(handler);
    },
  };
}
