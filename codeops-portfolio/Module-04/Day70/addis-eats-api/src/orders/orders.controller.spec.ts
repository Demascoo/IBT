import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { OrderOwnershipGuard } from './guards/order-ownership.guard';
import type { OrdersController } from './orders.controller';

// @nestjs/throttler is CommonJS and cannot load @nestjs/common (ESM) under Jest ESM mode.
jest.unstable_mockModule('@nestjs/throttler', () => ({
  SkipThrottle: () => () => undefined,
  Throttle: () => () => undefined,
}));

const fn = () => jest.fn<(...args: any[]) => any>();

describe('OrdersController', () => {
  let OrdersControllerClass: typeof OrdersController;
  let controller: OrdersController;

  const mockOrdersService = {
    findAll: fn(),
    create: fn(),
    updateStatus: fn(),
    cancel: fn(),
  };

  beforeAll(async () => {
    // Load the controller only after the mock is registered.
   ({ OrdersController: OrdersControllerClass } =
     await import('./orders.controller.js'));
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrdersControllerClass],
      providers: [{ provide: OrdersService, useValue: mockOrdersService }],
    })
      .overrideGuard(OrderOwnershipGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrdersControllerClass);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('delegates to ordersService.findAll with query and user', () => {
      const query = { limit: 10, offset: 0 } as any;
      const user = { id: 1, roles: ['customer'] };
      mockOrdersService.findAll.mockReturnValue([]);

      const result = controller.findAll(query, { user });

      expect(result).toEqual([]);
      expect(mockOrdersService.findAll).toHaveBeenCalledWith(query, user);
    });
  });

  describe('findOne', () => {
    it('returns the order attached to the request by the guard', () => {
      const order = { id: 7, status: 'PENDING' };
      expect(controller.findOne(7, { order })).toBe(order);
    });
  });

  describe('create', () => {
    it('creates an order and sets the Location header', async () => {
      const dto = { lines: [{ dishId: 1, quantity: 2 }] } as any;
      const user = { id: 1, roles: ['customer'] };
      const created = { id: 42, status: 'PENDING' };
      mockOrdersService.create.mockResolvedValue(created);

      const header = jest.fn();
      const res = { header } as any;

      const result = await controller.create(dto, { user }, res);

      expect(mockOrdersService.create).toHaveBeenCalledWith(dto, user);
      expect(header).toHaveBeenCalledWith('Location', '/api/v1/orders/42');
      expect(result).toBe(created);
    });
  });

  describe('updateStatus', () => {
    it('passes the id, the new status and the signed-in user', () => {
      const user = { id: 5, roles: ['restaurant'], restaurantId: 1 };
      const updated = { id: 7, status: 'PREPARING' };
      mockOrdersService.updateStatus.mockReturnValue(updated);

      const result = controller.updateStatus(
        7,
        { status: 'PREPARING' },
        { user },
      );

      expect(mockOrdersService.updateStatus).toHaveBeenCalledWith(
        7,
        'PREPARING',
        user,
      );
      expect(result).toBe(updated);
    });
  });

  describe('cancel', () => {
    it('delegates to ordersService.cancel', () => {
      controller.cancel(7);
      expect(mockOrdersService.cancel).toHaveBeenCalledWith(7);
    });
  });
});
