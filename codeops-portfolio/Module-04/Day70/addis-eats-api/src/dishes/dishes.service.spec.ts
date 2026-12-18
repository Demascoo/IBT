import { Test } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DishesService } from './dishes.service';
import { DishPolicy } from './dto/dish.policy';
import { DISH_REPOSITORY, InMemoryDishRepository } from './dish.repository';
import type { User } from '../users/user.types';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { jest } from '@jest/globals';

const user = (over: Partial<User> = {}): User => ({
  id: 10,
  email: 'u@test.com',
  passwordHash: 'x',
  roles: ['customer'],
  ...over,
});

const customer = user();
const staff = user({ id: 11, roles: ['staff'] });
const owner1 = user({ id: 12, roles: ['restaurant'], restaurantId: 1 });
const owner2 = user({ id: 13, roles: ['restaurant'], restaurantId: 2 });

describe('DishesService', () => {
  let service: DishesService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        DishesService,
        DishPolicy,
        { provide: DISH_REPOSITORY, useClass: InMemoryDishRepository },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get(DishesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('reading', () => {
    it('pages all dishes', () => {
      const page = service.findAll(3, 0);
      expect(page.items).toHaveLength(3);
      expect(page.total).toBe(8);
      expect(page.limit).toBe(3);
      expect(page.offset).toBe(0);
    });

    it("lists only one restaurant's dishes", () => {
      const page = service.findAllByRestaurant(1);
      expect(page.total).toBe(2);
      expect(page.items.every((d) => d.restaurantId === 1)).toBe(true);
    });

    it('throws 404 for a missing dish', () => {
      expect(() => service.findOne(9999)).toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { restaurantId: 1, name: 'Special', priceSantim: 10000 };

    it('lets the owning restaurant add a dish', () => {
      expect(service.create(dto, owner1).name).toBe('Special');
    });

    it('lets staff add a dish', () => {
      expect(service.create(dto, staff).restaurantId).toBe(1);
    });

    it("refuses another restaurant's account and customers (403)", () => {
      expect(() => service.create(dto, owner2)).toThrow(ForbiddenException);
      expect(() => service.create(dto, customer)).toThrow(ForbiddenException);
    });

    it('throws 404 when staff add to a restaurant that does not exist', () => {
      expect(() => service.create({ ...dto, restaurantId: 99 }, staff)).toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('lets the owner change the price and keeps the name', () => {
      const updated = service.update(1, { priceSantim: 33000 }, owner1);
      expect(updated.priceSantim).toBe(33000);
      expect(updated.name).toBe('Doro Wat');
    });

    it('lets staff edit any dish', () => {
      expect(service.update(3, { name: 'Shiro Special' }, staff).name).toBe(
        'Shiro Special',
      );
    });

    it("refuses another restaurant's account and customers (403)", () => {
      expect(() => service.update(3, { priceSantim: 1000 }, owner1)).toThrow(
        ForbiddenException,
      );
      expect(() => service.update(1, { priceSantim: 1000 }, customer)).toThrow(
        ForbiddenException,
      );
    });

    it('throws 404 for a missing dish', () => {
      expect(() => service.update(9999, { priceSantim: 1000 }, staff)).toThrow(
        NotFoundException,
      );
    });
  });
});
