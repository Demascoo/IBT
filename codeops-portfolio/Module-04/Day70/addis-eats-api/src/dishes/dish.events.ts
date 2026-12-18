export const DISH_UPDATED = 'dish.updated';

export type DishUpdated = {
  dishId: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
};
