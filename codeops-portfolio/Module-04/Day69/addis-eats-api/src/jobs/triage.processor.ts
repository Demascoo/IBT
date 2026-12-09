import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { AiService } from '../common/ai/ai.types';
import { AI_SERVICE } from '../common/ai/ai.types';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

@Processor('triage')
export class TriageProcessor extends WorkerHost {
  private readonly logger = new Logger(TriageProcessor.name);

  constructor(@Inject(AI_SERVICE) private readonly ai: AiService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const { text } = job.data;
    this.logger.log(`Triage job started for: "${text}"`);

    const promptPath = path.join(
      process.cwd(),
      'src',
      'common',
      'ai',
      'prompts',
      'triage.system.md',
    );
    const systemPrompt = await fs.readFile(promptPath, 'utf-8');

    const started = Date.now();
    const result = await this.ai.complete({
      system: systemPrompt,
      user: text,
      maxTokens: 50,
      temperature: 0,
    });

    this.logger.log(
      `AI Call took ${Date.now() - started}ms. Tokens: ${result.promptTokens} in / ${result.completionTokens} out`,
    );
    this.logger.log(`Triage result: ${result.text}`);
  }
}
