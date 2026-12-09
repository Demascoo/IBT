import { Injectable } from '@nestjs/common';
import { AiService, CompletionInput, CompletionResult } from './ai.types';

@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    // Simulate a slow network call (1 second)
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Read the user's message to return a fake category
    let category = 'OTHER';
    if (input.user.toLowerCase().includes('arrive'))
      category = 'DELIVERY_FAILURE';
    if (input.user.toLowerCase().includes('cold')) category = 'FOOD QUALITY';
    if (input.user.toLowerCase().includes('pay')) category = 'PAYMENT';

    const text = JSON.stringify({ category, urgency: 'HIGH' });

    return {
      text,
      promptTokens: 150, // Fake token count
      completionTokens: 20,
    };
  }
}
