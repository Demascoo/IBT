import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { ORDER_REPOSITORY, InMemoryOrderRepository } from './order.repository';
import { OrderOwnershipGuard } from './guards/order-ownership.guard';
import { AuthModule } from '../auth/auth.module';
import { DishesModule } from '../dishes/dishes.module';
import { NotificationsService } from './notifications.service';
import { OrdersGateway } from './orders.gateway';

@Module({
  imports: [
    AuthModule,
    DishesModule,
    BullModule.registerQueue({ name: 'email' }),
  ],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrderOwnershipGuard,
    NotificationsService,
    OrdersGateway,
    { provide: ORDER_REPOSITORY, useClass: InMemoryOrderRepository },
  ],
  exports: [OrdersService],
})
export class OrdersModule {}
