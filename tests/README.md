# Hermes Agent Desktop - 测试套件

本目录包含 Hermes Agent Desktop 的自动化测试脚本和优化脚本。

## 📁 目录结构

```
tests/
├── 01_skills_api_test.py          # A. SkillsPanel 功能验证 (Python/pytest)
├── 02_skills_panel_e2e.ts          # B. 前端 E2E 测试 (Playwright)
├── 03_multiagent_streaming_test.py # C. 多 Agent 流式输出测试 (Python)
└── README.md                       # 本文件

scripts/
├── electron-tests.ps1              # D. Electron / 打包验证 (PowerShell)
└── run-all-tests.ps1               # 一键运行所有测试
```

## 🚀 快速开始

### 方式一：一键运行所有测试

```bash
# 开发测试（需要 Electron 运行）
powershell -ExecutionPolicy Bypass -File scripts/electron-tests.ps1 -TestMode Dev

# 完整测试 + 构建
powershell -ExecutionPolicy Bypass -File scripts/electron-tests.ps1 -TestMode Full
```

### 方式二：分步测试

#### 第一步：测试后端 Flask API (P0)

```bash
cd hermes-agent-desktop

# 确保 Flask 后端运行
python backend/skills_api.py

# 测试 API
python tests/01_skills_api_test.py
```

#### 第二步：测试前端 SkillsPanel (P1)

```bash
# 安装 Playwright
npm install -D @playwright/test
npx playwright install chromium

# 启动 Electron
npm run dev

# 运行 E2E 测试
npx playwright test tests/02_skills_panel_e2e.ts
```

#### 第三步：测试多 Agent 流式输出 (P2)

```bash
python tests/03_multiagent_streaming_test.py
```

#### 第四步：Electron / 打包测试 (P3)

```bash
powershell -ExecutionPolicy Bypass -File scripts/electron-tests.ps1 -TestMode Build
```

## 📋 测试优先级

| 优先级 | 测试项 | 脚本 | 前置条件 |
|--------|--------|------|----------|
| P0 | 后端 Skills API | `01_skills_api_test.py` | Flask 运行在 8000 |
| P1 | 前端 SkillsPanel E2E | `02_skills_panel_e2e.ts` | Electron 运行 |
| P2 | 多 Agent 流式输出 | `03_multiagent_streaming_test.py` | DeepSeek API 配置 |
| P3 | Electron / 打包 | `electron-tests.ps1` | npm run build |

## 📊 测试覆盖

### A. SkillsPanel 功能验证

- ✅ A.1 列出技能列表
- ✅ A.2 启用/禁用技能
- ✅ A.3 GitHub 安装技能
- ✅ A.4 运行技能
- ✅ A.5 删除技能
- ✅ A.6 错误处理
- ✅ A.7 UI 响应

### B. 多 Agent 流式输出验证

- ✅ B.1 多 Agent 同时运行
- ✅ B.2 流式输出中断处理
- ✅ B.3 Token 统计
- ✅ B.4 Agent 状态显示
- ✅ B.5 工作流节点交互

### C. UI 与用户体验优化

- ✅ C.1 SkillsPanel 布局
- ✅ C.2 按钮动画 (Framer Motion)
- ✅ C.3 日志提示
- ✅ C.4 加载状态
- ✅ C.5 Toast 通知 (替代 alert)

### D. Electron / 打包验证

- ✅ D.1 GPU 黑屏测试
- ✅ D.2 端口冲突测试
- ✅ D.3 Windows 打包
- ✅ D.4 Mac 打包
- ✅ D.5 缓存清理测试

## 🔧 优化脚本

### UI 优化版本 SkillsPanel

提供了一个优化版的 SkillsPanel (`SkillsPanel.optimized.tsx`):

**特性：**
- Framer Motion 动画效果
- Toast 通知替代原生 alert
- 技能卡片入场/退场动画
- 按钮 hover/tap 动画
- 日志记录集成
- 加载状态显示

**使用方法：**
```typescript
// 在 App.tsx 中导入
import SkillsPanelOptimized from './components/Skills/SkillsPanel.optimized'

// 替换原来的 SkillsPanel
<SkillsPanelOptimized />
```

## 📝 测试结果解读

### 通过测试 (PASS)

```
[✓ PASS] GET /api/skills
         返回 5 个技能
```

### 失败测试 (FAIL)

```
[✗ FAIL] POST /api/skills/install
         错误: Git clone failed
```

### 解决建议

1. 检查 Flask 后端是否运行
2. 检查端口 8000 是否被占用
3. 查看 Electron DevTools Console
4. 检查 `backend/skills/` 目录权限

## ⚠️ 常见问题

### Q: Python 依赖报错

```bash
pip install requests flask pytest
```

### Q: Playwright 安装失败

```bash
npx playwright install --with-deps chromium
```

### Q: 端口被占用

```bash
# 查找占用端口的进程
netstat -ano | findstr "8000"

# 结束进程
taskkill /PID <PID> /F
```

### Q: electron-builder 打包失败

确保已运行 `npm run build`，且 `build/icon.ico` 存在。

## 📈 输出报告

测试完成后，会生成测试报告：

- **后端测试**: 直接输出到终端
- **E2E 测试**: `playwright-report/index.html`
- **打包测试**: `dist/` 目录下的 `.exe` 文件
