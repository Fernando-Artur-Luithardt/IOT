'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { configuration } = require('../nodered/lib/persistence.cjs');
const supabase = configuration(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const page = fs.readFileSync(path.join(__dirname, 'index.html'));
const port = Number(process.env.FAZENDA_PORT || 1882);

http.createServer(async (req, res) => {
  const send = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
  };
  const json = (status, body) => send(status, 'application/json; charset=utf-8', JSON.stringify(body));
  if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', page);
  if (req.method !== 'GET' || req.url !== '/api/fazenda') return json(404, { erro: 'Página não encontrada.' });
  try {
    const headers = { ...supabase.headers };
    delete headers.Prefer;
    const result = await fetch(supabase.url + '/rest/v1/rpc/cp3_painel_fazenda', {
      method: 'POST', headers, body: '{}', signal: AbortSignal.timeout(8000), redirect: 'error'
    });
    if (result.ok) return json(200, await result.json());
    const error = await result.json().catch(() => ({}));
    if (error.code === 'PGRST202' || error.code === '42501') {
      return json(503, { erro: 'Execute painel_fazenda.sql no SQL Editor do Supabase para habilitar as leituras.' });
    }
    return json(502, { erro: 'O Supabase recusou a consulta.' });
  } catch {
    return json(502, { erro: 'O Supabase está indisponível. Tentando novamente.' });
  }
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
