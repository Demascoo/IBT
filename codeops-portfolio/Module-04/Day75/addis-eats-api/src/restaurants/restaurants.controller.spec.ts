import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { DishesService } from '../dishes/dishes.service';
import { PageQueryDto } from '../shared/page-query.dto';
import type { RestaurantsController } from './restaurants.controller';

jest.unstable_mockModule('@nestjs/throttler', () => ({
  SkipThrottle: () => () => undefined,
  Throttle: () => () => undefined,
}));

const fn = () => jest.fn<(...args: any[]) => any>();

describe('RestaurantsController', () => {
  let RestaurantsControllerClass: typeof RestaurantsController;
  let controller: RestaurantsController;
  const restaurantsService = {
    findAll: fn(),
    findOne: fn(),
    create: fn(),
    setImage: fn(),
  };
  const dishesService = { findAllByRestaurant: fn() };

  beforeAll(async () => {
    ({ RestaurantsController: RestaurantsControllerClass } =
      await import('./restaurants.controller.js'));
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [RestaurantsControllerClass],
      providers: [
        { provide: RestaurantsService, useValue: restaurantsService },
        { provide: DishesService, useValue: dishesService },
      ],
    }).compile();

    controller = module.get(RestaurantsControllerClass);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns the restaurant dishes as a page', () => {
    const page = Object.assign(new PageQueryDto(), { limit: 5, offset: 1 });
    dishesService.findAllByRestaurant.mockReturnValue({ items: [], total: 0 });

    controller.dishes(1, page);

    expect(restaurantsService.findOne).toHaveBeenCalledWith(1);
    expect(dishesService.findAllByRestaurant).toHaveBeenCalledWith(1, 5, 1);
  });

  it('returns 404 for a missing restaurant instead of an empty page', () => {
    restaurantsService.findOne.mockImplementation(() => {
      throw new NotFoundException('Restaurant 99999 not found');
    });

    expect(() => controller.dishes(99999, new PageQueryDto())).toThrow(
      NotFoundException,
    );
    expect(dishesService.findAllByRestaurant).not.toHaveBeenCalled();
  });

  it('parses the isOpen filter', () => {
    controller.findAll('true');
    expect(restaurantsService.findAll).toHaveBeenCalledWith(true);
    controller.findAll('false');
    expect(restaurantsService.findAll).toHaveBeenCalledWith(false);
    controller.findAll(undefined);
    expect(restaurantsService.findAll).toHaveBeenCalledWith(undefined);
  });
});
