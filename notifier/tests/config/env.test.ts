import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.ts';

describe('loadConfig', () => {
  it('applies defaults and coerces PORT to a number', () => {
    const config = loadConfig({ INTERNAL_TOKEN: 'a-long-enough-token', PORT: '4000' });

    expect(config).toEqual({ PORT: 4000, INTERNAL_TOKEN: 'a-long-enough-token', LOG_LEVEL: 'info' });
  });

  it('fails fast when INTERNAL_TOKEN is missing', () => {
    expect(() => loadConfig({})).toThrow(/Invalid environment configuration/);
  });
});
