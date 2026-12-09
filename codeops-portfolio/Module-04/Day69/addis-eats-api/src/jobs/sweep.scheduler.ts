import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class SweepScheduler {
  private readonly logger = new Logger(SweepScheduler.name);

  constructor(@InjectQueue('email') private readonly sweepQueue: Queue) {}

  // Runs at 2:00 AM every Sunday (Change to '*/10 * * * * *' to test every 10 seconds)
  @Cron('0 2 * * 0')
  async handleCron() {
    this.logger.log('Cron triggered: Enqueueing orphan sweep job.');

    await this.sweepQueue.add(
      'sweep-orphans',
      {
        task: 'delete-orphaned-images',
      },
      {
        jobId: `sweep-${new Date().toISOString().split('T')[0]}`,
      },
    );
  }
}
