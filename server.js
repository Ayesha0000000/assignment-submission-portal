'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Portal = require('./app.js');

/* Same get/set/remove interface as localStorage, but saved in DATA_DIR. */
function fileStorage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'submissions.json');
  return {
    getItem: () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null),
    setItem: (key, value) => {
      fs.writeFileSync(file + '.tmp', value);
      fs.renameSync(file + '.tmp', file);
    },
    removeItem: () => fs.rmSync(file, { force: true }),
  };
}

const FILES = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
};

function createServer(dataDir) {
  const store = Portal.createSubmissionStore(fileStorage(dataDir));

  function json(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/health') return json(res, 200, { status: 'ok' });

    if (url === '/api/submissions') {
      if (req.method === 'GET') return json(res, 200, store.list());
      if (req.method === 'DELETE') { store.clear(); return json(res, 200, { ok: true }); }
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 10000) req.destroy();
        });
        req.on('end', () => {
          let input;
          try { input = JSON.parse(body); } catch (e) { return json(res, 400, { ok: false, errors: {} }); }
          const result = store.add(input);
          json(res, result.ok ? 201 : 400, result);
        });
        return;
      }
      return json(res, 405, { error: 'Method not allowed' });
    }

    const entry = FILES[url];
    if (!entry) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': entry[1] + '; charset=utf-8' });
    res.end(fs.readFileSync(path.join(__dirname, entry[0])));
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
  const server = createServer(dataDir);
  server.listen(port, '0.0.0.0', () => console.log('Portal on port ' + port + ', data in ' + dataDir));
  process.on('SIGTERM', () => process.exit(0));
}

module.exports = { createServer };
