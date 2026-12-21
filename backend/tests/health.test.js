import request from 'supertest';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AppError } from '../src/utils/AppError.js';
import { validate } from '../src/middleware/validate.js';

function buildTestApp() {
  return createApp({
    corsOrigin: 'http://localhost:5173',
    registerRoutes(app) {
      app.get('/api/test/app-error', () => {
        throw new AppError(403, 'Forbidden test', 'FORBIDDEN');
      });
      app.post(
        '/api/test/validate',
        validate({ body: z.object({ name: z.string().min(2) }) }),
        (req, res) => {
          res.json({ ok: true, name: req.body.name });
        },
      );
      app.get('/api/test/dup', (_req, _res, next) => {
        const err = new Error('dup');
        err.code = 11000;
        next(err);
      });
    },
  });
}

describe('Core app, health, errors, and Swagger (T04)', () => {
  const app = buildTestApp();

  it('GET /api/health returns exact { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/docs.json returns OpenAPI 3.0 spec including /api/health', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths).toHaveProperty('/api/health');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('maps AppError, Zod validation errors, and duplicate keys consistently', async () => {
    const errRes = await request(app).get('/api/test/app-error');
    expect(errRes.status).toBe(403);
    expect(errRes.body).toEqual({ error: 'Forbidden test', code: 'FORBIDDEN' });

    const valRes = await request(app).post('/api/test/validate').send({ name: 'a' });
    expect(valRes.status).toBe(400);
    expect(valRes.body.code).toBe('VALIDATION_ERROR');

    const dupRes = await request(app).get('/api/test/dup');
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_KEY');
  });
});
