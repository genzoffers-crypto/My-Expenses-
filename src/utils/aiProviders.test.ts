import assert from 'node:assert/strict';
import test from 'node:test';
import type { AISettings } from '../types';
import {
  AI_PROVIDER_PRESETS,
  buildProviderChain,
  getModelsByCapability,
  getProviderPreset,
} from './aiProviders';

const baseAI: AISettings = {
  enabled: true,
  provider: 'gemini',
  apiKey: 'gm-test-key',
  endpointUrl: 'https://generativelanguage.googleapis.com/v1beta',
  model: 'gemini-2.5-flash',
  photoModel: 'gemini-2.5-flash',
  audioModel: 'gemini-2.5-flash',
  autoAccept: false,
  autoAcceptVoice: false,
  autoAcceptCamera: false,
  autoAcceptUpload: false,
  backupEnabled: false,
  backupProvider: 'openai',
  backupModel: 'gpt-4o-mini',
  backupApiKey: '',
  backupEndpointUrl: 'https://api.openai.com/v1/chat/completions',
};

test('AI provider presets expose all 6 supported providers requiring user keys', () => {
  const ids = AI_PROVIDER_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ['gemini', 'openai', 'groq', 'openrouter', 'deepseek', 'custom']);
  for (const preset of AI_PROVIDER_PRESETS) {
    assert.equal(preset.requiresKey, true);
  }
});

test('Gemini, OpenAI, Groq, and OpenRouter expose text, photo, and audio models', () => {
  for (const id of ['gemini', 'openai', 'groq', 'openrouter'] as const) {
    const preset = getProviderPreset(id);
    assert.ok(getModelsByCapability(preset, 'text').length >= 2, `${id} should list text models`);
    assert.ok(getModelsByCapability(preset, 'photo').length >= 1, `${id} should list photo models`);
    assert.ok(getModelsByCapability(preset, 'audio').length >= 1, `${id} should list audio models`);
  }
});

test('buildProviderChain returns empty when user has not entered any API key', () => {
  const chain = buildProviderChain({ ...baseAI, apiKey: '' });
  assert.equal(chain.length, 0);
});

test('buildProviderChain returns primary gemini only when backup disabled', () => {
  const chain = buildProviderChain(baseAI);
  assert.equal(chain.length, 1);
  assert.equal(chain[0].provider, 'gemini');
  assert.equal(chain[0].isBackup, false);
});

test('buildProviderChain appends backup when configured with key', () => {
  const chain = buildProviderChain({
    ...baseAI,
    backupEnabled: true,
    backupProvider: 'groq',
    backupModel: 'llama-3.3-70b-versatile',
    backupApiKey: 'test-key-123',
    backupEndpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
  });
  assert.equal(chain.length, 2);
  assert.equal(chain[0].provider, 'gemini');
  assert.equal(chain[1].provider, 'groq');
  assert.equal(chain[1].isBackup, true);
});

test('buildProviderChain skips backup missing API key and deduplicates identical targets', () => {
  const noKey = buildProviderChain({
    ...baseAI,
    backupEnabled: true,
    backupProvider: 'openai',
    backupApiKey: '',
  });
  assert.equal(noKey.length, 1);

  const dup = buildProviderChain({
    ...baseAI,
    backupEnabled: true,
    backupProvider: 'gemini',
    backupModel: 'gemini-2.5-flash',
    backupApiKey: 'gm-test-key',
    backupEndpointUrl: 'https://generativelanguage.googleapis.com/v1beta',
  });
  assert.equal(dup.length, 1);
});

test('buildProviderChain falls back to Gemini backup when primary key is missing', () => {
  const chain = buildProviderChain({
    ...baseAI,
    provider: 'openai',
    apiKey: '',
    endpointUrl: 'https://api.openai.com/v1/chat/completions',
    backupEnabled: true,
    backupProvider: 'gemini',
    backupModel: 'gemini-2.5-flash',
    backupApiKey: 'gm-backup-key',
    backupEndpointUrl: 'https://generativelanguage.googleapis.com/v1beta',
  });
  assert.equal(chain.length, 1);
  assert.equal(chain[0].provider, 'gemini');
  assert.equal(chain[0].isBackup, true);
});
