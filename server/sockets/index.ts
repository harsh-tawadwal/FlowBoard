import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { verifyAccessToken } from '../utils/crypto.ts';
import { isOrgMember, readDb } from '../db/store.ts';
import { env } from '../config/env.ts';

let ioInstance: SocketIOServer | null = null;

export function attachSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin || !env.IS_PRODUCTION || !env.CLIENT_ORIGIN) {
          return callback(null, true);
        }
        const allowed = env.CLIENT_ORIGIN.split(',').map((s) => s.trim());
        callback(null, allowed.includes(origin));
      },
      credentials: true,
    },
  });

  // Authenticate every socket handshake via JWT access token
  io.use((socket, next) => {
    const authToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : '';
    if (!authToken) {
      return next(new Error('Unauthorized'));
    }
    const payload = verifyAccessToken(authToken);
    if (!payload) {
      return next(new Error('Unauthorized'));
    }
    socket.data.userId = payload.sub;
    socket.data.userName = payload.name;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;

    // Join organization room only after verifying tenant membership
    socket.on('org:join', async (orgId: unknown, ack?: (res: { ok: boolean }) => void) => {
      if (typeof orgId !== 'string' || !orgId) {
        ack?.({ ok: false });
        return;
      }
      const allowed = await readDb((db) => isOrgMember(db, userId, orgId));
      if (!allowed) {
        ack?.({ ok: false });
        return;
      }
      for (const room of socket.rooms) {
        if (room.startsWith('org:')) socket.leave(room);
      }
      await socket.join(`org:${orgId}`);
      ack?.({ ok: true });
    });

    socket.on('project:join', async (projectId: unknown, ack?: (res: { ok: boolean }) => void) => {
      if (typeof projectId !== 'string' || !projectId) {
        ack?.({ ok: false });
        return;
      }
      const allowed = await readDb((db) => {
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) return false;
        return isOrgMember(db, userId, project.organizationId);
      });
      if (!allowed) {
        ack?.({ ok: false });
        return;
      }
      for (const room of socket.rooms) {
        if (room.startsWith('project:')) socket.leave(room);
      }
      await socket.join(`project:${projectId}`);
      ack?.({ ok: true });
    });
  });

  ioInstance = io;
  return io;
}

export function emitOrgEvent(organizationId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`org:${organizationId}`).emit(event, payload);
}

export function emitProjectEvent(
  organizationId: string,
  projectId: string,
  event: string,
  payload: unknown
): void {
  if (!ioInstance) return;
  ioInstance.to(`org:${organizationId}`).to(`project:${projectId}`).emit(event, payload);
}
