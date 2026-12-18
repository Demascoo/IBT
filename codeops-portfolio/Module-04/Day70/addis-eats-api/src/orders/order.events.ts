import type { OrderStatus } from './order.types';

export const ORDER_PLACED = 'order.placed';
export const ORDER_STATUS_CHANGED = 'order.status_changed';

// Payloads carry ids and the transition, never the whole order.
export type OrderPlaced = {
  orderId: number;
  restaurantId: number;
  customerId: number;
  totalSantim: number;
};

export type OrderStatusChanged = {
  orderId: number;
  from: OrderStatus;
  to: OrderStatus;
  customerId: number;
  restaurantId: number;
  courierId?: number;
};
