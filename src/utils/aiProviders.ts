import type { AIProviderId, AISettings } from '../types';

export type ModelCapability = 'text' | 'photo' | 'audio';

export interface AIModelOption {
  id: string;
  label: string;
  capabilities: ModelCapability[];
}

export interface AIProviderPreset {
  id: AIProviderId;
  label: string;
  defaultModel: string;
  defaultPhotoModel?: string;
  defaultAudioModel?: string;
  models: string[];
  modelCatalog: AIModelOption[];
  defaultEndpoint: string;
  requiresKey: boolean;
}

export const AI_PROVIDER_PRESETS: AIProviderPreset[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultPhotoModel: 'gemini-2.5-flash',
    defaultAudioModel: 'gemini-2.5-flash',
    models: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite',
      'gemini-1.5-pro',
      'gemini-1.5-flash',
    ],
    modelCatalog: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', capabilities: ['text', 'photo', 'audio'] },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', capabilities: ['text', 'photo', 'audio'] },
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', capabilities: ['text', 'photo', 'audio'] },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', capabilities: ['text', 'photo', 'audio'] },
      { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite', capabilities: ['text', 'photo'] },
      { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro', capabilities: ['text', 'photo', 'audio'] },
      { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash', capabilities: ['text', 'photo', 'audio'] },
    ],
    defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta',
    requiresKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultPhotoModel: 'gpt-4o-mini',
    defaultAudioModel: 'whisper-1',
    models: [
      'gpt-4o-mini',
      'gpt-4o',
      'gpt-4.1',
      'gpt-4.1-mini',
      'gpt-4.1-nano',
      'o4-mini',
      'o3-mini',
      'gpt-4o-mini-audio-preview',
      'gpt-4o-audio-preview',
      'whisper-1',
    ],
    modelCatalog: [
      { id: 'gpt-4o-mini', label: 'GPT-4o mini', capabilities: ['text', 'photo'] },
      { id: 'gpt-4o', label: 'GPT-4o', capabilities: ['text', 'photo'] },
      { id: 'gpt-4.1', label: 'GPT-4.1', capabilities: ['text', 'photo'] },
      { id: 'gpt-4.1-mini', label: 'GPT-4.1 mini', capabilities: ['text', 'photo'] },
      { id: 'gpt-4.1-nano', label: 'GPT-4.1 nano', capabilities: ['text', 'photo'] },
      { id: 'o4-mini', label: 'o4-mini', capabilities: ['text', 'photo'] },
      { id: 'o3-mini', label: 'o3-mini', capabilities: ['text'] },
      { id: 'gpt-4o-mini-audio-preview', label: 'GPT-4o mini Audio', capabilities: ['text', 'audio'] },
      { id: 'gpt-4o-audio-preview', label: 'GPT-4o Audio', capabilities: ['text', 'audio'] },
      { id: 'whisper-1', label: 'Whisper v1', capabilities: ['audio'] },
    ],
    defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
    requiresKey: true,
  },
  {
    id: 'groq',
    label: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultPhotoModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
    defaultAudioModel: 'whisper-large-v3-turbo',
    models: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'qwen/qwen3-32b',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      'whisper-large-v3-turbo',
      'whisper-large-v3',
    ],
    modelCatalog: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B', capabilities: ['text'] },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant', capabilities: ['text'] },
      { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B', capabilities: ['text'] },
      { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B', capabilities: ['text', 'photo'] },
      { id: 'meta-llama/llama-4-maverick-17b-128e-instruct', label: 'Llama 4 Maverick 17B', capabilities: ['text', 'photo'] },
      { id: 'whisper-large-v3-turbo', label: 'Whisper Large v3 Turbo', capabilities: ['audio'] },
      { id: 'whisper-large-v3', label: 'Whisper Large v3', capabilities: ['audio'] },
    ],
    defaultEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
    requiresKey: true,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'google/gemini-2.5-flash',
    defaultPhotoModel: 'google/gemini-2.5-flash',
    defaultAudioModel: 'google/gemini-2.5-flash',
    models: [
      'google/gemini-2.5-flash',
      'google/gemini-2.5-pro',
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
      'anthropic/claude-sonnet-4',
      'anthropic/claude-3.5-haiku',
      'deepseek/deepseek-chat-v3',
      'meta-llama/llama-4-maverick',
      'qwen/qwen-2.5-vl-72b-instruct',
    ],
    modelCatalog: [
      { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash', capabilities: ['text', 'photo', 'audio'] },
      { id: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro', capabilities: ['text', 'photo', 'audio'] },
      { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini', capabilities: ['text', 'photo'] },
      { id: 'openai/gpt-4o', label: 'GPT-4o', capabilities: ['text', 'photo'] },
      { id: 'anthropic/claude-sonnet-4', label: 'Claude Sonnet 4', capabilities: ['text', 'photo'] },
      { id: 'anthropic/claude-3.5-haiku', label: 'Claude 3.5 Haiku', capabilities: ['text', 'photo'] },
      { id: 'deepseek/deepseek-chat-v3', label: 'DeepSeek V3', capabilities: ['text'] },
      { id: 'meta-llama/llama-4-maverick', label: 'Llama 4 Maverick', capabilities: ['text', 'photo'] },
      { id: 'qwen/qwen-2.5-vl-72b-instruct', label: 'Qwen 2.5 VL 72B', capabilities: ['text', 'photo'] },
    ],
    defaultEndpoint: 'https://openrouter.ai/api/v1/chat/completions',
    requiresKey: true,
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    modelCatalog: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat (V3)', capabilities: ['text'] },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', capabilities: ['text'] },
    ],
    defaultEndpoint: 'https://api.deepseek.com/chat/completions',
    requiresKey: true,
  },
  {
    id: 'custom',
    label: 'Custom API',
    defaultModel: 'gpt-4o-mini',
    models: [],
    modelCatalog: [],
    defaultEndpoint: 'https://api.openai.com/v1/chat/completions',
    requiresKey: true,
  },
];

export function getProviderPreset(id?: AIProviderId): AIProviderPreset {
  return AI_PROVIDER_PRESETS.find((p) => p.id === id) || AI_PROVIDER_PRESETS[0];
}

export function getModelsByCapability(preset: AIProviderPreset, cap: ModelCapability): AIModelOption[] {
  return preset.modelCatalog.filter((m) => m.capabilities.includes(cap));
}

export function formatModelCapabilities(caps: ModelCapability[]): string {
  return caps.map((c) => (c === 'text' ? 'Text' : c === 'photo' ? 'Photo' : 'Audio')).join(' · ');
}

export interface ResolvedProviderTarget {
  provider: AIProviderId;
  label: string;
  model: string;
  photoModel: string;
  audioModel: string;
  endpointUrl: string;
  apiKey: string;
  isBackup: boolean;
}

export function buildProviderChain(settings: AISettings): ResolvedProviderTarget[] {
  const chain: ResolvedProviderTarget[] = [];
  const primaryPreset = getProviderPreset(settings.provider);
  const primaryModel = (settings.model || primaryPreset.defaultModel).trim();
  const primaryTarget: ResolvedProviderTarget = {
    provider: primaryPreset.id,
    label: primaryPreset.label,
    model: primaryModel,
    photoModel: (settings.photoModel || primaryPreset.defaultPhotoModel || primaryModel).trim(),
    audioModel: (settings.audioModel || primaryPreset.defaultAudioModel || primaryModel).trim(),
    endpointUrl: (settings.endpointUrl || primaryPreset.defaultEndpoint).trim(),
    apiKey: (settings.apiKey || '').trim(),
    isBackup: false,
  };
  if (primaryTarget.apiKey) {
    chain.push(primaryTarget);
  }

  if (settings.backupEnabled && settings.backupProvider) {
    const backupPreset = getProviderPreset(settings.backupProvider);
    const backupModel = (settings.backupModel || backupPreset.defaultModel).trim();
    const backupTarget: ResolvedProviderTarget = {
      provider: backupPreset.id,
      label: backupPreset.label,
      model: backupModel,
      photoModel: (settings.backupPhotoModel || backupPreset.defaultPhotoModel || backupModel).trim(),
      audioModel: (settings.backupAudioModel || backupPreset.defaultAudioModel || backupModel).trim(),
      endpointUrl: (settings.backupEndpointUrl || backupPreset.defaultEndpoint).trim(),
      apiKey: (settings.backupApiKey || '').trim(),
      isBackup: true,
    };
    const isDuplicate =
      backupTarget.provider === primaryTarget.provider &&
      backupTarget.model === primaryTarget.model &&
      backupTarget.endpointUrl === primaryTarget.endpointUrl &&
      backupTarget.apiKey === primaryTarget.apiKey;
    if (!isDuplicate && backupTarget.apiKey) {
      chain.push(backupTarget);
    }
  }

  return chain;
}
