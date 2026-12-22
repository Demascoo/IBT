import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { OrdersService } from '../orders/orders.service';
import * as argon2 from 'argon2';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const usersService = app.get(UsersService);
  const restaurantsService = app.get(RestaurantsService);
  const ordersService = app.get(OrdersService);

  console.log('Starting database seed...');

  // 1. Hash the common password for all test users
  const passwordHash = await argon2.hash('password123');

  // 2. Create the Users
  const almaz = await usersService.create('almaz@test.com', passwordHash, [
    'customer',
  ]);
  const dawit = await usersService.create('dawit@test.com', passwordHash, [
    'customer',
  ]);
  await usersService.create('staff@test.com', passwordHash, ['staff']);

  console.log('Users created: almaz@test.com, dawit@test.com, staff@test.com');

  // 3. Create Restaurants
  restaurantsService.create({
    name: 'Yod Abyssinia',
    area: 'Bole',
    isOpen: true,
  });
  restaurantsService.create({
    name: 'Kategna',
    area: 'Kazanchis',
    isOpen: true,
  });

  console.log('Restaurants created: Yod Abyssinia, Kategna');

  // 4. Create Orders across the state machine
  // We use 'as any' to bypass missing passwordHash in the user object for this seed script

  // Order 1: PENDING (Almaz)
  await ordersService.create(
    {
      customer: 'Almaz Bekele',
      area: 'Bole',
      totalSantim: 24000,
      lines: [{ dishId: 1, quantity: 1 }],
    },
    almaz as any,
  );

  // Order 2: PREPARING (Dawit)
  const preparingOrder = await ordersService.create(
    {
      customer: 'Dawit Tadesse',
      area: 'Kazanchis',
      totalSantim: 47000,
      lines: [{ dishId: 2, quantity: 1 }],
    },
    dawit as any,
  );
  preparingOrder.status = 'PREPARING';
  (ordersService as any).repo.save(preparingOrder);

  // Order 3: ON_THE_WAY (Almaz)
  const onTheWayOrder = await ordersService.create(
    {
      customer: 'Almaz Bekele',
      area: 'Piassa',
      totalSantim: 36000,
      lines: [{ dishId: 3, quantity: 1 }],
    },
    almaz as any,
  );
  onTheWayOrder.status = 'ON_THE_WAY';
  (ordersService as any).repo.save(onTheWayOrder);

  // Order 4: DELIVERED (Dawit)
  const deliveredOrder = await ordersService.create(
    {
      customer: 'Dawit Tadesse',
      area: 'Bole',
      totalSantim: 21000,
      lines: [{ dishId: 4, quantity: 1 }],
    },
    dawit as any,
  );
  deliveredOrder.status = 'DELIVERED';
  (ordersService as any).repo.save(deliveredOrder);

  console.log('Orders created: PENDING, PREPARING, ON_THE_WAY, DELIVERED');
  console.log('Seed complete! You can now start the server and run the tests.');

  await app.close();
}

bootstrap().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
