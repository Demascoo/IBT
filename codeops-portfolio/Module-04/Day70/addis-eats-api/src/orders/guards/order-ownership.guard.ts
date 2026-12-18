import {
  Injectable,
  CanActivate,
  ExecutionContext,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { OrdersService } from '../orders.service';
import type { User } from '../../users/user.types';

@Injectable()
export class OrderOwnershipGuard implements CanActivate {
  constructor(private readonly ordersService: OrdersService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user: User = req.user;
    const roles = user?.roles ?? [];
    const id = Number(req.params.id);
    const order = this.ordersService.findOne(id); // 404 if missing

    const isStaff = roles.includes('staff');
    const isOwner = order.customerId === user?.id;
    const isItsRestaurant =
      roles.includes('restaurant') && order.restaurantId === user?.restaurantId;
    const isItsCourier =
      roles.includes('courier') &&
      order.courierId !== undefined &&
      order.courierId === user?.id;

    // A stranger cannot tell the order exists.
    if (!(isStaff || isOwner || isItsRestaurant || isItsCourier)) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    // The restaurant and courier may read it, but not delete it (D2: visible, so 403).
    if (req.method !== 'GET' && !(isStaff || isOwner)) {
      throw new ForbiddenException('You cannot change this order');
    }

    req.order = order;
    return true;
  }
}
