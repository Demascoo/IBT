import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ORDER_STATUS_CHANGED, type OrderStatusChanged } from './order.events';

@WebSocketGateway({
  namespace: 'orders',
  cors: { origin: '*' },
})
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger('OrdersGateway');

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // Known gap: nothing checks that this client may watch this order (see GAPS.md).
  @SubscribeMessage('watchOrder')
  async handleWatchOrder(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { orderId: number },
  ) {
    await client.join(`order:${data.orderId}`);
    client.emit('watching', { orderId: data.orderId });
  }

  @OnEvent(ORDER_STATUS_CHANGED)
  handleOrderStatusChanged(e: OrderStatusChanged) {
    if (!this.server) return;
    this.server.to(`order:${e.orderId}`).emit('orderStatusUpdated', {
      orderId: e.orderId,
      status: e.to,
      timestamp: new Date().toISOString(),
    });
    this.logger.log(`Pushed status update for order ${e.orderId} to room`);
  }
}
