# Hermes Agent Desktop

🤖 基于 Electron + React + Vite + TailwindCSS 构建的 AI Agent 桌面应用

## ✨ 特性

- **深色科技风 UI** - 现代简约的暗色主题设计
- **多 Agent 支持** - 左侧栏管理多个 AI Agent
- **实时聊天** - 中间聊天区域，支持流式输出
- **系统日志** - 右侧实时显示日志信息
- **组件化结构** - 清晰的代码组织，方便扩展
- **Electron IPC** - 前后端通信预留接口

## 🛠️ 技术栈

- **前端框架**: React 18 + TypeScript
- **构建工具**: Vite + electron-vite
- **样式**: TailwindCSS
- **桌面框架**: Electron 31
- **状态管理**: React Hooks (useAgents, useChat)

## 📦 安装

```bash
# 安装依赖
npm install

# 开发模式运行
npm run dev
```

## 🚀 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器
npm run dev

# 3. 构建生产版本
npm run build

# 4. 打包为可执行文件
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```

## 📁 项目结构

```
hermes-agent-desktop/
├── src/
│   ├── main/                 # Electron 主进程
│   │   └── index.ts         # 主进程入口
│   ├── preload/             # 预加载脚本
│   │   └── index.ts         # IPC 桥接
│   └── renderer/            # React 前端
│       ├── index.html       # HTML 入口
│       └── src/
│           ├── main.tsx     # React 入口
│           ├── App.tsx      # 主应用组件
│           ├── components/  # UI 组件
│           │   ├── Layout/      # 布局组件
│           │   ├── Sidebar/    # 侧边栏
│           │   ├── Chat/       # 聊天组件
│           │   └── Logs/       # 日志组件
│           ├── hooks/      # 自定义 Hooks
│           │   ├── useAgents.ts  # Agent 状态管理
│           │   └── useChat.ts    # 聊天状态管理
│           ├── types/      # TypeScript 类型
│           └── index.css   # 全局样式
├── electron.vite.config.ts  # electron-vite 配置
├── tailwind.config.js       # Tailwind 配置
├── tsconfig.json            # TypeScript 配置
└── package.json             # 项目配置
```

## 🔌 API 扩展

### 流式响应

在 `src/renderer/src/hooks/useChat.ts` 中替换模拟响应为真实 API：

```typescript
const response = await fetch('/api/chat', {
  method: 'POST',
  body: JSON.stringify({ content, agentId }),
  signal: abortControllerRef.current.signal
})

const reader = response.body?.getReader()
while (true) {
  const { done, value } = await reader.read()
  if (done) break
  const chunk = new TextDecoder().decode(value)
  // 处理流数据...
}
```

### IPC 通信

主进程 (`src/main/index.ts`):

```typescript
ipcMain.handle('my-custom-handler', async (event, args) => {
  // 处理逻辑
  return result
})
```

渲染进程:

```typescript
const result = await window.api.myCustomHandler(args)
```

## 🎨 自定义

### 主题颜色

在 `tailwind.config.js` 中修改配色：

```javascript
colors: {
  accent: {
    DEFAULT: '#06b6d4',  // 主色调
    hover: '#0891b2',    // 悬停色
  }
}
```

### 添加新组件

1. 在 `src/renderer/src/components/` 下创建新目录
2. 实现组件并导出
3. 在 `components/index.ts` 中导出
4. 在 `App.tsx` 中使用

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
