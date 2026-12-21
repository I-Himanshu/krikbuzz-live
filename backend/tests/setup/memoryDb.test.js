import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startMemoryDb, stopMemoryDb } from './memoryDb.js';

describe('memoryDb test helper', () => {
  beforeAll(async () => {
    await startMemoryDb();
  });

  afterAll(async () => {
    await stopMemoryDb();
  });

  it('connects mongoose to an in-memory MongoDB instance', () => {
    expect(mongoose.connection.readyState).toBe(1);
  });
});
