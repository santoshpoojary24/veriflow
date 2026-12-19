import { describe, expect, it } from 'vitest';
import {
  generateApiKey,
  hashApiKey,
  hasScope,
  isValidApiKeyFormat,
} from '@/lib/apikey';

describe('API Key Engine', () => {
  it('generates high-entropy test and live keys with valid prefixes', () => {
    const testKey = generateApiKey('test');
    const liveKey = generateApiKey('live');

    expect(testKey.plaintext.startsWith('vk_test_')).toBe(true);
    expect(liveKey.plaintext.startsWith('vk_live_')).toBe(true);
    expect(isValidApiKeyFormat(testKey.plaintext)).toBe(true);
    expect(isValidApiKeyFormat(liveKey.plaintext)).toBe(true);
    expect(testKey.keyPrefix).toBe(testKey.plaintext.slice(0, 12));
    expect(testKey.keyHash).toBe(hashApiKey(testKey.plaintext));
    expect(testKey.keyHash).not.toBe(testKey.plaintext);
  });

  it('rejects malformed keys', () => {
    expect(isValidApiKeyFormat('invalid_key')).toBe(false);
    expect(isValidApiKeyFormat('vk_live_short')).toBe(false);
  });

  it('validates API key scopes', () => {
    expect(hasScope(['otp:generate', 'otp:verify'], 'otp:generate')).toBe(true);
    expect(hasScope(['otp:verify'], 'otp:generate')).toBe(false);
  });
});
