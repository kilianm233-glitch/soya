import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface RoomEntry {
  code: string;
  host: WebSocket;
  guest: WebSocket | null;
  createdAt: number;
}

type SocketMeta = {
  roomCode: string | null;
  role: 'host' | 'guest' | null;
  alive: boolean;
};

type ClientControlMessage =
  | { kind: 'CREATE_ROOM'; excludeCode?: string | null }
  | { kind: 'JOIN_ROOM'; code: string }
  | { kind: 'LEAVE_ROOM' }
  | { kind: 'RELAY'; packet: unknown }
  | { kind: 'PING' };

const rooms = new Map<string, RoomEntry>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();

function generateUniqueRoomCode(excludeCode?: string | null): string {
  for (let i = 0; i < 120; i++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (candidate !== excludeCode && !rooms.has(candidate)) {
      return candidate;
    }
  }
  for (let code = 1000; code <= 9999; code++) {
    const str = String(code);
    if (!rooms.has(str) && str !== excludeCode) {
      return str;
    }
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore closed/broken socket write
  }
}

function detachFromRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  const role = meta.role;
  meta.roomCode = null;
  meta.role = null;

  if (!room) return;

  if (role === 'host') {
    if (room.guest && room.guest.readyState === WebSocket.OPEN) {
      const guestMeta = socketMeta.get(room.guest);
      if (guestMeta) {
        guestMeta.roomCode = null;
        guestMeta.role = null;
      }
      sendJson(room.guest, {
        kind: 'PARTNER_LEFT',
        reasonUz: 'Mezbon olamni tark etdi.',
      });
    }
    rooms.delete(room.code);
  } else if (role === 'guest' && room.guest === ws) {
    room.guest = null;
    if (room.host.readyState === WebSocket.OPEN) {
      sendJson(room.host, {
        kind: 'PARTNER_LEFT',
        reasonUz: "Do'stingiz chiqib ketdi. Yangi ulanish kutilmoqda.",
      });
    } else {
      rooms.delete(room.code);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  const distDir = path.resolve(__dirname, 'dist');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/download-standalone', async (_req, res) => {
    const standalonePath = path.join(distDir, 'index.html');
    if (!fs.existsSync(standalonePath)) {
      res.status(404).send('Standalone index.html hali tayyor emas.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
    res.sendFile(standalonePath);
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    socketMeta.set(ws, { roomCode: null, role: null, alive: true });

    ws.on('pong', () => {
      const meta = socketMeta.get(ws);
      if (meta) meta.alive = true;
    });

    ws.on('message', (raw) => {
      let msg: ClientControlMessage | null = null;
      try {
        msg = JSON.parse(String(raw)) as ClientControlMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || !('kind' in msg)) return;

      const meta = socketMeta.get(ws);
      if (!meta) return;

      if (msg.kind === 'PING') {
        meta.alive = true;
        sendJson(ws, { kind: 'PONG' });
        return;
      }

      if (msg.kind === 'CREATE_ROOM') {
        detachFromRoom(ws);
        const code = generateUniqueRoomCode(msg.excludeCode);
        rooms.set(code, { code, host: ws, guest: null, createdAt: Date.now() });
        meta.roomCode = code;
        meta.role = 'host';
        sendJson(ws, { kind: 'ROOM_CREATED', code });
        return;
      }

      if (msg.kind === 'JOIN_ROOM') {
        detachFromRoom(ws);
        const cleanCode = String(msg.code || '').replace(/\D/g, '').slice(0, 4);
        if (cleanCode.length !== 4 || Number(cleanCode) < 1000) {
          sendJson(ws, {
            kind: 'ROOM_ERROR',
            errorUz: "1000 dan 9999 gacha bo'lgan 4 xonali kodni kiriting.",
          });
          return;
        }
        const room = rooms.get(cleanCode);
        if (!room || room.host.readyState !== WebSocket.OPEN) {
          if (room) rooms.delete(cleanCode);
          sendJson(ws, {
            kind: 'ROOM_ERROR',
            errorUz: `${cleanCode} kodli olam topilmadi.`,
          });
          return;
        }
        if (room.guest && room.guest.readyState === WebSocket.OPEN) {
          sendJson(ws, {
            kind: 'ROOM_ERROR',
            errorUz: `${cleanCode} kodli olamda allaqachon 2 ta o'yinchi bor.`,
          });
          return;
        }

        room.guest = ws;
        meta.roomCode = cleanCode;
        meta.role = 'guest';

        sendJson(ws, { kind: 'ROOM_JOINED', code: cleanCode });
        sendJson(room.host, { kind: 'PARTNER_JOINED', code: cleanCode });
        sendJson(room.guest, { kind: 'PARTNER_JOINED', code: cleanCode });
        return;
      }

      if (msg.kind === 'LEAVE_ROOM') {
        detachFromRoom(ws);
        return;
      }

      if (msg.kind === 'RELAY') {
        if (!meta.roomCode) return;
        const room = rooms.get(meta.roomCode);
        if (!room) return;
        const partner = meta.role === 'host' ? room.guest : room.host;
        if (partner && partner.readyState === WebSocket.OPEN) {
          sendJson(partner, { kind: 'RELAY', packet: msg.packet });
        }
      }
    });

    ws.on('close', () => {
      detachFromRoom(ws);
    });

    ws.on('error', () => {
      detachFromRoom(ws);
    });
  });

  const keepaliveTimer = setInterval(() => {
    wss.clients.forEach((client) => {
      const meta = socketMeta.get(client);
      if (!meta) return;
      if (!meta.alive) {
        detachFromRoom(client);
        client.terminate();
        return;
      }
      meta.alive = false;
      try {
        client.ping();
      } catch {
        // ignore ping failure
      }
    });
  }, 25000);

  wss.on('close', () => {
    clearInterval(keepaliveTimer);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SOYA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SOYA server:', err);
  process.exit(1);
});
