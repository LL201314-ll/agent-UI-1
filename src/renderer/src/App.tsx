import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Message } from './components/Chat/Message'
import { WorkflowDiagram, defaultWorkflow } from './components/Workflow/WorkflowDiagram'
import { LogPanel, useLogManager } from './components/Logs/LogPanel'
import { useMultiAgent } from './hooks/useMultiAgent'
import { deepseekService } from './lib/deepseek'
import { LeftSidebar, type NavItem } from './components/Sidebar/LeftSidebar'
import type { AgentWorkflow, Message as MessageType } from './types'

const MEMORY_FILE = 'hermes-chat-memory.json'
const MAX_MEMORY_MESSAGES = Infinity  // 无限制保存

// ---------- 工具函数 ----------
function getAgentStatusLabel(status: string) {
  switch (status) {
    case 'running': return { text: '运行中', color: 'text-emerald-400', dot: 'bg-emerald-400 animate-pulse' }
    case 'thinking': return { text: '思考中', color: 'text-blue-400', dot: 'bg-blue-400 animate-pulse' }
    case 'complete': return { text: '已完成', color: 'text-green-400', dot: 'bg-green-400' }
    case 'error': return { text: '错误', color: 'text-red-400', dot: 'bg-red-400' }
    default: return { text: '待机', color: 'text-slate-400', dot: 'bg-slate-500' }
  }
}

// ---------- Chat View ----------
function ChatView({
  messages,
  isStreaming,
  input,
  setInput,
  onSend,
  onAbort,
}: {
  messages: any[]
  isStreaming: boolean
  input: string
  setInput: (v: string) => void
  onSend: () => void
  onAbort: () => void
}) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center mb-4">
              <span className="text-3xl">💬</span>
            </div>
            <p className="text-base font-medium text-slate-400">开始对话吧</p>
            <p className="text-xs mt-1">支持 Markdown 和代码高亮</p>
          </div>
        )}
        {messages.map(msg => (
          <Message key={msg.id} message={msg} isStreaming={msg.isStreaming} />
        ))}
        {isStreaming && (
          <div className="flex items-center gap-2 pl-2">
            <div className="flex gap-1">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-cyan-400"
                  animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </div>
            <span className="text-xs text-slate-500">AI 思考中...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-slate-800/50 px-4 py-3">
        <div className="flex gap-2 items-end">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                onSend()
              }
            }}
            placeholder="输入消息，Enter 发送，Shift+Enter 换行..."
            className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:border-cyan-500/40 placeholder-slate-600 transition-colors"
            rows={2}
          />
          <div className="flex flex-col gap-1.5 pb-0.5">
            {isStreaming ? (
              <button
                onClick={onAbort}
                className="px-4 py-2.5 rounded-xl bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 transition-colors whitespace-nowrap"
              >
                停止
              </button>
            ) : (
              <button
                onClick={onSend}
                disabled={!input.trim()}
                className="px-4 py-2.5 rounded-xl bg-cyan-500 text-white text-sm font-medium hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                发送
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- Agent View ----------
function AgentView({
  agents,
  activeAgentId,
  onSelect,
  onCreate,
}: {
  agents: any[]
  activeAgentId: string | null
  onSelect: (id: string) => void
  onCreate: (name: string) => void
}) {
  const [newName, setNewName] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-3">
        {/* Create new */}
        <div className="mb-6">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full py-3 rounded-xl border border-dashed border-slate-700 text-slate-500 text-sm hover:border-cyan-500/50 hover:text-cyan-400 transition-colors"
            >
              + 新建 Agent
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && newName.trim()) {
                    onCreate(newName.trim())
                    setNewName('')
                    setShowCreate(false)
                  }
                }}
                placeholder="Agent 名称..."
                autoFocus
                className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-cyan-500/40"
              />
              <button
                onClick={() => {
                  if (newName.trim()) {
                    onCreate(newName.trim())
                    setNewName('')
                    setShowCreate(false)
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-cyan-500 text-white text-sm font-medium"
              >
                创建
              </button>
              <button
                onClick={() => { setShowCreate(false); setNewName('') }}
                className="px-3 py-2.5 rounded-xl bg-slate-800 text-slate-400 text-sm"
              >
                取消
              </button>
            </div>
          )}
        </div>

        {/* Agent list */}
        {agents.length === 0 && (
          <div className="text-center text-slate-500 py-16">
            <p className="text-4xl mb-3">🤖</p>
            <p className="text-sm">还没有 Agent</p>
            <p className="text-xs mt-1">点击上方创建一个吧</p>
          </div>
        )}
        <AnimatePresence>
          {agents.map(agent => {
            const status = getAgentStatusLabel(agent.status)
            const isActive = agent.id === activeAgentId
            return (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => onSelect(agent.id)}
                className={`
                  p-4 rounded-xl border cursor-pointer transition-all
                  ${isActive
                    ? 'bg-cyan-500/10 border-cyan-500/30'
                    : 'bg-slate-800/40 border-slate-800/60 hover:border-slate-700'
                  }
                `}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold
                      ${isActive ? 'bg-gradient-to-br from-cyan-500 to-purple-500 text-white' : 'bg-slate-700 text-slate-400'}`
                    }>
                      {agent.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-slate-200">{agent.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        <span className={`text-xs ${status.color}`}>{status.text}</span>
                      </div>
                    </div>
                  </div>
                  {isActive && (
                    <span className="text-xs text-cyan-400 bg-cyan-500/20 px-2 py-0.5 rounded-full">当前</span>
                  )}
                </div>
                {agent.description && (
                  <p className="mt-2 text-xs text-slate-500">{agent.description}</p>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ---------- Settings View ----------
function SettingsView({ apiKey, setApiKey, onSave }: {
  apiKey: string
  setApiKey: (v: string) => void
  onSave: () => void
}) {
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ok: boolean, message: string} | null>(null)

  const handleTest = async () => {
    if (!apiKey) {
      setTestResult({ ok: false, message: '请先填写 API Key' })
      return
    }
    setTesting(true)
    setTestResult(null)
    
    // 使用 IPC 通道测试 API（绕过 CORS 限制）
    try {
      const result = await window.electronAPI.deepseekTest(apiKey)
      setTestResult({ ok: result.ok, message: result.message })
    } catch (err) {
      setTestResult({ ok: false, message: `IPC 错误: ${err}` })
    }
    setTesting(false)
  }

  return (
    <div className="h-full overflow-y-auto flex items-start justify-center p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h2 className="text-base font-semibold text-slate-200 mb-1">⚙️ 设置</h2>
          <p className="text-xs text-slate-500">配置 DeepSeek API Key 来启用 AI 对话功能</p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-slate-400 block mb-1.5">DeepSeek API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full bg-slate-800/60 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-cyan-500/40"
            />
            <p className="text-xs text-slate-600 mt-1">不填则使用占位模拟实现</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onSave}
              className="flex-1 py-2.5 rounded-xl bg-cyan-500 text-white text-sm font-medium hover:bg-cyan-400 transition-colors"
            >
              保存
            </button>
            <button
              onClick={handleTest}
              disabled={testing || !apiKey}
              className="flex-1 py-2.5 rounded-xl bg-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {testing ? '测试中...' : '测试 API'}
            </button>
          </div>

          {testResult && (
            <div className={`p-3 rounded-lg text-sm ${testResult.ok ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-red-500/10 text-red-400 border border-red-500/30'}`}>
              {testResult.ok ? '✅' : '❌'} {testResult.message}
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/50 pt-4 space-y-2">
          <div className="text-xs text-slate-600 space-y-1">
            <p>Hermes Agent Desktop v1.0</p>
            <p>Electron + React + Vite + Framer Motion</p>
            <p>DeepSeek API · Multi-Agent Streaming</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- Main App ----------
export function App() {
  const [nav, setNav] = useState<NavItem>('chat')
  const [input, setInput] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [workflow] = useState<AgentWorkflow>(defaultWorkflow)

  const { logs, info, warn, error, clearLogs } = useLogManager()

  // Load API key from env
  useEffect(() => {
    const envKey = import.meta.env.VITE_DEEPSEEK_API_KEY
    if (envKey) {
      setApiKey(envKey)
      deepseekService.setApiKey(envKey)
      info('DeepSeek API Key 已从环境变量加载', 'Config')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const {
    agents,
    messages,
    activeAgentId,
    isStreaming,
    tokenUsage,
    createAgent,
    setActiveAgent,
    sendMessage,
    abortStream,
  } = useMultiAgent({
    onLog: (log) => {
      if (log.level === 'info') info(log.message, log.source, log.agentId)
      else if (log.level === 'warn') warn(log.message, log.source, log.agentId)
      else if (log.level === 'error') error(log.message, log.source, log.agentId)
    },
  })

  const handleSend = () => {
    if (!input.trim() || isStreaming) return
    sendMessage(input)
    setInput('')
  }

  const handleSaveSettings = () => {
    if (apiKey) {
      deepseekService.setApiKey(apiKey)
      info('DeepSeek API Key 已配置', 'Settings')
    }
  }

  // Nav title
  const navTitles: Record<NavItem, string> = {
    chat: '对话',
    agent: 'Agent 管理',
    workflow: '工作流',
    logs: '系统日志',
    settings: '设置',
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-slate-950 text-slate-100">
      {/* Left sidebar navigation */}
      <LeftSidebar active={nav} onNavigate={setNav} />

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-12 shrink-0 border-b border-slate-800/50 flex items-center px-5 justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400">
              {navTitles[nav]}
            </h1>
            {nav === 'chat' && tokenUsage.total > 0 && (
              <span className="text-xs text-slate-600">· {tokenUsage.total} tokens</span>
            )}
          </div>
          {nav === 'logs' && logs.length > 0 && (
            <button
              onClick={clearLogs}
              className="text-xs text-slate-600 hover:text-red-400 transition-colors"
            >
              清空日志
            </button>
          )}
        </header>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={nav}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="h-full"
            >
              {nav === 'chat' && (
                <ChatView
                  messages={messages}
                  isStreaming={isStreaming}
                  input={input}
                  setInput={setInput}
                  onSend={handleSend}
                  onAbort={abortStream}
                />
              )}

              {nav === 'agent' && (
                <AgentView
                  agents={agents}
                  activeAgentId={activeAgentId}
                  onSelect={setActiveAgent}
                  onCreate={(name) => createAgent(name)}
                />
              )}

              {nav === 'workflow' && (
                <div className="h-full p-4">
                  <WorkflowDiagram workflow={workflow} />
                </div>
              )}

              {nav === 'logs' && (
                <div className="h-full p-4">
                  <LogPanel logs={logs} onClear={clearLogs} showFilters={true} />
                </div>
              )}

              {nav === 'settings' && (
                <SettingsView
                  apiKey={apiKey}
                  setApiKey={setApiKey}
                  onSave={handleSaveSettings}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default App
