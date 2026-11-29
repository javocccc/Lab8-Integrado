const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { createServer } = require('../server');

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

test('sirve el frontend y reenvía solicitudes CRUD a Django', async () => {
  const received = [];
  const backend = http.createServer(async (request, response) => {
    const body = [];
    for await (const chunk of request) body.push(chunk);
    received.push({ method: request.method, url: request.url, body: Buffer.concat(body).toString() });
    response.writeHead(request.method === 'DELETE' ? 204 : 200, { 'content-type': 'application/json' });
    response.end(request.method === 'DELETE' ? undefined : JSON.stringify({ ok: true }));
  });
  const backendUrl = await listen(backend);
  const frontend = createServer(backendUrl, '/api/');
  const frontendUrl = await listen(frontend);
  try {
    const page = await fetch(frontendUrl);
    assert.equal(page.status, 200);
    const pageContent = await page.text();
    assert.match(pageContent, /id="root"/);
    assert.match(pageContent, /type="module"/);
    const bundleMatch = pageContent.match(/src="(\/assets\/[^"]+\.js)"/);
    assert.ok(bundleMatch, 'index.html debe incluir el bundle JS compilado');
    const bundle = await fetch(frontendUrl + bundleMatch[1]);
    assert.equal(bundle.status, 200);
    assert.doesNotMatch(await bundle.text(), /\bReact\.createElement\(/);

    const config = await fetch(frontendUrl + '/config.js');
    assert.equal(config.status, 200);
    assert.match(await config.text(), /apiBaseUrl: "\/api\/"/);

    const list = await fetch(frontendUrl + '/api/libros/');
    assert.deepEqual(await list.json(), { ok: true });
    const create = await fetch(frontendUrl + '/api/canciones/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ titulo: 'Prueba' }) });
    assert.equal(create.status, 200);
    const remove = await fetch(frontendUrl + '/api/canciones/7/', { method: 'DELETE' });
    assert.equal(remove.status, 204);
    assert.deepEqual(received, [
      { method: 'GET', url: '/api/libros/', body: '' },
      { method: 'POST', url: '/api/canciones/', body: '{"titulo":"Prueba"}' },
      { method: 'DELETE', url: '/api/canciones/7/', body: '' },
    ]);
  } finally {
    await close(frontend);
    await close(backend);
  }
});

test('publica la URL base de API solicitada para el despliegue', async () => {
  const frontend = createServer('http://127.0.0.1:8000', 'https://api.example.com/api/');
  const frontendUrl = await listen(frontend);
  try {
    const response = await fetch(frontendUrl + '/config.js');
    assert.equal(response.status, 200);
    assert.match(await response.text(), /apiBaseUrl: "https:\/\/api\.example\.com\/api\/"/);
  } finally {
    await close(frontend);
  }
});

test('reenvía consultas con parámetros y actualizaciones PUT y PATCH', async () => {
  const received = [];
  const backend = http.createServer(async (request, response) => {
    const body = [];
    for await (const chunk of request) body.push(chunk);
    received.push({ method: request.method, url: request.url, body: Buffer.concat(body).toString() });
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ ok: true }));
  });
  const backendUrl = await listen(backend);
  const frontend = createServer(backendUrl, '/api/');
  const frontendUrl = await listen(frontend);
  try {
    const filtered = await fetch(frontendUrl + '/api/libros/?q=rayuela&orden=-anio');
    assert.equal(filtered.status, 200);
    const putResp = await fetch(frontendUrl + '/api/libros/2/', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ titulo: 'Rayuela', autor: 'Julio Cortázar', anio: 1963 }),
    });
    assert.equal(putResp.status, 200);
    const patchResp = await fetch(frontendUrl + '/api/canciones/3/', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ genero: 'Pop rock' }),
    });
    assert.equal(patchResp.status, 200);
    assert.deepEqual(received, [
      { method: 'GET', url: '/api/libros/?q=rayuela&orden=-anio', body: '' },
      { method: 'PUT', url: '/api/libros/2/', body: '{"titulo":"Rayuela","autor":"Julio Cortázar","anio":1963}' },
      { method: 'PATCH', url: '/api/canciones/3/', body: '{"genero":"Pop rock"}' },
    ]);
  } finally {
    await close(frontend);
    await close(backend);
  }
});

test('devuelve 502 en JSON cuando el backend no está disponible', async () => {
  const closedBackend = http.createServer();
  const unusedUrl = await listen(closedBackend);
  await close(closedBackend);

  const frontend = createServer(unusedUrl, '/api/');
  const frontendUrl = await listen(frontend);
  try {
    const response = await fetch(frontendUrl + '/api/libros/');
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.match(body.detail, /No se pudo conectar con el backend/);
  } finally {
    await close(frontend);
  }
});

test('protege rutas estáticas inválidas, malformadas e inexistentes', async () => {
  const frontend = createServer('http://127.0.0.1:8000', '/api/');
  const frontendUrl = await listen(frontend);
  const { port } = frontend.address();
  try {
    const missing = await fetch(frontendUrl + '/archivo-inexistente.js');
    assert.equal(missing.status, 404);

    const malformed = await fetch(frontendUrl + '/%E0%A4%A');
    assert.equal(malformed.status, 400);

    const traversalStatus = await new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/%2e%2e%2fpackage.json' }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
    });
    assert.equal(traversalStatus, 403);
  } finally {
    await close(frontend);
  }
});
