'use strict';
const assert = require('assert');
const { handler } = require('../netlify/functions/karbaar-ai.js');

(async () => {
  const res = await handler({ httpMethod: 'GET', headers: {} });
  assert.strictEqual(res.statusCode, 200, 'GET health must return 200');
  const body = JSON.parse(res.body);
  assert.strictEqual(body.ok, true, 'body.ok must be true');
  assert(Array.isArray(body.models) && body.models.length > 0, 'body.models must be a non-empty array');
  assert(!('keyLength' in body), 'keyLength must not be exposed');
  console.log('PASS: karbaar-ai GET health handler returned 200 with', body.models.length, 'models and zero secret material.');
})();
