import {
  Injectable,
  Inject,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import type { Dish } from './dish.types';
import type { DishRepository } from './dish.repository';
import { DISH_REPOSITORY } from './dish.repository';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { DishPolicy } from './dto/dish.policy';
import type { Page } from '../shared/page.types';
import type { User } from '../users/user.types';

const EXISTING_RESTAURANTS = [1, 2, 3, 4];

@Injectable()
export class DishesService {
  constructor(
    @Inject(DISH_REPOSITORY)
    private readonly repo: DishRepository,
    private readonly policy: DishPolicy,
  ) {}

  findAll(limit: number = 10, offset: number = 0): Page<Dish> {
    const rows = this.repo.all();
    const total = rows.length;
    const items = rows.slice(offset, offset + limit);
    return { items, total, limit, offset };
  }

  findAllByRestaurant(
    restaurantId: number,
    limit: number = 10,
    offset: number = 0,
  ): Page<Dish> {
    const rows = this.repo.all().filter((d) => d.restaurantId === restaurantId);
    const total = rows.length;
    const items = rows.slice(offset, offset + limit);
    return { items, total, limit, offset };
  }

  findOne(id: number): Dish {
    const dish = this.repo.byId(id);
    if (!dish) {
      throw new NotFoundException(`Dish ${id} not found`);
    }
    return dish;
  }

  create(dto: CreateDishDto, user: User): Dish {
    if (!this.policy.canManage(user, dto.restaurantId)) {
      throw new ForbiddenException('You cannot add dishes to this restaurant');
    }
    if (!EXISTING_RESTAURANTS.includes(dto.restaurantId)) {
      throw new NotFoundException(`Restaurant ${dto.restaurantId} not found`);
    }
    const nextId = Math.max(0, ...this.repo.all().map((d) => d.id)) + 1;
    const newDish: Dish = { ...dto, id: nextId };
    return this.repo.save(newDish);
  }

  update(id: number, dto: UpdateDishDto, user: User): Dish {
    const dish = this.findOne(id); // 404 if missing
    if (!this.policy.canManage(user, dish.restaurantId)) {
      // The dish is publicly visible, so this is 403, not 404.
      throw new ForbiddenException('You cannot edit this dish');
    }
    // Copy only the fields that were sent, so a missing field never overwrites with undefined.
    const patch: Partial<Dish> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.priceSantim !== undefined) patch.priceSantim = dto.priceSantim;
    return this.repo.save({ ...dish, ...patch });
  }
}
