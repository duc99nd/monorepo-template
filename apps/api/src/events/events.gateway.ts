import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userType?: 'USER' | 'ADMIN';
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/ws',
})
export class EventsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private logger: Logger = new Logger('EventsGateway');
  private userSockets: Map<string, Set<string>> = new Map(); // userId -> socket IDs

  afterInit(_server: Server) {
    this.logger.log('WebSocket Gateway initialized');
  }

  handleConnection(client: AuthenticatedSocket) {
    this.logger.log(`Client connected: ${client.id}`);

    // Parse auth from handshake
    const _token = client.handshake.auth?.token || client.handshake.headers?.authorization;
    const userId = client.handshake.auth?.userId;
    const userType = client.handshake.auth?.userType;

    if (userId) {
      client.userId = userId;
      client.userType = userType;

      // Add to user's socket set
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)?.add(client.id);

      // Join user-specific room
      client.join(`user:${userId}`);

      // Join admin room if admin
      if (userType === 'ADMIN') {
        client.join('admins');
      }

      this.logger.log(`User ${userId} (${userType}) authenticated on socket ${client.id}`);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);

    if (client.userId) {
      // Remove from user's socket set
      this.userSockets.get(client.userId)?.delete(client.id);
      if (this.userSockets.get(client.userId)?.size === 0) {
        this.userSockets.delete(client.userId);
      }
    }
  }

  @SubscribeMessage('ping')
  handlePing(
    @MessageBody() data: unknown,
    @ConnectedSocket() client: Socket
  ): { event: string; data: string } {
    this.logger.log(`Ping received from ${client.id}: ${JSON.stringify(data)}`);
    return { event: 'pong', data: 'pong' };
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @MessageBody() data: { userId: string; userType?: 'USER' | 'ADMIN' },
    @ConnectedSocket() client: AuthenticatedSocket
  ) {
    client.userId = data.userId;
    client.userType = data.userType;

    // Add to user's socket set
    if (!this.userSockets.has(data.userId)) {
      this.userSockets.set(data.userId, new Set());
    }
    this.userSockets.get(data.userId)?.add(client.id);

    // Join rooms
    client.join(`user:${data.userId}`);
    if (data.userType === 'ADMIN') {
      client.join('admins');
    }

    this.logger.log(`Socket ${client.id} subscribed as user ${data.userId}`);
    return { success: true };
  }

  // ============================================
  // Emit methods for NotificationsService
  // ============================================

  /**
   * Emit event to a specific user (all their connected sockets)
   */
  emitToUser(userId: string, event: string, data: unknown) {
    this.server.to(`user:${userId}`).emit(event, data);
    this.logger.debug(`Emitted ${event} to user:${userId}`);
  }

  /**
   * Emit event to all connected admins
   */
  emitToAdmins(event: string, data: unknown) {
    this.server.to('admins').emit(event, data);
    this.logger.debug(`Emitted ${event} to all admins`);
  }

  /**
   * Emit event to all connected users
   */
  broadcast(event: string, data: unknown) {
    this.server.emit(event, data);
    this.logger.debug(`Broadcast ${event} to all clients`);
  }

  /**
   * Check if a user is currently connected
   */
  isUserOnline(userId: string): boolean {
    return (this.userSockets.get(userId)?.size ?? 0) > 0;
  }

  /**
   * Get count of connected users
   */
  getOnlineUsersCount(): number {
    return this.userSockets.size;
  }
}
