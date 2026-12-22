export const AREAS = ['Bole', 'Kazanchis', 'Piassa', 'Megenagna'] as const;
export type Area = (typeof AREAS)[number];

export type OrderStatus =
  'PENDING' | 'PREPARING' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED';

export type OrderLine = {
  dishId: number;
  name: string;
  quantity: number;
  unitPriceSantim: number;
};

export type Order = {
  readonly id: number;
  customerId: number;
  restaurantId: number;
  courierId?: number; // set when a courier collects the order
  customer: string;
  area: Area;
  status: OrderStatus;
  lines: OrderLine[];
  phone?: string;
  totalSantim: number;
};
