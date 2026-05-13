/**
 * Hermes Agent — Agent Sidebar
 * 左侧 Agent 工作区，显示 5 个 Agent 状态卡片
 */
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bot, Brain, TrendingUp, Trophy, Target,
  CheckCircle2, XCircle, Loader2, RotateCcw, Network
} from 'lucide-react'
import { useChatStore, AGENT_REGISTRY } from '../../lib/store'
import { cn } from '../../lib/utils'
import type { AgentId, AgentNode } from '../../types/multiagent'

const AGENT_ICONS: Record<AgentId, React.ReactNode> = {
  'hermes-alpha': <Bot className="h-4 w-4" />,
  'research': <Brain className="h-4 w-4" />,
  'trend': <TrendingUp className="h-4 w-4" />,
  'ranking': <Trophy className="h-4 w-4" />,
  'strategy': <Target className="h-4 w-4" />
}

const STATUS_STYLES = {
  idle: { label: '待机', dot: 'bg-white/20', pulse: false, color: '#6b7280' },
  thinking: { label: '思考中', dot: 'bg-neon-purple', pulse: true, color: '#a78bfa' },
  running: { label: '运行中', dot: 'bg-neon-blue', pulse: true, color: '#38bdf8' },
  complete: { label: '完成', dot: 'bg-neon-green', pulse: false, color: '#34d399' },
  error: { label: '错误', dot: 'bg-neon-red', pulse: false, color: '#f87171' }
} as const

// ── Single Agent Status Card ─────────────────────────────────
const AgentCard: React.FC<{ id: AgentId; isActive: boolean; onClick: () => void }> = ({
  id,
  isActive,
  onClick
}) => {
  const { agents } = useChatStore()
  const node = agents[id]
  const reg = AGENT_REGISTRY[id]
  const style = STATUS_STYLES[node.status]
  const isWorking = node.status === 'running' || node.status === 'thinking'

  return (
    <motion.button
      onClick={onClick}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        'w-full text-left rounded-xl border p-3 transition-all duration-200 group',
        isActive
          ? 'bg-white/6 border-white/15 shadow-lg'
          : 'bg-transparent border-white/5 hover:bg-white/3 hover:border-white/10'
      )}
      style={isActive ? {
        boxShadow: `0 0 20px ${reg.color}15, 0 0 40px ${reg.color}08`
      } : {}}
    >
      {/* Top row */}
      <div className="flex items-center gap-2.5 mb-2">
        {/* Avatar */}
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all"
          style={{
            background: `${reg.color}12`,
            borderColor: isActive ? `${reg.color}50` : `${reg.color}20`,
            color: reg.color
          }}
        >
          <motion.div
            animate={isWorking ? { rotate: 360 } : { rotate: 0 }}
            transition={isWorking ? { duration: 3, repeat: Infinity, ease: 'linear' } : {}}
          >
            {style.pulse ? (
              <Loader2 className="h-4 w-4" />
            ) : (
              AGENT_ICONS[id]
            )}
          </motion.div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-foreground">{reg.name}</span>
            {node.status === 'complete' && (
              <CheckCircle2 className="h-3 w-3 text-neon-green/70" />
            )}
            {node.status === 'error' && (
              <XCircle className="h-3 w-3 text-neon-red/70" />
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <motion.div
              className={cn('h-1.5 w-1.5 rounded-full', style.dot)}
              animate={style.pulse ? { opacity: [1, 0.3, 1], scale: [1, 0.7, 1] } : {}}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
            <span className="text-[10px]" style={{ color: style.color }}>{style.label}</span>
          </div>
        </div>

        {/* Icon */}
        <span className="text-base opacity-40 group-hover:opacity-70 transition-opacity">
          {reg.icon}
        </span>
      </div>

      {/* Task preview */}
      {node.currentTask && (
        <p className="text-[10px] text-white/30 truncate mb-2 leading-tight">
          {node.currentTask}
        </p>
      )}

      {/* Progress bar */}
      {isWorking && (
        <div className="mt-1">
          <div className="flex justify-between text-[9px] text-white/30 mb-0.5">
            <span>进度</span>
            <span style={{ color: style.color }}>{node.progress}%</span>
          </div>
          <div className="h-1 bg-white/5 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${reg.color}, ${reg.color}88)` }}
              animate={{ width: `${node.progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
      )}

      {/* Timeline count */}
      {node.timeline.length > 0 && (
        <div className="flex items-center gap-2 mt-1.5 text-[9px] text-white/25">
          <Network className="h-2.5 w-2.5" />
          <span>{node.timeline.length} 步执行</span>
          {node.startedAt && (
            <span className="ml-auto">
              {node.finishedAt
                ? `${((node.finishedAt - node.startedAt) / 1000).toFixed(1)}s`
                : `${((Date.now() - node.startedAt) / 1000).toFixed(0)}s`
              }
            </span>
          )}
        </div>
      )}
    </motion.button>
  )
}

// ── Agent Sidebar ─────────────────────────────────────────────
export const AgentSidebar: React.FC = () => {
  const { agents, resetAllAgents, isMultiAgentMode, workflow } = useChatStore()
  const agentIds = Object.keys(AGENT_REGISTRY) as AgentId[]

  // Count stats
  const runningCount = agentIds.filter((id) => agents[id].status === 'running').length
  const thinkingCount = agentIds.filter((id) => agents[id].status === 'thinking').length
  const completeCount = agentIds.filter((id) => agents[id].status === 'complete').length
  const errorCount = agentIds.filter((id) => agents[id].status === 'error').length

  return (
    <motion.aside
      initial={{ x: -260, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="w-[240px] shrink-0 border-r border-white/5 bg-[#0d1117]/60 flex flex-col"
    >
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <h2 className="text-xs font-semibold text-white/40 uppercase tracking-wider flex items-center gap-2">
          <Bot className="h-3 w-3" />
          Agent 工作区
        </h2>
        {isMultiAgentMode && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-neon-blue/10 border border-neon-blue/20 text-[10px] text-neon-blue"
          >
            <motion.div
              className="h-1.5 w-1.5 rounded-full bg-neon-blue"
              animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 0.5, repeat: Infinity }}
            />
            多 Agent 模式
          </motion.div>
        )}
      </div>

      {/* Agent cards */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {agentIds.map((id) => (
          <AgentCard key={id} id={id} isActive={isMultiAgentMode} onClick={() => {}} />
        ))}
      </div>

      {/* Stats bar */}
      {(runningCount + thinkingCount + completeCount + errorCount) > 0 && (
        <div className="px-3 py-2 border-t border-white/5 flex items-center gap-2">
          {runningCount > 0 && (
            <span className="flex items-center gap-0.5 text-[9px] text-neon-blue/70">
              <motion.div className="h-1 w-1 rounded-full bg-neon-blue" animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 0.5, repeat: Infinity }} />
              {runningCount}运行
            </span>
          )}
          {thinkingCount > 0 && (
            <span className="flex items-center gap-0.5 text-[9px] text-neon-purple/70">
              <div className="h-1 w-1 rounded-full bg-neon-purple" />
              {thinkingCount}思考
            </span>
          )}
          {completeCount > 0 && (
            <span className="text-[9px] text-neon-green/70">{completeCount}完成</span>
          )}
          {errorCount > 0 && (
            <span className="text-[9px] text-neon-red/70">{errorCount}错误</span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="p-2.5 border-t border-white/5 space-y-1">
        <button
          onClick={resetAllAgents}
          className="w-full flex items-center justify-center gap-1.5 text-xs text-white/30 hover:text-white/60 hover:bg-white/5 transition-all py-2 rounded-lg"
        >
          <RotateCcw className="h-3 w-3" />
          重置所有 Agent
        </button>
      </div>
    </motion.aside>
  )
}
