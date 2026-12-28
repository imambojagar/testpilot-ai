import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';

import { GoogleGenAI } from '@google/genai';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Gemini API key is not configured.',
      );
    }

    return new GoogleGenAI({ apiKey });
  }

  async testConnection() {
    const model =
      process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    try {
      const ai = this.getClient();

      const response = await ai.models.generateContent({
        model,
        contents:
          'You are TestPilot AI. Reply with: Gemini connection successful.',
        config: {
          temperature: 0.2,
          maxOutputTokens: 100,
        },
      });

      return {
        success: true,
        provider: 'Google Gemini',
        model,
        message: response.text,
      };
    } catch (error) {
      this.logger.error(
        'Gemini connection failed',
        error instanceof Error ? error.stack : String(error),
      );

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Gemini API request failed. Check backend logs.',
      );
    }
  }
}