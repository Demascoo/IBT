import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Order, OrderLine, OrderStatus } from './order.types';
import type { OrderRepository } from './order.repository';
import { ORDER_REPOSITORY } from './order.repository';
import { FindOrdersQueryDto } from './dto/find-orders-query.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import type { Page } from '../shared/page.types';
import type { User } from '../users/user.types';
import type { Dish } from '../dishes/dish.types';
import { NotificationsService } from './notifications.service';
import { DishesService } from '../dishes/dishes.service';
import { TRANSITIONS } from './transitions';
import {
  ORDER_PLACED,
  ORDER_STATUS_CHANGED,
  type OrderPlaced,
  type OrderStatusChanged,
} from './order.events';

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly repo: OrderRepository,
    private readonly notifications: NotificationsService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dishesService: DishesService,
  ) {}

  findAll(query: FindOrdersQueryDto, user: User): Page<Order> {
    let rows = this.repo.all();
    if (user.roles.includes('staff')) {
      // staff see every order
    } else if (user.roles.includes('restaurant')) {
      rows = rows.filter((o) => o.restaurantId === user.restaurantId);
    } else if (user.roles.includes('courier')) {
      rows = rows.filter((o) => o.courierId === user.id);
    } else {
      rows = rows.filter((o) => o.customerId === user.id);
    }
    if (query.status) rows = rows.filter((o) => o.status === query.status);
    if (query.area) rows = rows.filter((o) => o.area === query.area);

    rows = [...rows].sort((a, b) => {
      const valA = a[query.sort as keyof Order];
      const valB = b[query.sort as keyof Order];
      if (typeof valA === 'string' && typeof valB === 'string')
        return valA.localeCompare(valB);
      if (typeof valA === 'number' && typeof valB === 'number')
        return valA - valB;
      return 0;
    });

    const total = rows.length;
    const items = rows.slice(query.offset, query.offset + query.limit);
    return { items, total, limit: query.limit, offset: query.offset };
  }

  findOne(id: number): Order {
    const order = this.repo.byId(id);
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  async create(dto: CreateOrderDto, user: User): Promise<Order> {
    const dishes: Dish[] = dto.lines.map((l) =>
      this.dishesService.findOne(l.dishId),
    );

    const restaurantIds = new Set(dishes.map((d) => d.restaurantId));
    if (restaurantIds.size !== 1) {
      throw new BadRequestException(
        'All dishes in an order must come from one restaurant',
      );
    }

    const lines: OrderLine[] = dto.lines.map((l, i) => ({
      dishId: l.dishId,
      name: dishes[i].name,
      quantity: l.quantity,
      unitPriceSantim: dishes[i].priceSantim,
    }));

    const totalSantim = lines.reduce(
      (sum, l) => sum + l.unitPriceSantim * l.quantity,
      0,
    );

    const nextId = Math.max(0, ...this.repo.all().map((o) => o.id)) + 1;
    const newOrder: Order = {
      id: nextId,
      customerId: user.id,
      restaurantId: [...restaurantIds][0],
      customer: dto.customer,
      area: dto.area,
      phone: dto.phone,
      lines,
      totalSantim,
      status: 'PENDING',
    };

    const saved = this.repo.save(newOrder);
    this.notifications.sendOrderConfirmation(saved, user);

    const event: OrderPlaced = {
      orderId: saved.id,
      restaurantId: saved.restaurantId,
      customerId: saved.customerId,
      totalSantim: saved.totalSantim,
    };
    this.eventEmitter.emit(ORDER_PLACED, event);
    return saved;
  }

  updateStatus(id: number, status: OrderStatus, user: User): Order {
    const order = this.findOne(id); // 404 if missing

    const edge = TRANSITIONS[order.status].find((t) => t.to === status);
    if (!edge) {
      throw new ConflictException(`Cannot move ${order.status} to ${status}`);
    }

    const isStaff = user.roles.includes('staff');
    const isCourier = !isStaff && user.roles.includes('courier');

    if (!isStaff) {
      if (!edge.roles.some((r) => user.roles.includes(r))) {
        throw new ForbiddenException(
          `Your role cannot move ${order.status} to ${status}`,
        );
      }
      const actsAsRestaurant =
        edge.roles.includes('restaurant') && user.roles.includes('restaurant');
      if (actsAsRestaurant && user.restaurantId !== order.restaurantId) {
        throw new NotFoundException(`Order ${id} not found`);
      }
      // A courier may collect any PREPARING order, but only deliver one they collected.
      if (isCourier && status !== 'ON_THE_WAY' && order.courierId !== user.id) {
        throw new NotFoundException(`Order ${id} not found`);
      }
    }

    const from = order.status;
    order.status = status;
    if (isCourier && status === 'ON_THE_WAY') order.courierId = user.id;

    const updated = this.repo.save(order);
    const event: OrderStatusChanged = {
      orderId: updated.id,
      from,
      to: updated.status,
      customerId: updated.customerId,
      restaurantId: updated.restaurantId,
      courierId: updated.courierId,
    };
    this.eventEmitter.emit(ORDER_STATUS_CHANGED, event);
    return updated;
  }

  cancel(id: number): void {
    const order = this.repo.byId(id);
    if (!order) return;
    this.repo.delete(id);
  }
}
