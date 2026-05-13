// Inject API Key into Electron leveldb storage
const level = require('level');
const path = require('path');

const API_KEY = 'sk-1ee79265f31949d080656393f3020d96';
const STORAGE_DIR = path.join(
  process.env.APPDATA || '',
  'hermes-agent-desktop',
  'Local Storage',
  'leveldb'
);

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

// For Zustand with localStorage persistence, the key format is typically:
// "zustand-storage" or based on the persist name
const zustandKey = 'zustand-persist';
const zustandValue = JSON.stringify({
  state: {
    settings: {
      deepseekApiKey: API_KEY,
      deepseekModel: 'deepseek-chat',
      theme: 'dark',
      streamingEnabled: true,
      thinkingChainEnabled: true
    },
    // Add other state defaults
    agents: [
      { id: 'hermes-alpha', name: 'Hermes-α', emoji: '🤖', color: '#00d4ff', status: 'idle', description: '主控 Agent' },
      { id: 'hermes-beta', name: 'Hermes-β', emoji: '🔍', color: '#a855f7', status: 'idle', description: '搜索 Agent' },
      { id: 'hermes-gamma', name: 'Hermes-γ', emoji: '💻', color: '#10b981', status: 'idle', description: '编码 Agent' }
    ],
    messages: [],
    logs: [],
    activeAgentId: null,
    isStreaming: false,
    apiUsage: {
      totalCalls: 0, totalInputTokens: 0, totalOutputTokens: 0,
      todayCalls: 0, todayInputTokens: 0, todayOutputTokens: 0,
      lastReset: new Date().toISOString().slice(0, 10)
    }
  },
  version: 0
});

async function main() {
  try {
    const db = level(STORAGE_DIR, { createIfMissing: false });
    
    // Try to write with common Zustand key formats
    const keys = [
      zustandKey,
      'hermes-storage',
      'zustand-storage',
      'zustand-hermes-storage'
    ];

    for (const key of keys) {
      try {
        await db.put(key, zustandValue);
        console.log(`✅ 写入成功: key="${key}"`);
      } catch (e) {
        console.log(`⚠️  key="${key}" 失败: ${e.message}`);
      }
    }

    // Also try the exact key from the persist config
    await db.put('hermes-storage', zustandValue);
    console.log('✅ hermes-storage 写入成功');

    // Also try a plain JSON value (not stringified)
    await db.put('hermes-storage', stateData);
    console.log('✅ hermes-storage (JSON) 写入成功');

    db.close();
    console.log('\n🎉 完成！启动应用：npm run dev');
  } catch (err) {
    console.error('❌ 错误:', err.message);
    process.exit(1);
  }
}

main();
