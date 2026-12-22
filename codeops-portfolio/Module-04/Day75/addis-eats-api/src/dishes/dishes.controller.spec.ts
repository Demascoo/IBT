import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { DishesService } from './dishes.service';
import { PageQueryDto } from '../shared/page-query.dto';
import type { DishesController } from './dishes.controller';
import type { UpdateDishDto } from './dto/update-dish.dto';

jest.unstable_mockModule('@nestjs/throttler', () => ({
  SkipThrottle: () => () => undefined,
  Throttle: () => () => undefined,
}));

const fn = () => jest.fn<(...args: any[]) => any>();

describe('DishesController', () => {
  let DishesControllerClass: typeof DishesController;
  let controller: DishesController;
  const dishesService = {
    findAll: fn(),
    findOne: fn(),
    create: fn(),
    update: fn(),
  };

  beforeAll(async () => {
    ({ DishesController: DishesControllerClass } =
      await import('./dishes.controller.js'));
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [DishesControllerClass],
      providers: [{ provide: DishesService, useValue: dishesService }],
    }).compile();

    controller = module.get(DishesControllerClass);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes limit and offset from the page query to the service', () => {
    const page = Object.assign(new PageQueryDto(), { limit: 5, offset: 2 });
    controller.findAll(page);
    expect(dishesService.findAll).toHaveBeenCalledWith(5, 2);
  });

  it('uses the default paging when none is sent', () => {
    controller.findAll(new PageQueryDto());
    expect(dishesService.findAll).toHaveBeenCalledWith(10, 0);
  });

  it('passes the signed-in user to update', () => {
    const user = { id: 1, roles: ['staff'] };
    const dto = { priceSantim: 33000 } as UpdateDishDto;
    controller.update(1, dto, { user });
    expect(dishesService.update).toHaveBeenCalledWith(1, dto, user);
  });
});
