'use strict';
const { handler } = require('../netlify/functions/karbaar-ai.js');

module.exports = async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString('utf8');

  const event = {
    httpMethod: req.method,
    headers: req.headers || {},
    body: body || undefined,
  };

  const result = await handler(event);
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  res.status(result.statusCode || 200).send(result.body || '');
};
