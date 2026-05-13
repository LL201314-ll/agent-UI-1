// Ollama Proxy: localhost:18900 -> localhost:11434
const http = require('http');

const OLLAMA_HOST = '127.0.0.1';
const OLLAMA_PORT = 11434;
const LISTEN_PORT = 18900;

const server = http.createServer((req, res) => {
  let body = [];
  
  req.on('data', chunk => body.push(chunk));
  
  req.on('end', () => {
    const options = {
      hostname: OLLAMA_HOST,
      port: OLLAMA_PORT,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: OLLAMA_HOST + ':' + OLLAMA_PORT }
    };
    
    const proxy = http.request(options, (ollamaRes) => {
      res.writeHead(ollamaRes.statusCode, ollamaRes.headers);
      ollamaRes.pipe(res, { end: true });
    });
    
    proxy.on('error', (e) => {
      console.error('[Proxy] Ollama error:', e.message);
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Ollama unavailable: ' + e.message }));
      }
    });
    
    if (body.length > 0) {
      proxy.write(Buffer.concat(body));
    }
    proxy.end();
  });
  
  req.on('error', (e) => {
    console.error('[Proxy] Request error:', e.message);
    req.socket.destroy();
  });
});

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  console.log('[Ollama Proxy] Running on http://127.0.0.1:' + LISTEN_PORT);
  console.log('[Ollama Proxy] Forwarding to Ollama at ' + OLLAMA_HOST + ':' + OLLAMA_PORT);
});

server.on('error', (e) => {
  console.error('[Proxy] Server error:', e.message);
  process.exit(1);
});

// 优雅退出
process.on('SIGINT', () => {
  console.log('\n[Proxy] Shutting down...');
  server.close(() => process.exit(0));
});
