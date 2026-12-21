import { describe, expect, it } from 'vitest';
import { getBootstrapStatus } from '../src/bootstrap.js';

describe('bootstrap', () => {
  it('returns ok status', () => {
    expect(getBootstrapStatus()).toEqual({ status: 'ok' });
  });
});
