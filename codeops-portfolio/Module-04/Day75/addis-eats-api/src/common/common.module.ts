import { Module, Global } from '@nestjs/common';
import { MAILER } from './mail/mailer.interface';
import { ConsoleMailerService } from './mail/console-mailer.service';
import { AI_SERVICE } from './ai/ai.types';
import { FakeAiService } from './ai/fake-ai.service';

@Global() // <--- This makes it available everywhere
@Module({
  providers: [
    { provide: MAILER, useClass: ConsoleMailerService },
    { provide: AI_SERVICE, useClass: FakeAiService },
  ],
  exports: [MAILER, AI_SERVICE], // <--- Export them so other modules can use them
})
export class CommonModule {}
