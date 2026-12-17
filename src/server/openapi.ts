export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CampusCause Student Crowdfunding API',
    version: '1.0.0',
    description:
      'REST API for CampusCause — student campaign creation, administrator verification, Razorpay test payment processing, transparency updates, and donor receipts.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT / Firebase ID Token',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'API health status', responses: { '200': { description: 'OK' } } },
    },
    '/auth/register': {
      post: { summary: 'Register student or donor account', responses: { '201': { description: 'Created' } } },
    },
    '/auth/login': {
      post: { summary: 'Login with email and password', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/google': {
      post: { summary: 'Sync Google Firebase Auth session', responses: { '200': { description: 'Synced' } } },
    },
    '/auth/verify-email': {
      post: { summary: 'Verify email token', responses: { '200': { description: 'Verified' } } },
    },
    '/auth/forgot-password': {
      post: { summary: 'Request password reset token', responses: { '200': { description: 'Token issued' } } },
    },
    '/auth/reset-password': {
      post: { summary: 'Reset password using token', responses: { '200': { description: 'Updated' } } },
    },
    '/campaigns': {
      get: {
        summary: 'List and filter active campaigns with pagination',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'institution', in: 'query', schema: { type: 'string' } },
          { name: 'location', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'most_supported', 'ending_soon'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Campaign list' } },
      },
      post: {
        summary: 'Create student campaign (Draft or Submit for Verification)',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Campaign created' } },
      },
    },
    '/campaigns/{slugOrId}': {
      get: { summary: 'Get full campaign details, milestones, updates, supporters', responses: { '200': { description: 'Campaign details' } } },
    },
    '/payments/create-order': {
      post: { summary: 'Create Razorpay Test Mode order for a donation', responses: { '201': { description: 'Order created' } } },
    },
    '/payments/verify': {
      post: { summary: 'Verify Razorpay payment signature server-side and issue receipt', responses: { '200': { description: 'Verified' } } },
    },
    '/payments/webhook': {
      post: { summary: 'Verify Razorpay webhook HMAC signature', responses: { '200': { description: 'Processed' } } },
    },
    '/admin/overview': {
      get: {
        summary: 'Administrator statistics, verification queue, reports, and audit logs',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Admin overview' } },
      },
    },
    '/ai/improve-description': {
      post: {
        summary: 'AI-assisted editorial writing coach for student campaigns',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Editorial suggestions' } },
      },
    },
  },
};

export function renderSwaggerHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>CampusCause API Documentation</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #F5F1E8; color: #292D29; margin: 0; padding: 32px; }
    .wrap { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #DED5C5; border-radius: 12px; padding: 32px; }
    h1 { color: #183D32; margin-top: 0; }
    code { background: #F5F1E8; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
    .ep { border-top: 1px solid #DED5C5; padding: 14px 0; }
    .method { display: inline-block; min-width: 58px; font-weight: 700; color: #183D32; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>CampusCause REST API (OpenAPI 3.0)</h1>
    <p>Machine-readable OpenAPI JSON specification: <a href="/api/openapi.json"><code>/api/openapi.json</code></a></p>
    ${Object.entries(openApiSpec.paths)
      .map(([path, methods]) =>
        Object.entries(methods as Record<string, { summary: string }>)
          .map(
            ([m, info]) =>
              `<div class="ep"><span class="method">${m.toUpperCase()}</span> <code>/api${path}</code> — ${info.summary}</div>`,
          )
          .join(''),
      )
      .join('')}
  </div>
</body>
</html>`;
}
