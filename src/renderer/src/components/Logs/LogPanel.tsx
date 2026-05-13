import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { LogEntry, LangGraphState } from '../../types'

// ---------- 阶段六: 日志消息高亮 ----------
function highlightLogMessage(message: string): React.ReactNode {
  if (message.includes('ERROR') || message.includes('❌')) {
    return <span className="text-red-400 font-medium">{message}</span>
  }
  if (message.includes('WARNING') || message.includes('⚠️')) {
    return <span className="text-yellow-400">{message}</span>
  }
  if (message.includes('SUCCESS') || message.includes('✅')) {
    return <span className="text-green-400">{message}</span>
  }
  if (message.includes('http://') || message.includes('https://')) {
    const parts = message.split(/(https?:\/\/[^\s]+)/g)
    return parts.map((part, i) => 
      part.match(/^https?:\/\//) 
        ? <a key={i} href={part} target="_blank" rel="noopener" className="text-cyan-400 underline hover:text-cyan-300">{part}</a>
        : part
    )
  }
  return message
}

// ---------- 阶段六: 可折叠 LangGraph 面板 ----------
function LangGraphPanel({ langGraph }: { langGraph?: LangGraphState }) {
  const [open, setOpen] = useState(false)
  
  if (!langGraph) return null
  
  return (
    <div className="border-t border-slate-700/50 mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="w-full p-2 text-left text-sm text-blue-400 hover:bg-slate-800/50 flex items-center justify-between"
      >
        <span>🔗 LangGraph 状态</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          {open ? '▲' : '▼'}
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-2 bg-slate-800/30 text-xs">
              <div className="text-slate-400 mb-1">当前节点: <span className="text-cyan-400">{langGraph.currentNode || '无'}</span></div>
              <div className="text-slate-400 mb-1">历史记录: <span className="text-purple-400">{langGraph.history?.length || 0} 步</span></div>
              <details className="mt-2">
                <summary className="text-slate-500 cursor-pointer">查看详情</summary>
                <pre className="mt-1 text-green-300/80 overflow-x-auto max-h-40">
                  {JSON.stringify(langGraph, null, 2)}
                </pre>
              </details>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface LogPanelProps {
  logs: LogEntry[]
  maxLogs?: number
  showFilters?: boolean
  onClear?: () => void
  langGraph?: LangGraphState  // 阶段六: LangGraph 状态
}

const levelColors = {
  info: 'text-cyan-400',
  warn: 'text-yellow-400',
  error: 'text-red-400',
  debug: 'text-slate-400',
}

const levelBg = {
  info: 'bg-cyan-500/10',
  warn: 'bg-yellow-500/10',
  error: 'bg-red-500/10',
  debug: 'bg-slate-500/10',
}

export function LogPanel({ logs, maxLogs = 100, showFilters = true, onClear, langGraph }: LogPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const [filter, setFilter] = useState<LogEntry['level'] | 'all'>('all')
  const [search, setSearch] = useState('')
  
  // 自动滚动到底部
  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs, autoScroll])
  
  // 过滤日志
  const filteredLogs = logs
    .filter(log => filter === 'all' || log.level === filter)
    .filter(log => !search || log.message.toLowerCase().includes(search.toLowerCase()))
    .slice(-maxLogs)
  
  // 统计
  const stats = {
    total: logs.length,
    info: logs.filter(l => l.level === 'info').length,
    warn: logs.filter(l => l.level === 'warn').length,
    error: logs.filter(l => l.level === 'error').length,
  }
  
  return (
    <div className="h-full flex flex-col bg-slate-900/50 rounded-xl border border-slate-700/50 overflow-hidden">
      {/* 头部 */}
      <div className="p-3 border-b border-slate-700/50 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-slate-200">📋 实时日志</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoScroll(!autoScroll)}
              className={`text-xs px-2 py-1 rounded ${
                autoScroll ? 'bg-cyan-500/20 text-cyan-400' : 'bg-slate-700 text-slate-400'
              }`}
            >
              {autoScroll ? '自动滚动' : '手动'}
            </button>
            {onClear && (
              <button
                onClick={onClear}
                className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-400 hover:bg-slate-600"
              >
                清空
              </button>
            )}
          </div>
        </div>
        
        {/* 统计 */}
        <div className="flex gap-3 text-xs">
          <span className="text-slate-400">共 {stats.total} 条</span>
          <span className={levelColors.info}>ℹ️ {stats.info}</span>
          <span className={levelColors.warn}>⚠️ {stats.warn}</span>
          <span className={levelColors.error}>❌ {stats.error}</span>
        </div>
        
        {/* 过滤器 */}
        {showFilters && (
          <div className="flex gap-2">
            <select
              value={filter}
              onChange={e => setFilter(e.target.value as any)}
              className="text-xs bg-slate-800 border border-slate-600 rounded px-2 py-1 text-slate-300"
            >
              <option value="all">全部级别</option>
              <option value="info">Info</option>
              <option value="warn">Warn</option>
              <option value="error">Error</option>
              <option value="debug">Debug</option>
            </select>
            <input
              type="text"
              placeholder="搜索日志..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="text-xs bg-slate-800 border border-slate-600 rounded px-2 py-1 text-slate-300 flex-1"
            />
          </div>
        )}
      </div>
      
      {/* 日志列表 */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-2 space-y-1 font-mono text-xs"
      >
        <AnimatePresence initial={false}>
          {filteredLogs.map((log, index) => (
            <motion.div
              key={log.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`p-2 rounded ${levelBg[log.level]} border border-slate-700/30`}
            >
              <div className="flex items-start gap-2">
                {/* 时间 */}
                <span className="text-slate-500 shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  })}
                </span>
                
                {/* 级别 */}
                <span className={`${levelColors[log.level]} shrink-0 uppercase w-12`}>
                  [{log.level}]
                </span>
                
                {/* 来源 */}
                {log.source && (
                  <span className="text-purple-400 shrink-0">
                    &lt;{log.source}&gt;
                  </span>
                )}
                
                {/* Agent ID */}
                {log.agentId && (
                  <span className="text-cyan-400/60 shrink-0">
                    @{log.agentId.slice(0, 6)}
                  </span>
                )}
                
                {/* 消息 (带高亮) */}
                <span className="text-slate-300 break-all">
                  {highlightLogMessage(log.message)}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {filteredLogs.length === 0 && (
          <div className="text-center text-slate-500 py-8">
            暂无日志
          </div>
        )}
      </div>

      {/* 阶段六: 可折叠 LangGraph 面板 */}
      <LangGraphPanel langGraph={langGraph} />
    </div>
  )
}

// 日志管理 Hook
export function useLogManager(initialLogs: LogEntry[] = []) {
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs)
  
  const addLog = (log: Omit<LogEntry, 'id' | 'timestamp'>) => {
    const newLog: LogEntry = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    }
    setLogs(prev => [...prev, newLog])
    return newLog
  }
  
  const clearLogs = () => setLogs([])
  
  const info = (message: string, source: string, agentId?: string) =>
    addLog({ level: 'info', message, source, agentId })
  
  const warn = (message: string, source: string, agentId?: string) =>
    addLog({ level: 'warn', message, source, agentId })
  
  const error = (message: string, source: string, agentId?: string) =>
    addLog({ level: 'error', message, source, agentId })
  
  const debug = (message: string, source: string, agentId?: string) =>
    addLog({ level: 'debug', message, source, agentId })
  
  return { logs, addLog, clearLogs, info, warn, error, debug }
}

export default LogPanel
