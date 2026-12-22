import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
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

const user = (over: Partial<User> = {}): User => ({
  id: 10,
  email: 'u@test.com',
  passwordHash: 'x',
  roles: ['customer'],
  ...over,
});

const customer = user();
const staff = user({ id: 11, roles: ['staff'] });
const courier = user({ id: 12, roles: ['courier'] });
const owner1 = user({ id: 13, roles: ['restaurant'], restaurantId: 1 });
const owner2 = user({ id: 14, roles: ['restaurant'], restaurantId: 2 });

const orderDto = (lines: { dishId: number; quantity: number }[]) =>
  ({
    customer: 'Almaz',
    area: 'Bole',
    totalSantim: 1,
    lines,
  }) as CreateOrderDto;

describe('OrdersService', () => {
  let service: OrdersService;
  let emit: jest.Mock;
  let sendOrderConfirmation: jest.Mock;

  beforeEach(async () => {
    emit = jest.fn();
    sendOrderConfirmation = jest.fn();

    const module = await Test.createTestingModule({
      providers: [
        OrdersService,
        DishesService,
        DishPolicy,
        { provide: ORDER_REPOSITORY, useClass: InMemoryOrderRepository },
        { provide: DISH_REPOSITORY, useClass: InMemoryDishRepository },
        { provide: NotificationsService, useValue: { sendOrderConfirmation } },
        { provide: EventEmitter2, useValue: { emit } },
      ],
    }).compile();

    service = module.get(OrdersService);
  });

  describe('create', () => {
    it('captures unit prices and computes the total on the server', async () => {
      const order = await service.create(
        orderDto([
          { dishId: 1, quantity: 2 }, // Doro Wat 32000
          { dishId: 2, quantity: 1 }, // Kitfo 35000
        ]),
        customer,
      );

      expect(order.status).toBe('PENDING');
      expect(order.restaurantId).toBe(1);
      expect(order.customerId).toBe(customer.id);
      expect(order.lines[0]).toEqual({
        dishId: 1,
        name: 'Doro Wat',
        quantity: 2,
        unitPriceSantim: 32000,
      });
      expect(order.totalSantim).toBe(32000 * 2 + 35000); // client value 1 ignored
      expect(sendOrderConfirmation).toHaveBeenCalledTimes(1);
            expect(emit).toHaveBeenCalledWith('order.placed', {
              orderId: order.id,
              restaurantId: 1,
              customerId: customer.id,
              totalSantim: order.totalSantim,
            });
    });

    it('rejects dishes from two restaurants', async () => {
      await expect(
        service.create(
          orderDto([
            { dishId: 1, quantity: 1 }, // restaurant 1
            { dishId: 3, quantity: 1 }, // restaurant 2
          ]),
          customer,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a dish that does not exist', async () => {
      await expect(
        service.create(orderDto([{ dishId: 9999, quantity: 1 }]), customer),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    // Each test creates its own order, so the shared seed objects are never mutated.
    const place = () =>
      service.create(orderDto([{ dishId: 1, quantity: 1 }]), customer);

    it('lets the owning restaurant accept a PENDING order', async () => {
      const order = await place();
      const updated = service.updateStatus(order.id, 'PREPARING', owner1);
      expect(updated.status).toBe('PREPARING');
    });

    it('refuses a customer moving PENDING to PREPARING (403)', async () => {
      const order = await place();
      expect(() =>
        service.updateStatus(order.id, 'PREPARING', customer),
      ).toThrow(ForbiddenException);
    });

    it('refuses a move that is not in the table, even for staff (409)', async () => {
      const order = await place();
      expect(() => service.updateStatus(order.id, 'DELIVERED', staff)).toThrow(
        ConflictException,
      );
    });

    it('does not allow PREPARING back to PENDING, even for staff (409)', async () => {
      const order = await place();
      service.updateStatus(order.id, 'PREPARING', owner1);
      expect(() => service.updateStatus(order.id, 'PENDING', staff)).toThrow(
        ConflictException,
      );
    });

    it('only couriers collect a PREPARING order (403 for the restaurant)', async () => {
      const order = await place();
      service.updateStatus(order.id, 'PREPARING', owner1);
      expect(() =>
        service.updateStatus(order.id, 'ON_THE_WAY', owner1),
      ).toThrow(ForbiddenException);
      expect(service.updateStatus(order.id, 'ON_THE_WAY', courier).status).toBe(
        'ON_THE_WAY',
      );
    });

    it("hides another restaurant's order (404)", async () => {
      const order = await place(); // restaurant 1
      expect(() => service.updateStatus(order.id, 'PREPARING', owner2)).toThrow(
        NotFoundException,
      );
    });

    it('throws 404 for a missing order', () => {
      expect(() => service.updateStatus(9999, 'PREPARING', staff)).toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    const query = { limit: 10, offset: 0, sort: 'id' } as FindOrdersQueryDto;

    it("shows a restaurant account only its own restaurant's orders", () => {
      const page = service.findAll(query, owner2);
      expect(page.items.length).toBeGreaterThan(0);
      expect(page.items.every((o) => o.restaurantId === 2)).toBe(true);
    });

    it('shows a customer only their own orders', async () => {
      const mine = await service.create(
        orderDto([{ dishId: 1, quantity: 1 }]),
        customer,
      );
      const page = service.findAll(query, customer);
      expect(page.items.map((o) => o.id)).toEqual([mine.id]);
    });
  });
});
