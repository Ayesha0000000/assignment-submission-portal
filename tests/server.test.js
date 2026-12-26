'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server.js');

function start(dir) {
  const server = createServer(dir);
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}
const address = (server) => 'http://127.0.0.1:' + server.address().port + '/api/submissions';

test('Server: a saved submission survives a restart (temporary folder only)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-test-'));
  let server = await start(dir);
  const res = await fetch(address(server), {
    method: 'POST',
    body: JSON.stringify({
      studentName: 'Test Student',
      registrationNumber: 'FA23-BSE-000',
      assignmentTitle: 'Persistence',
      submissionUrl: 'https://example.com/work',
    }),
  });
  assert.equal(res.status, 201);
  server.close();
  server.closeAllConnections();

  server = await start(dir);
  const list = await (await fetch(address(server))).json();
  assert.equal(list.length, 1);
  server.close();
  server.closeAllConnections();
  fs.rmSync(dir, { recursive: true, force: true });
});
