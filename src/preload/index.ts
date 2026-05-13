import { contextBridge, ipcRenderer } from 'electron'

// 暴露给渲染进程的 API
const api = {
  // ========== 应用信息 ==========
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getPlatform: () => ipcRenderer.invoke('get-platform'),
  getAppPath: (name: string) => ipcRenderer.invoke('get-app-path', name),

  // ========== 配置管理 ==========
  getConfig: () => ipcRenderer.invoke('get-config'),
  setConfig: (config: any) => ipcRenderer.invoke('set-config', config),

  // ========== 日志 ==========
  log: (level: string, message: string, source?: string) => 
    ipcRenderer.send('log', level, message, source),

  // ========== 窗口控制 ==========
  windowMinimize: () => ipcRenderer.send('window-minimize'),
  windowMaximize: () => ipcRenderer.send('window-maximize'),
  windowClose: () => ipcRenderer.send('window-close'),
  windowToggleDevTools: () => ipcRenderer.send('window-toggle-devtools'),

  // ========== 剪贴板 ==========
  clipboardRead: () => ipcRenderer.invoke('clipboard-read'),
  clipboardWrite: (text: string) => ipcRenderer.invoke('clipboard-write', text),

  // ========== 对话框 ==========
  dialogShowOpen: (options: any) => ipcRenderer.invoke('dialog-show-open', options),
  dialogShowSave: (options: any) => ipcRenderer.invoke('dialog-show-save', options),
  dialogShowMessage: (options: any) => ipcRenderer.invoke('dialog-show-message', options),

  // ========== 文件操作 ==========
  fileRead: (filePath: string) => ipcRenderer.invoke('file-read', filePath),
  fileWrite: (filePath: string, content: string) => ipcRenderer.invoke('file-write', filePath, content),

  // ========== 通知 ==========
  showNotification: (title: string, body: string) => ipcRenderer.invoke('show-notification', title, body),

  // ========== Skills 管理 ==========
  skillsList: () => ipcRenderer.invoke('skills-list'),
  skillsInstall: (url: string) => ipcRenderer.invoke('skills-install', url),
  skillsRun: (skillName: string, input: string) => ipcRenderer.invoke('skills-run', skillName, input),
  skillsDelete: (skillName: string) => ipcRenderer.invoke('skills-delete', skillName),
  skillsToggle: (skillName: string, enabled: boolean) => ipcRenderer.invoke('skills-toggle', skillName, enabled),

  // ========== DeepSeek API 代理 ==========
  deepseekTest: (apiKey: string) => ipcRenderer.invoke('deepseek-test', apiKey),
  deepseekChat: (apiKey: string, messages: Array<{role: string, content: string}>) => 
    ipcRenderer.invoke('deepseek-chat', apiKey, messages),

  // 流式聊天（通过事件推送 token）
  deepseekStream: (
    apiKey: string,
    messages: Array<{role: string, content: string}>,
    requestId: string
  ) => ipcRenderer.send('deepseek-stream', apiKey, messages, requestId),

  // ========== 事件监听 ==========
  on: (channel: string, callback: (...args: any[]) => void) => {
    const subscription = (_event: any, ...args: any[]) => callback(...args)
    ipcRenderer.on(channel, subscription)
    return () => ipcRenderer.removeListener(channel, subscription)
  },
  
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel)
  },
}

// 通过 contextBridge 暴露 API
contextBridge.exposeInMainWorld('electronAPI', api)

// 类型定义导出
export type ElectronAPI = typeof api
