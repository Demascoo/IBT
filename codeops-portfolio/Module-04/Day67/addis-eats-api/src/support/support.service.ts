import { Injectable, Inject, Logger } from '@nestjs/common';
import type { AiService } from '../common/ai/ai.types'; 
import { AI_SERVICE } from '../common/ai/ai.types';
import { TriageResponseDto } from './dto/triage-response.dto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

@Injectable()
export class SupportService {
  private readonly logger = new Logger(SupportService.name);

  constructor(@Inject(AI_SERVICE) private readonly ai: AiService) {}

  async triageMessage(text: string) {
    // 1. Load the prompt from the file (Prompts as Code)
    const promptPath = path.join(
      process.cwd(),
      'src',
      'common',
      'ai',
      'prompts',
      'triage.system.md',
    );
    const systemPrompt = await fs.readFile(promptPath, 'utf-8');

    // 2. Call the AI (with a timeout/budget)
    const started = Date.now();
    const result = await this.ai.complete({
      system: systemPrompt,
      user: text,
      maxTokens: 50,
      temperature: 0,
    });

    // 3. Log the tokens and latency (Never log the message!)
    this.logger.log(
      `AI Call took ${Date.now() - started}ms. Tokens: ${result.promptTokens} in / ${result.completionTokens} out`,
    );

    // 4. Parse and validate the output (It is untrusted input)
    let parsedData: any;
    try {
      parsedData = JSON.parse(result.text);
    } catch (e) {
      this.logger.error('AI returned invalid JSON');
      throw new Error('AI returned invalid JSON');
    }

    // 5. Validate the shape manually or using class-validator's plainToInstance
    // (For simplicity, we just check if the properties exist)
    if (!parsedData.category || !parsedData.urgency) {
      throw new Error('AI returned incorrect shape');
    }

    return parsedData as TriageResponseDto;
  }
}
