import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { MailerService } from '../common/mail/mailer.interface'; // <--- Added 'type'
import { MAILER } from '../common/mail/mailer.interface';

@Processor('email')
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);
  private readonly processedJobs = new Set<string>();

  constructor(@Inject(MAILER) private readonly mailer: MailerService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const data = job.data;

    if (this.processedJobs.has(job.id!)) {
      this.logger.log(
        `[Idempotency] Job ${job.id} already processed. Skipping.`,
      );
      return;
    }

    this.logger.log(
      `[Worker] Started Job ${job.id} for order #${data.orderId}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (data.failAlways) {
      throw new Error('Simulated SMTP Outage');
    }

    await this.mailer.send({
      to: data.userEmail,
      subject: `Your order #${data.orderId} is confirmed`,
      html: `<h1>Hello ${data.customerName}</h1>`,
      text: `Hello ${data.customerName}`,
    });

    this.processedJobs.add(job.id!);
    this.logger.log(`[Worker] Completed Job ${job.id} (Sent email)`);
  }
}
