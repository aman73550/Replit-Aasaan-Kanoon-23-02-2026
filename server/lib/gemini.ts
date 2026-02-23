import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.AI_INTEGRATIONS_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
const baseUrl = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;

if (!apiKey) {
  console.warn("[gemini] No API key found. Set AI_INTEGRATIONS_GEMINI_API_KEY or GEMINI_API_KEY.");
}

const clientOptions: ConstructorParameters<typeof GoogleGenAI>[0] = { apiKey };
if (baseUrl) {
  clientOptions.httpOptions = { apiVersion: "", baseUrl };
}

export const gemini = new GoogleGenAI(clientOptions);

export const DEFAULT_MODEL = "gemini-2.5-flash";

export async function generateText(
  prompt: string,
  options?: { model?: string; systemInstruction?: string; maxTokens?: number }
): Promise<string> {
  const model = options?.model || DEFAULT_MODEL;
  try {
    const config: Record<string, unknown> = {};
    if (options?.maxTokens) config.maxOutputTokens = options.maxTokens;
    if (options?.systemInstruction) config.systemInstruction = options.systemInstruction;

    const response = await gemini.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: Object.keys(config).length > 0 ? config : undefined,
    });

    const text = response.text || '';
    if (!text) {
      console.error(`[gemini] Empty response from model ${model}`);
    }
    return text;
  } catch (error: any) {
    console.error(`[gemini] generateText failed (model=${model}):`, error?.message || error);
    throw error;
  }
}

export async function generateTextWithHistory(
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  options?: { model?: string; systemInstruction?: string; maxTokens?: number }
): Promise<string> {
  const model = options?.model || DEFAULT_MODEL;
  try {
    const config: Record<string, unknown> = {};
    if (options?.maxTokens) config.maxOutputTokens = options.maxTokens;
    if (options?.systemInstruction) config.systemInstruction = options.systemInstruction;

    const response = await gemini.models.generateContent({
      model,
      contents,
      config: Object.keys(config).length > 0 ? config : undefined,
    });

    return response.text || '';
  } catch (error: any) {
    console.error(`[gemini] generateTextWithHistory failed (model=${model}):`, error?.message || error);
    throw error;
  }
}

export async function generateTextStream(
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  options?: { model?: string; systemInstruction?: string; maxTokens?: number }
) {
  const model = options?.model || DEFAULT_MODEL;
  try {
    const config: Record<string, unknown> = {};
    if (options?.maxTokens) config.maxOutputTokens = options.maxTokens;
    if (options?.systemInstruction) config.systemInstruction = options.systemInstruction;

    return await gemini.models.generateContentStream({
      model,
      contents,
      config: Object.keys(config).length > 0 ? config : undefined,
    });
  } catch (error: any) {
    console.error(`[gemini] generateTextStream failed (model=${model}):`, error?.message || error);
    throw error;
  }
}
