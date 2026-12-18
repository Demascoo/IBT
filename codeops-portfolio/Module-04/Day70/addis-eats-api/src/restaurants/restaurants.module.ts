import { Module } from '@nestjs/common';
import { RestaurantsController } from './restaurants.controller';
import { RestaurantsService } from './restaurants.service';
import { RestaurantsGateway } from './restaurants.gateway';
import {
  RESTAURANT_REPOSITORY,
  InMemoryRestaurantRepository,
} from './restaurant.repository';
import { STORAGE_SERVICE } from '../common/storage/storage.service';
import { LocalStorageService } from '../common/storage/local-storage.service';
import { DishesModule } from '../dishes/dishes.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DishesModule, AuthModule],
  controllers: [RestaurantsController],
  providers: [
    RestaurantsService,
    RestaurantsGateway,
    { provide: RESTAURANT_REPOSITORY, useClass: InMemoryRestaurantRepository },
    { provide: STORAGE_SERVICE, useClass: LocalStorageService },
  ],
})
export class RestaurantsModule {}
