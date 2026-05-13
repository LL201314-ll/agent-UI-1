// Write API Key directly to Electron leveldb storage
// Run AFTER closing Electron (electron processes must be stopped first)
const { Level } = require('level');
const path = require('path');

const API_KEY = 'sk-1ee79265f31949d080656393f3020d96';
const STORAGE_DIR = 'C:\\Users\\玲\\AppData\\Roaming\\hermes-agent-desktop\\Local Storage\\leveldb';

// Zustand persist format
const persistData = JSON.stringify({
  state: {
    settings: {
      deepseekApiKey: API_KEY,
      deepseekModel: 'deepseek-chat',
      theme: 'dark',
      streamingEnabled: true,
      thinkingChainEnabled: true
    },
    agents: [
      { id: 'hermes-alpha', name: 'Hermes-α', emoji: '🤖', color: '#00d4ff', status: 'idle', description: '主控 Agent — 协调全局任务' },
      { id: 'hermes-beta', name: 'Hermes-β', emoji: '🔍', color: '#a855f7', status: 'idle', description: '搜索 Agent — 信息检索与验证' },
      { id: 'hermes-gamma', name: 'Hermes-γ', emoji: '💻', color: '#10b981', status: 'idle', description: '编码 Agent — 代码生成与调试' }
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
    const db = new Level(STORAGE_DIR);
    
    // Try common Zustand localStorage key names
    const keys = [
      'hermes-storage',
      'zustand-persist', 
      'zustand-storage',
      'zustand-hermes-storage',
      'hermes-agent-desktop'
    ];

    let written = false;
    for (const key of keys) {
      try {
        await db.put(key, persistData);
        console.log(`✅ 写入成功: key="${key}"`);
        written = true;
        // Don't break - try all keys to be safe
      } catch (e) {
        console.log(`⚠️  key="${key}" → ${e.message.split('\n')[0]}`);
      }
    }

    // Also try IndexedDB via a different approach - write to a JSON config file
    if (!written) {
      console.log('\n尝试备用方案：写入配置文件...');
    }

    await db.close();
    
    if (written) {
      console.log('\n🎉 完成！重新启动应用：npm run dev');
    } else {
      console.log('\n❌ 所有存储方式均失败');
    }
  } catch (err) {
    console.error('❌ 错误:', err.message.split('\n')[0]);
    console.error(err.stack);
    process.exit(1);
  }
}

main();
