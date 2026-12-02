import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.ts';

describe('loadConfig', () => {
  it('applies defaults and coerces PORT to a number', () => {
    const config = loadConfig({ INTERNAL_TOKEN: 'a-long-enough-token', PORT: '4000' });

    expect(config).toEqual({
      PORT: 4000,
      INTERNAL_TOKEN: 'a-long-enough-token',
      LOG_LEVEL: 'info',
      TIME_ZONE: 'America/Argentina/Buenos_Aires',
    });
  });

  it('accepts any IANA time zone', () => {
    const config = loadConfig({ INTERNAL_TOKEN: 'a-long-enough-token', TIME_ZONE: 'Europe/Madrid' });

    expect(config.TIME_ZONE).toBe('Europe/Madrid');
  });

  it('fails fast on an unknown time zone', () => {
    expect(() => loadConfig({ INTERNAL_TOKEN: 'a-long-enough-token', TIME_ZONE: 'Mars/Olympus' })).toThrow(
      /Invalid environment configuration/,
    );
  });

  it('fails fast when INTERNAL_TOKEN is missing', () => {
    expect(() => loadConfig({})).toThrow(/Invalid environment configuration/);
  });
});
