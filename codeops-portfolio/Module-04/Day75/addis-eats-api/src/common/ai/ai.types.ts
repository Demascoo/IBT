export interface CompletionInput {
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
}

export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

export const AI_SERVICE = 'AI_SERVICE';

export interface AiService {
  complete(input: CompletionInput): Promise<CompletionResult>;
}
