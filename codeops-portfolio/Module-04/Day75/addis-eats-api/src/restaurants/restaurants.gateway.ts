import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { OnEvent } from '@nestjs/event-emitter';
import { DISH_UPDATED, type DishUpdated } from '../dishes/dish.events';
import { ORDER_PLACED, type OrderPlaced } from '../orders/order.events';

@WebSocketGateway({ namespace: 'restaurants', cors: { origin: '*' } })
export class RestaurantsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket) {
    try {
      client.data.user = await this.jwt.verifyAsync(
        client.handshake.auth?.token,
      );
    } catch {
      client.disconnect(true); // no valid access token, no connection
    }
  }

  @SubscribeMessage('watchRestaurant')
  async watch(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { restaurantId: number },
  ) {
    const u = client.data.user;
    const allowed =
      u &&
      (u.roles?.includes('staff') ||
        (u.roles?.includes('restaurant') &&
          u.restaurantId === data?.restaurantId));
    if (!allowed) throw new WsException('Forbidden');
    await client.join(`restaurant:${data.restaurantId}`);
    client.emit('watching', { restaurantId: data.restaurantId });
  }

  @OnEvent(DISH_UPDATED)
  onDishUpdated(e: DishUpdated) {
    this.server?.to(`restaurant:${e.restaurantId}`).emit('dish.updated', e);
  }

  @OnEvent(ORDER_PLACED)
  onOrderPlaced(e: OrderPlaced) {
    this.server
      ?.to(`restaurant:${e.restaurantId}`)
      .emit('order.placed', { orderId: e.orderId, totalSantim: e.totalSantim });
  }
}
