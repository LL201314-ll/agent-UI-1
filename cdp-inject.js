// CDP WebSocket client - inject API key into localStorage
const http = require('http');
const crypto = require('crypto');

const API_KEY = 'sk-1ee79265f31949d080656393f3020d96';
const CDP_PORT = 9222;

let ws = null;
let id = 1;

function sendRaw(socket, data) {
  const json = JSON.stringify(data);
  const buf = Buffer.from(json, 'utf8');
  // WebSocket frame: FIN=1, opcode=1 (text), mask=1 (client->server)
  const mask = crypto.randomBytes(4);
  const masked = Buffer.alloc(buf.length);
  for (let i = 0; i < buf.length; i++) masked[i] = buf[i] ^ mask[i];
  const header = Buffer.alloc(2 + 4);
  header[0] = 0x81;
  header[1] = mask.length | 0x80;
  header.writeUInt8(mask[0], 2);
  header.writeUInt8(mask[1], 3);
  header.writeUInt8(mask[2], 4);
  header.writeUInt8(mask[3], 5);
  socket.write(Buffer.concat([header, masked]));
}

function recv(socket) {
  return new Promise((resolve) => {
    const chunks = [];
    socket.on('data', (chunk) => chunks.push(chunk));
    socket.on('end', () => resolve(Buffer.concat(chunks)));
    socket.on('error', (e) => resolve(Buffer.from(JSON.stringify({ error: e.message }))));
  });
}

function send(socket, method, params = {}) {
  return new Promise((resolve) => {
    const reqId = id++;
    const handler = (data) => {
      try {
        const resp = JSON.parse(data.toString());
        if (resp.id === reqId) {
          socket.off('data', handler);
          resolve(resp.result || resp);
        }
      } catch {}
    };
    socket.on('data', handler);
    sendRaw(socket, { jsonrpc: '2.0', id: reqId, method, params });
  });
}

async function main() {
  // 1. Get WebSocket debugger URL
  const debugInfo = await new Promise((resolve, reject) => {
    const req = http.get(`http://localhost:${CDP_PORT}/json`, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve([]); } });
    });
    req.on('error', () => resolve([]));
    req.setTimeout(3000, () => { req.destroy(); resolve([]); });
  });

  if (!debugInfo || debugInfo.length === 0) {
    console.log('❌ 找不到 Electron 调试端口。请先启动应用：npm run dev');
    process.exit(1);
  }

  const wsUrl = debugInfo[0].webSocketDebuggerUrl;
  console.log('✅ 找到 Electron 窗口:', debugInfo[0].title);

  // 2. Connect WebSocket
  const url = new URL(wsUrl);
  const options = {
    hostname: url.hostname,
    port: url.port,
    path: url.pathname,
    method: 'GET',
    headers: {
      'Upgrade': 'websocket',
      'Connection': 'Upgrade',
      'Sec-WebSocket-Version': '13',
      'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
    }
  };

  const socket = await new Promise((resolve, reject) => {
    const s = http.request(options, (res) => {
      // Server should respond with 101 Switching Protocols
      if (res.statusCode === 101) resolve(s);
      else reject(new Error(`HTTP ${res.statusCode}`));
    });
    s.on('error', reject);
    s.on('upgrade', (res, sock) => {
      resolve(sock);
    });
    s.setTimeout(5000, () => { s.destroy(); reject(new Error('timeout')); });
  });

  console.log('✅ WebSocket 已连接');

  // 3. Enable Storage domain
  await send(socket, 'Storage.enable');
  console.log('✅ Storage domain 已启用');

  // 4. Set localStorage API key
  // hermes-storage is the Zustand persist key
  const storageKey = 'hermes-storage';
  const existingData = await send(socket, 'Storage.getStorageKey', { storageKey });
  
  // Build the full storage value for Zustand localStorage
  // The format: hermes-storage -> '{"state":{"settings":{"deepseekApiKey":"..."}},"version":0}'
  const stateData = JSON.stringify({
    state: {
      settings: {
        deepseekApiKey: API_KEY,
        deepseekModel: 'deepseek-chat',
        theme: 'dark',
        streamingEnabled: true,
        thinkingChainEnabled: true
      }
    },
    version: 0
  });

  const valueBase64 = Buffer.from(stateData, 'utf8').toString('base64');
  
  await send(socket, 'Storage.setStorageKey', {
    storageKey: storageKey,
    value: valueBase64
  });
  console.log('✅ API Key 已写入 localStorage！');

  socket.destroy();
  console.log('\n🎉 设置完成！重新启动应用即可生效：npm run dev');
}

main().catch((e) => {
  console.error('❌ 失败:', e.message);
  process.exit(1);
});
