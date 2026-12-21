export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Krikbuzz Live API',
    version: '0.1.0',
    description:
      'Simulated real-time cricket match centre API. All deliveries are simulated and labelled as simulated.',
  },
  servers: [{ url: '/', description: 'Current host' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          code: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { status: { type: 'string', example: 'ok' } },
                  required: ['status'],
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/signup': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new fan account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password', 'name'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  name: { type: 'string', minLength: 2 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Returns { token, user } and sets HttpOnly refresh cookie' },
          400: { description: 'Validation error' },
          409: { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue access + refresh tokens',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Returns { token, user } and sets HttpOnly refresh cookie' },
          401: { description: 'Invalid credentials' },
          403: { description: 'Account restricted or banned' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh cookie and issue a new access token (with reuse detection)',
        responses: {
          200: { description: 'Returns rotated { token, user }' },
          401: { description: 'Missing, expired, invalid, or reused refresh token' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke current refresh session and clear cookie',
        responses: { 200: { description: 'Logged out' } },
      },
    },
    '/api/auth/logout-all': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke all active sessions for the current user',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'All sessions revoked' } },
      },
    },
    '/api/auth/sessions': {
      get: {
        tags: ['Auth'],
        summary: 'List active sessions for the current user',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'List of active sessions' } },
      },
    },
    '/api/auth/sessions/{sessionId}': {
      delete: {
        tags: ['Auth'],
        summary: 'Revoke a single active session owned by the current user',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Session revoked' },
          404: { description: 'Session not found' },
        },
      },
    },
    '/api/me': {
      get: {
        tags: ['Profile'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Returns { user }' },
          401: { description: 'Unauthorized' },
        },
      },
      patch: {
        tags: ['Profile'],
        summary: 'Update authenticated user profile fields',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Updated { user }' },
          400: { description: 'Validation error' },
          409: { description: 'Username already taken' },
        },
      },
    },
    '/api/admin/users/{id}/role': {
      patch: {
        tags: ['Admin'],
        summary: 'Promote or change a user role (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Updated { user }' },
          403: { description: 'Admin role required' },
          404: { description: 'User not found' },
        },
      },
    },
    '/api/matches': {
      get: {
        tags: ['Matches'],
        summary: 'List active matches with optional status, format, tournament filters',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'format', in: 'query', schema: { type: 'string' } },
          { name: 'tournament', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Array of matches' } },
      },
    },
    '/api/matches/{id}': {
      get: {
        tags: ['Matches'],
        summary: 'Get full match detail by ObjectId or slug (e.g. demo)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Match detail' }, 404: { description: 'Not found' } },
      },
    },
    '/api/matches/{id}/balls': {
      get: {
        tags: ['Matches'],
        summary: 'Get balls with seq > since in ascending order',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'since', in: 'query', schema: { type: 'integer', default: 0 } },
        ],
        responses: {
          200: { description: 'Returns { balls: [...] }' },
          404: { description: 'Match not found' },
        },
      },
    },
    '/api/matches/{id}/scorecard': {
      get: {
        tags: ['Matches'],
        summary: 'Get scoreboard snapshot and innings breakdown',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Scorecard' }, 404: { description: 'Not found' } },
      },
    },
    '/api/matches/{id}/simulate': {
      post: {
        tags: ['Simulator'],
        summary: 'Control match simulator (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['action'],
                properties: {
                  action: {
                    type: 'string',
                    enum: [
                      'start',
                      'pause',
                      'resume',
                      'speed',
                      'boundary',
                      'wicket',
                      'extras',
                      'change_innings',
                      'reset',
                      'edit_state',
                    ],
                  },
                  intervalMs: { type: 'integer', minimum: 250, maximum: 30000 },
                  state: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Updated simulator state' },
          400: { description: 'Invalid action or input' },
          401: { description: 'Unauthorized' },
          403: { description: 'Admin role required' },
        },
      },
    },
    '/api/matches/{id}/predictions': {
      post: {
        tags: ['Predictions'],
        summary: 'Create or replace over runs prediction (locked once over starts)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['innings', 'over', 'bucket'],
                properties: {
                  innings: { type: 'integer', minimum: 1 },
                  over: { type: 'integer', minimum: 0 },
                  bucket: { type: 'string', enum: ['0-5', '6-10', '11+'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Saved prediction' },
          400: { description: 'Invalid input' },
          401: { description: 'Unauthorized' },
          409: { description: 'Over already started (locked)' },
        },
      },
    },
  },
};
