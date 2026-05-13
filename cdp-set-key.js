// CDP WebSocket client - inject API key into localStorage
const crypto = require('crypto');
const net = require('net');

const API_KEY = 'sk-1ee79265f31949d080656393f3020d96';
const WS_URL = 'ws://localhost:9222/devtools/page/6E94C1166DE0B982018FC341A97ACD8F';

let ws;
let msgId = 0;
let pending = {};

function wsConnect(url) {
  return new Promise((resolve, reject) => {
    const { hostname, port, pathname } = new URL(url);
    const client = net.connect(port, hostname, () => {
      const key = crypto.randomBytes(16).toString('base64');
      const req = [
        `GET ${pathname} HTTP/1.1`,
        `Host: ${hostname}:${port}`,
        `Upgrade: websocket`,
        `Connection: Upgrade`,
        `Sec-WebSocket-Version: 13`,
        `Sec-WebSocket-Key: ${key}`,
        ``,
        ``
      ].join('\r\n');
      client.write(req);
      
      let handshakeDone = false;
      const buf = [];
      client.on('data', (chunk) => {
        buf.push(chunk);
        const raw = Buffer.concat(buf).toString();
        if (!handshakeDone && raw.includes('\r\n\r\n')) {
          handshakeDone = true;
          resolve(client);
        }
      });
      client.on('error', reject);
      client.setTimeout(8000, () => { client.destroy(); reject(new Error('connect timeout')); });
    });
  });
}

function wsSend(client, data) {
  const json = JSON.stringify(data);
  const len = Buffer.byteLength(json, 'utf8');
  const mask = crypto.randomBytes(4);
  const payload = Buffer.alloc(len);
  for (let i = 0; i < len; i++) payload[i] = json.charCodeAt(i) ^ mask[i];
  const hdr = Buffer.alloc(6);
  hdr[0] = 0x81;
  hdr[1] = 0x80 | (mask.length);
  hdr.writeUInt8(mask[0], 2);
  hdr.writeUInt8(mask[1], 3);
  hdr.writeUInt8(mask[2], 4);
  hdr.writeUInt8(mask[3], 5);
  client.write(Buffer.concat([hdr, payload]));
}

function wsRecv(client) {
  return new Promise((resolve) => {
    const chunks = [];
    client.on('data', (c) => chunks.push(c));
    client.on('end', () => resolve(Buffer.concat(chunks)));
    client.on('error', () => resolve(Buffer.alloc(0)));
  });
}

async function cdpSend(client, method, params = {}) {
  const id = ++msgId;
  const d = { id, method, params };
  wsSend(client, d);
  while (true) {
    const raw = await wsRecv(client);
    if (raw.length === 0) break;
    // parse WebSocket frames
    try {
      const frames = parseFrames(raw);
      for (const frame of frames) {
        if (frame.opcode === 1) {
          const text = frame.data.toString('utf8');
          try {
            const msg = JSON.parse(text);
            if (msg.id === id) return msg.result;
          } catch {}
        }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 50));
  }
  return null;
}

function parseFrames(buf) {
  const frames = [];
  let i = 0;
  while (i < buf.length) {
    const b0 = buf[i++];
    const opcode = b0 & 0x0f;
    const b1 = buf[i++];
    const mask = (b1 >> 7) & 1;
    let len = b1 & 0x7f;
    if (len === 126) { len = buf.readUInt16BE(i); i += 2; }
    else if (len === 127) { len = Number(buf.readBigUInt64BE(i)); i += 8; }
    let data;
    if (mask) {
      const m = buf.slice(i, i + 4); i += 4;
      data = Buffer.alloc(len);
      for (let j = 0; j < len; j++) data[j] = buf[i + j] ^ m[j % 4];
    } else {
      data = buf.slice(i, i + len);
    }
    i += len;
    if (opcode === 1 || opcode === 0) frames.push({ opcode, data });
  }
  return frames;
}

async function main() {
  console.log('🔌 连接 Electron 调试端口...');
  const client = await wsConnect(WS_URL);
  console.log('✅ WebSocket 已连接');

  // Set localStorage via JavaScript evaluation
  const script = `
    (function() {
      const data = {
        state: {
          settings: {
            deepseekApiKey: '${API_KEY}',
            deepseekModel: 'deepseek-chat',
            theme: 'dark',
            streamingEnabled: true,
            thinkingChainEnabled: true
          }
        },
        version: 0
      };
      localStorage.setItem('hermes-storage', JSON.stringify(data));
      localStorage.setItem('zustand-persist', JSON.stringify(data));
      return 'OK: ' + localStorage.getItem('hermes-storage');
    })()
  `;

  console.log('📝 注入 API Key 到 localStorage...');
  const result = await cdpSend(client, 'Runtime.evaluate', { expression: script, returnByValue: true });
  
  if (result && result.result && result.result.value) {
    console.log('✅ 注入结果:', result.result.value);
  } else {
    console.log('⚠️  响应:', JSON.stringify(result));
  }

  client.destroy();
  console.log('\n🎉 完成！刷新窗口即可（应用已自动热更新）。\n现在去 ⚙️ 设置里应该能看到 API Key 已填好，直接开始聊天即可！');
}

main().catch(e => {
  console.error('❌ 失败:', e.message);
  process.exit(1);
});
