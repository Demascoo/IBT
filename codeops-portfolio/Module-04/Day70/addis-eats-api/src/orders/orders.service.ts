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
    if (user.roles.includes('staff') || user.roles.includes('courier')) {
      // staff and couriers see every order (courier assignment is an open divergence)
    } else if (user.roles.includes('restaurant')) {
      rows = rows.filter((o) => o.restaurantId === user.restaurantId);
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
    // A missing dish is a 404 from DishesService.findOne.
    const dishes: Dish[] = dto.lines.map((l) =>
      this.dishesService.findOne(l.dishId),
    );

    // Invariant: all dishes belong to one restaurant.
    const restaurantIds = new Set(dishes.map((d) => d.restaurantId));
    if (restaurantIds.size !== 1) {
      throw new BadRequestException(
        'All dishes in an order must come from one restaurant',
      );
    }

    // Invariant: the price is captured now, so later dish edits never change this order.
    const lines: OrderLine[] = dto.lines.map((l, i) => ({
      dishId: l.dishId,
      name: dishes[i].name,
      quantity: l.quantity,
      unitPriceSantim: dishes[i].priceSantim,
    }));

    // Invariant: the total is computed here. The client's totalSantim is ignored.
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

    const savedOrder = this.repo.save(newOrder);
    this.notifications.sendOrderConfirmation(savedOrder, user);
    this.eventEmitter.emit('order.status_changed', savedOrder);
    return savedOrder;
  }

  updateStatus(id: number, status: OrderStatus, user: User): Order {
    const order = this.findOne(id); // 404 if missing

    const edge = TRANSITIONS[order.status].find((t) => t.to === status);
    if (!edge) {
      throw new ConflictException(`Cannot move ${order.status} to ${status}`);
    }

    // Staff may perform any transition that exists in the table, never one outside it.
    if (!user.roles.includes('staff')) {
      if (!edge.roles.some((r) => user.roles.includes(r))) {
        throw new ForbiddenException(
          `Your role cannot move ${order.status} to ${status}`,
        );
      }
      // A restaurant account can only act on its own restaurant's orders.
      const actsAsRestaurant =
        edge.roles.includes('restaurant') && user.roles.includes('restaurant');
      if (actsAsRestaurant && user.restaurantId !== order.restaurantId) {
        throw new NotFoundException(`Order ${id} not found`);
      }
    }

    order.status = status;
    const updated = this.repo.save(order);
    this.eventEmitter.emit('order.status_changed', updated);
    return updated;
  }

  cancel(id: number): void {
    const order = this.repo.byId(id);
    if (!order) return;
    this.repo.delete(id);
  }
}
