import { Injectable } from '@nestjs/common';
import type { User } from '../../users/user.types';

@Injectable()
export class DishPolicy {
  /** Staff manage any dish; a restaurant account manages only its own restaurant's dishes. */
  canManage(user: User, restaurantId: number): boolean {
    if (user.roles.includes('staff')) return true;
    return (
      user.roles.includes('restaurant') && user.restaurantId === restaurantId
    );
  }
}
