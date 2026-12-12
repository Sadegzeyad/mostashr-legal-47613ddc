export const KEY_PROVIDERS = ['gemini','openrouter','groq','xai','anthropic','openai','deepseek','lovable'] as const;
export type KeyProvider = typeof KEY_PROVIDERS[number];
export interface ProviderModel { id: string; images: boolean | null; search: boolean | null }
export function inferKeyProviders(key: string): KeyProvider[] {
  if (key.startsWith('AIza')) return ['gemini'];
  if (key.startsWith('sk-or-')) return ['openrouter'];
  if (key.startsWith('gsk_')) return ['groq'];
  if (key.startsWith('xai-')) return ['xai'];
  if (key.startsWith('sk-ant-')) return ['anthropic'];
  if (key.startsWith('sk-')) return ['openai','deepseek','lovable'];
  throw new Error('بادئة المفتاح غير معروفة؛ أدخل مفتاح API صالحاً.');
}
export const PROVIDER_BASES: Record<KeyProvider,string> = {
  gemini:'https://generativelanguage.googleapis.com/v1beta', openrouter:'https://openrouter.ai/api/v1',
  groq:'https://api.groq.com/openai/v1', xai:'https://api.x.ai/v1', anthropic:'https://api.anthropic.com/v1',
  openai:'https://api.openai.com/v1', deepseek:'https://api.deepseek.com/v1', lovable:'https://ai.gateway.lovable.dev/v1',
};
