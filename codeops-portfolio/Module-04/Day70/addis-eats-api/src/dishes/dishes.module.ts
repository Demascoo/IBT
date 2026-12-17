import { Module } from '@nestjs/common';
import { DishesController } from './dishes.controller';
import { DishesService } from './dishes.service';
import { DishPolicy } from './dto/dish.policy';
import { DISH_REPOSITORY, InMemoryDishRepository } from './dish.repository';

@Module({
  controllers: [DishesController],
  providers: [
    DishesService,
    DishPolicy,
    { provide: DISH_REPOSITORY, useClass: InMemoryDishRepository },
  ],
  exports: [DishesService],
})
export class DishesModule {}
