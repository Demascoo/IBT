import { Module } from '@nestjs/common';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';
import { AI_SERVICE } from '../common/ai/ai.types';
import { FakeAiService } from '../common/ai/fake-ai.service';

@Module({
  controllers: [SupportController],
  providers: [
    SupportService,
    {
      provide: AI_SERVICE,
      useClass: FakeAiService, // 
    },
  ],
})
export class SupportModule {}
