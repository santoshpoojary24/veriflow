// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  GUIDE_STEPS,
  getGuideStorageKey,
  hasCompletedGuide,
  markGuideCompleted,
} from '@/components/onboarding/OneTimeGuide';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('One-Time Onboarding Guide', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('defines 5 sequential steps pointing to valid dashboard routes', () => {
    expect(GUIDE_STEPS).toHaveLength(5);
    for (const step of GUIDE_STEPS) {
      expect(step.title.length).toBeGreaterThan(5);
      expect(step.actionHref.startsWith('/dashboard')).toBe(true);
      expect(step.highlights.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('tracks one-time completion per user id in localStorage', () => {
    const userA = 'user-a-uuid';
    const userB = 'user-b-uuid';

    expect(hasCompletedGuide(userA)).toBe(false);
    expect(hasCompletedGuide(userB)).toBe(false);

    markGuideCompleted(userA);

    expect(window.localStorage.getItem(getGuideStorageKey(userA))).toBe('1');
    expect(hasCompletedGuide(userA)).toBe(true);
    expect(hasCompletedGuide(userB)).toBe(false);
  });
});
