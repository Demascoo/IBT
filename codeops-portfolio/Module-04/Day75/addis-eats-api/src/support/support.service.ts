import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class SupportService {
  constructor(@InjectQueue('triage') private readonly triageQueue: Queue) {}

  async queueTriage(text: string) {
    await this.triageQueue.add('classify', { text });
    return { message: 'Message queued for triage' };
  }
}
