import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Terminal, Brain, Wrench, AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Trash2 } from 'lucide-react'
import { useChatStore } from '../../lib/store'
import { cn, formatTime } from '../../lib/utils'
import { ScrollArea } from '../ui/separator'
import type { LogEntry } from '../../types'

const logIcons: Record<LogEntry['type'], React.ReactNode> = {
  info: <Terminal className="h-3 w-3 text-neon-blue" />,
  think: <Brain className="h-3 w-3 text-neon-purple" />,
  tool: <Wrench className="h-3 w-3 text-neon-green" />,
  error: <AlertCircle className="h-3 w-3 text-destructive" />,
  success: <CheckCircle2 className="h-3 w-3 text-neon-green" />
}

const logColors: Record<LogEntry['type'], string> = {
  info: '#00d4ff',
  think: '#a855f7',
  tool: '#10b981',
  error: '#ef4444',
  success: '#10b981'
}

const LogItem: React.FC<{ entry: LogEntry; isNew?: boolean }> = ({ entry, isNew }) => (
  <motion.div
    initial={isNew ? { opacity: 0, x: 20 } : false}
    animate={{ opacity: 1, x: 0 }}
    transition={{ duration: 0.2 }}
    className="flex items-start gap-2.5 py-2 px-3 rounded-lg hover:bg-secondary/30 transition-colors group"
  >
    <div className="mt-0.5 shrink-0">{logIcons[entry.type]}</div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-0.5">
        <span
          className="text-[10px] font-mono font-semibold uppercase"
          style={{ color: logColors[entry.type] }}
        >
          [{entry.type}]
        </span>
        <span className="text-[10px] text-muted-foreground/50">{formatTime(entry.timestamp)}</span>
      </div>
      <p className="text-xs text-muted-foreground/80 font-mono leading-relaxed break-all">
        {entry.content}
      </p>
    </div>
  </motion.div>
)

export const LogPanel: React.FC = () => {
  const { logs, agents } = useChatStore()
  const [filter, setFilter] = useState<LogEntry['type'] | 'all'>('all')
  const [collapsed, setCollapsed] = useState(false)

  const filteredLogs = filter === 'all' ? logs : logs.filter((l) => l.type === filter)

  const counts = logs.reduce(
    (acc, l) => {
      acc[l.type] = (acc[l.type] || 0) + 1
      return acc
    },
    {} as Record<string, number>
  )

  if (collapsed) {
    return (
      <div className="w-10 border-l border-border/50 bg-card/50 flex flex-col items-center py-3 gap-3">
        <Terminal className="h-4 w-4 text-muted-foreground" />
        <button onClick={() => setCollapsed(false)} className="rotate-90 hover:text-foreground transition-colors">
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>
        <div className="h-px w-4 bg-border" />
        {(Object.entries(counts) as [LogEntry['type'], number][]).map(([type, count]) => (
          <div
            key={type}
            className="flex flex-col items-center gap-1 cursor-pointer"
            onClick={() => { setFilter(type); setCollapsed(false) }}
          >
            <span className="text-[10px] font-mono" style={{ color: logColors[type] }}>{count}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <motion.aside
      initial={{ x: 280, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="w-72 shrink-0 border-l border-border/50 bg-card/50 flex flex-col"
    >
      {/* Header */}
      <div className="p-4 border-b border-border/50 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <Terminal className="h-3 w-3" />
          实时日志
        </h2>
        <button onClick={() => setCollapsed(true)} className="hover:text-foreground transition-colors">
          <ChevronDown className="h-3 w-3 text-muted-foreground rotate-90" />
        </button>
      </div>

      {/* Filter tabs */}
      <div className="px-3 pt-2 flex gap-1 flex-wrap">
        {(['all', 'info', 'think', 'tool', 'error', 'success'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'text-[10px] px-2 py-1 rounded-md transition-colors',
              filter === f
                ? 'bg-primary/20 text-primary'
                : 'text-muted-foreground hover:bg-secondary/60'
            )}
          >
            {f === 'all' ? '全部' : f}
            {counts[f] ? ` (${counts[f]})` : ''}
          </button>
        ))}
      </div>

      {/* Log list */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground/50">
              暂无日志
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {filteredLogs.map((entry) => (
                <LogItem key={entry.id} entry={entry} />
              ))}
            </AnimatePresence>
          )}
        </div>
      </ScrollArea>

      {/* Agent status footer */}
      <div className="p-3 border-t border-border/50 space-y-1.5">
        <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wider mb-2">Agent 状态</p>
        {agents.map((agent) => (
          <div key={agent.id} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: agent.color }}
              />
              <span className="text-[10px] text-muted-foreground">{agent.name}</span>
            </div>
            <span
              className="text-[10px] font-mono"
              style={{ color: agent.color + '99' }}
            >
              {agent.status}
            </span>
          </div>
        ))}
      </div>
    </motion.aside>
  )
}
