import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import type { Order } from './order.types';
import type { User } from '../users/user.types';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(@InjectQueue('email') private readonly emailQueue: Queue) {}

  async sendOrderConfirmation(
    order: Order,
    user: User,
    simulateFail = false,
    simulateDuplicate = false,
  ) {
    const jobId = simulateDuplicate
      ? `order-${order.id}-static`
      : `order-${order.id}-${Date.now()}`;

    await this.emailQueue.add(
      'order-confirmation',
      {
        orderId: order.id,
        userEmail: user.email,
        customerName: order.customer,
        totalSantim: order.totalSantim,
        area: order.area,
        failAlways: simulateFail,
      },
      {
        jobId,
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
      },
    );

    this.logger.log(`Queued email for order #${order.id}`);
  }
}
