import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { EmailProcessor } from './email.processor';
import { TriageProcessor } from './triage.processor'; 
import { SweepScheduler } from './sweep.scheduler';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.registerQueue({ name: 'email' }, { name: 'triage' }),
  ],
  providers: [
    EmailProcessor,
    TriageProcessor, 
    SweepScheduler,
  ],
  exports: [BullModule],
})
export class JobsModule {}
