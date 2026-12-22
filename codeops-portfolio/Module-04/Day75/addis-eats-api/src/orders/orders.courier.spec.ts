import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OrdersService } from './orders.service';
import { ORDER_REPOSITORY, InMemoryOrderRepository } from './order.repository';
import { NotificationsService } from './notifications.service';
import { DishesService } from '../dishes/dishes.service';
import { DishPolicy } from '../dishes/dto/dish.policy';
import {
  DISH_REPOSITORY,
  InMemoryDishRepository,
} from '../dishes/dish.repository';
import type { User } from '../users/user.types';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { FindOrdersQueryDto } from './dto/find-orders-query.dto';

const user = (over: Partial<User>): User => ({
  id: 10,
  email: 'u@test.com',
  passwordHash: 'x',
  roles: ['customer'],
  ...over,
});

const customer = user({ id: 10 });
const staff = user({ id: 11, roles: ['staff'] });
const owner1 = user({ id: 13, roles: ['restaurant'], restaurantId: 1 });
const courierA = user({ id: 20, roles: ['courier'] });
const courierB = user({ id: 21, roles: ['courier'] });

describe('OrdersService: couriers', () => {
  let service: OrdersService;
  let emit: ReturnType<typeof jest.fn>;

  beforeEach(async () => {
    emit = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        OrdersService,
        DishesService,
        DishPolicy,
        { provide: ORDER_REPOSITORY, useClass: InMemoryOrderRepository },
        { provide: DISH_REPOSITORY, useClass: InMemoryDishRepository },
        {
          provide: NotificationsService,
          useValue: { sendOrderConfirmation: jest.fn() },
        },
        { provide: EventEmitter2, useValue: { emit } },
      ],
    }).compile();
    service = module.get(OrdersService);
  });

  const preparing = async () => {
    const order = await service.create(
      {
        customer: 'A',
        area: 'Bole',
        totalSantim: 1,
        lines: [{ dishId: 1, quantity: 1 }],
      } as CreateOrderDto,
      customer,
    );
    service.updateStatus(order.id, 'PREPARING', owner1);
    return order;
  };

  it('assigns the courier who collects the order', async () => {
    const order = await preparing();
    const collected = service.updateStatus(order.id, 'ON_THE_WAY', courierA);
    expect(collected.courierId).toBe(courierA.id);
  });

  it('lets only the assigned courier deliver (404 for another courier)', async () => {
    const order = await preparing();
    service.updateStatus(order.id, 'ON_THE_WAY', courierA);
    expect(() => service.updateStatus(order.id, 'DELIVERED', courierB)).toThrow(
      NotFoundException,
    );
    expect(service.updateStatus(order.id, 'DELIVERED', courierA).status).toBe(
      'DELIVERED',
    );
  });

  it('lets staff deliver any ON_THE_WAY order', async () => {
    const order = await preparing();
    service.updateStatus(order.id, 'ON_THE_WAY', courierA);
    expect(service.updateStatus(order.id, 'DELIVERED', staff).status).toBe(
      'DELIVERED',
    );
  });

  it('lists only the orders assigned to the courier', async () => {
    const order = await preparing();
    service.updateStatus(order.id, 'ON_THE_WAY', courierA);
    const query = { limit: 10, offset: 0, sort: 'id' } as FindOrdersQueryDto;
    expect(service.findAll(query, courierA).items.map((o) => o.id)).toEqual([
      order.id,
    ]);
    expect(service.findAll(query, courierB).items).toHaveLength(0);
  });

  it('emits ids and the transition, not the whole order', async () => {
    const order = await preparing();
    expect(emit).toHaveBeenCalledWith(
      'order.status_changed',
      expect.objectContaining({
        orderId: order.id,
        from: 'PENDING',
        to: 'PREPARING',
        restaurantId: 1,
        customerId: customer.id,
      }),
    );
  });
});
