import type { Order } from './order.types';

export const SEED_ORDERS: Order[] = [
  {
    id: 1,
    customerId: 1, // Almaz
    customer: 'Almaz Bekele',
    area: 'Bole',
    status: 'PENDING',
    phone: '+251911223344',
    totalSantim: 67000,
    restaurantId: 1,
    lines: [
      { dishId: 1, name: 'Doro Wat', quantity: 1, unitPriceSantim: 32000 },
      { dishId: 2, name: 'Kitfo', quantity: 1, unitPriceSantim: 35000 },
    ],
  },
  {
    id: 2,
    customerId: 1,
    customer: 'Dawit Tadesse',
    area: 'Kazanchis',
    status: 'PREPARING',
    totalSantim: 47000,
    restaurantId: 2,
    lines: [
      { dishId: 3, name: 'Shiro', quantity: 1, unitPriceSantim: 18000 },
      { dishId: 4, name: 'Tibs', quantity: 1, unitPriceSantim: 29000 },
    ],
  },
  {
    id: 3,
    customerId: 1,
    customer: 'Sara Haile',
    area: 'Piassa',
    status: 'ON_THE_WAY',
    phone: '+251922334455',
    totalSantim: 36000,
    restaurantId: 3,
    lines: [
      { dishId: 5, name: 'Beyaynetu', quantity: 1, unitPriceSantim: 22000 },
      { dishId: 6, name: 'Gomen', quantity: 1, unitPriceSantim: 14000 },
    ],
  },
];
