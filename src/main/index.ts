import { app, shell, BrowserWindow, ipcMain, dialog, clipboard } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { spawn, ChildProcess } from 'child_process'

// 禁用 GPU 加速（避免某些环境下的渲染问题）
app.disableHardwareAcceleration()

let mainWindow: BrowserWindow | null = null
let flaskProcess: ChildProcess | null = null

// 配置文件路径
const configDir = join(app.getPath('userData'), 'config')
const configPath = join(configDir, 'settings.json')

// 确保配置目录存在
if (!existsSync(configDir)) {
  mkdirSync(configDir, { recursive: true })
}

// 默认配置
const defaultConfig = {
  apiKey: '',
  defaultModel: 'deepseek-chat',
  temperature: 0.7,
  maxTokens: 4096,
  theme: 'dark',
  autoScroll: true,
}

// 加载配置
function loadConfig() {
  try {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8')
      return { ...defaultConfig, ...JSON.parse(content) }
    }
  } catch (error) {
    console.error('[Main] Failed to load config:', error)
  }
  return defaultConfig
}

// 保存配置
function saveConfig(config: any) {
  try {
    writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8')
    return true
  } catch (error) {
    console.error('[Main] Failed to save config:', error)
    return false
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    autoHideMenuBar: false,
    backgroundColor: '#0f172a', // dark-900
    titleBarStyle: 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
    mainWindow?.webContents.openDevTools()
    console.log('[Main] Window ready to show')
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for development in electron-vite
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    console.log('[Main] Loading dev URL:', process.env['ELECTRON_RENDERER_URL'])
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    const rendererPath = join(__dirname, '../renderer/index.html')
    console.log('[Main] Loading production file:', rendererPath)
    console.log('[Main] __dirname:', __dirname)
    console.log('[Main] File exists:', existsSync(rendererPath))
    mainWindow.loadFile(rendererPath)
  }

  // 监听页面加载事件
  mainWindow.webContents.on('did-start-loading', () => {
    console.log('[Main] Page started loading...')
  })

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[Main] Page loaded successfully!')
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDesc, validatedURL) => {
    console.error('[Main] Page load FAILED!', errorCode, errorDesc, validatedURL)
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Main] Render process gone!', details.reason, details.exitCode)
  })

  // 抓取渲染进程所有控制台输出
  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    const levelNames = ['VERBOSE', 'INFO', 'WARNING', 'ERROR']
    const tag = levelNames[level] || 'UNKNOWN'
    if (level >= 2) { // 只输出 WARNING 和 ERROR
      console.error(`[Renderer][${tag}] ${message} (${sourceId}:${line})`)
    }
  })

  console.log('[Main] Window created successfully')
}

// IPC 处理器
function setupIPC(): void {
  // ========== 应用信息 ==========
  ipcMain.handle('get-app-version', () => app.getVersion())
  ipcMain.handle('get-platform', () => process.platform)
  ipcMain.handle('get-app-path', (_event, name: string) => app.getPath(name as any))

  // ========== 配置管理 ==========
  ipcMain.handle('get-config', () => loadConfig())
  
  ipcMain.handle('set-config', (_event, config: any) => {
    const current = loadConfig()
    const updated = { ...current, ...config }
    return saveConfig(updated)
  })

  // ========== 日志 ==========
  ipcMain.on('log', (_event, level: string, message: string, source?: string) => {
    const timestamp = new Date().toISOString()
    const prefix = source ? `[${source}]` : ''
    console.log(`[Renderer][${level.toUpperCase()}] ${timestamp} ${prefix}: ${message}`)
  })

  // ========== 窗口控制 ==========
  ipcMain.on('window-minimize', () => mainWindow?.minimize())
  
  ipcMain.on('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })
  
  ipcMain.on('window-close', () => mainWindow?.close())
  
  ipcMain.on('window-toggle-devtools', () => {
    mainWindow?.webContents.toggleDevTools()
  })

  // ========== 剪贴板 ==========
  ipcMain.handle('clipboard-read', () => clipboard.readText())
  ipcMain.handle('clipboard-write', (_event, text: string) => {
    clipboard.writeText(text)
    return true
  })

  // ========== 对话框 ==========
  ipcMain.handle('dialog-show-open', async (_event, options: any) => {
    if (!mainWindow) return { canceled: true }
    return dialog.showOpenDialog(mainWindow, options)
  })

  ipcMain.handle('dialog-show-save', async (_event, options: any) => {
    if (!mainWindow) return { canceled: true }
    return dialog.showSaveDialog(mainWindow, options)
  })

  ipcMain.handle('dialog-show-message', async (_event, options: any) => {
    if (!mainWindow) return { response: 0 }
    return dialog.showMessageBox(mainWindow, options)
  })

  // ========== 文件操作 ==========
  ipcMain.handle('file-read', (_event, filePath: string) => {
    try {
      return { success: true, content: readFileSync(filePath, 'utf-8') }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  ipcMain.handle('file-write', (_event, filePath: string, content: string) => {
    try {
      writeFileSync(filePath, content, 'utf-8')
      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // ========== Skills API ==========
  ipcMain.handle('skills-list', async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/skills')
      return await response.json()
    } catch (error) {
      console.error('[Main] Failed to list skills:', error)
      return []
    }
  })

  ipcMain.handle('skills-install', async (_event, url: string) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/skills/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      })
      return await response.json()
    } catch (error) {
      console.error('[Main] Failed to install skill:', error)
      return { error: String(error) }
    }
  })

  ipcMain.handle('skills-run', async (_event, skillName: string, input: string) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/skills/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skill_name: skillName, input })
      })
      return await response.json()
    } catch (error) {
      console.error('[Main] Failed to run skill:', error)
      return { error: String(error) }
    }
  })

  ipcMain.handle('skills-delete', async (_event, skillName: string) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/skills/${skillName}`, {
        method: 'DELETE'
      })
      return await response.json()
    } catch (error) {
      console.error('[Main] Failed to delete skill:', error)
      return { error: String(error) }
    }
  })

  ipcMain.handle('skills-toggle', async (_event, skillName: string, enabled: boolean) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/skills/${skillName}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      })
      return await response.json()
    } catch (error) {
      console.error('[Main] Failed to toggle skill:', error)
      return { error: String(error) }
    }
  })

  // ========== DeepSeek API 代理 ==========
  ipcMain.handle('deepseek-test', async (_event, apiKey: string) => {
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [{ role: 'user', content: 'hi' }],
          stream: false
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        return { ok: true, message: 'API 连接正常', data }
      } else {
        const text = await response.text()
        return { ok: false, message: `HTTP ${response.status}: ${text}` }
      }
    } catch (error) {
      return { ok: false, message: `网络错误: ${error}` }
    }
  })

  ipcMain.handle('deepseek-chat', async (_event, apiKey: string, messages: Array<{role: string, content: string}>) => {
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages,
          stream: false,
          temperature: 0.7,
          max_tokens: 4096
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        return { ok: true, content: data.choices[0].message.content, usage: data.usage }
      } else {
        const text = await response.text()
        return { ok: false, error: text }
      }
    } catch (error) {
      return { ok: false, error: String(error) }
    }
  })

  // 流式聊天
  ipcMain.on('deepseek-stream', async (event, apiKey: string, messages: Array<{role: string, content: string}>, requestId: string) => {
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages,
          stream: true,
          temperature: 0.7,
          max_tokens: 4096
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        event.sender.send(`deepseek-stream-error-${requestId}`, `API Error: ${response.status} - ${errorText}`)
        return
      }

      if (!response.body) {
        event.sender.send(`deepseek-stream-error-${requestId}`, 'No response body')
        return
      }

      // Node.js 里 fetch 的 body 是 Web Streams API
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data: ')) continue

          const data = trimmed.slice(6)
          if (data === '[DONE]') {
            event.sender.send(`deepseek-stream-done-${requestId}`)
            return
          }

          try {
            const parsed = JSON.parse(data)
            const content = parsed.choices?.[0]?.delta?.content
            if (content) {
              event.sender.send(`deepseek-stream-token-${requestId}`, content)
            }
          } catch {
            // skip invalid JSON
          }
        }
      }

      event.sender.send(`deepseek-stream-done-${requestId}`)
    } catch (error) {
      event.sender.send(`deepseek-stream-error-${requestId}`, `网络错误: ${error}`)
    }
  })

  // ========== 通知 ==========
  ipcMain.handle('show-notification', (_event, title: string, body: string) => {
    // Electron 原生通知需要额外的 Notification API
    console.log(`[Notification] ${title}: ${body}`)
    return true
  })

  console.log('[Main] IPC handlers setup complete')
}

// 启动 Flask 后端服务
function startFlaskServer(): void {
  const backendPath = join(__dirname, '../../backend/skills_api.py')
  
  if (!existsSync(backendPath)) {
    console.log('[Main] Flask backend not found, skipping...')
    return
  }
  
  // Windows 使用 python, Mac/Linux 可能需要 python3
  const pythonCmd = process.platform === 'win32' ? 'python' : 'python3'
  
  flaskProcess = spawn(pythonCmd, [backendPath], {
    cwd: join(__dirname, '../../backend'),
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe']
  })
  
  flaskProcess.stdout?.on('data', (data) => {
    console.log(`[Flask] ${data.toString().trim()}`)
  })
  
  flaskProcess.stderr?.on('data', (data) => {
    console.error(`[Flask] ${data.toString().trim()}`)
  })
  
  flaskProcess.on('error', (error) => {
    console.error('[Main] Failed to start Flask:', error)
  })
  
  flaskProcess.on('exit', (code) => {
    console.log(`[Main] Flask process exited with code ${code}`)
  })
  
  console.log('[Main] Flask server started')
}

// 应用就绪
app.whenReady().then(() => {
  console.log('[Main] App ready, starting initialization...')

  // 启动 Flask 后端服务
  startFlaskServer()

  // 设置 app user model id for windows
  electronApp.setAppUserModelId('com.hermes.agent.desktop')

  // 默认打开开发工具（生产环境可移除）
  if (is.dev) {
    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })
  }

  setupIPC()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// 所有窗口关闭时退出
app.on('window-all-closed', () => {
  console.log('[Main] All windows closed, quitting...')
  
  // 停止 Flask 进程
  if (flaskProcess && !flaskProcess.killed) {
    flaskProcess.kill()
    console.log('[Main] Flask server stopped')
  }
  
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 全局异常处理
process.on('uncaughtException', (error) => {
  console.error('[Main] Uncaught exception:', error)
})

process.on('unhandledRejection', (reason) => {
  console.error('[Main] Unhandled rejection:', reason)
})

console.log('[Main] Main process initialized')
