/**
 * Hermes Agent — Agent Timeline Panel
 * 实时显示所有 Agent 的思考过程、执行步骤、Token 流
 */
import React, { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Brain, Zap, Hash, Terminal,
  ChevronRight, Clock, ArrowDown, CheckCircle2,
  XCircle, Loader2, Network
} from 'lucide-react'
import type { AgentId, TimelineEvent } from '../../types/multiagent'
import { useChatStore, AGENT_REGISTRY } from '../../lib/store'
import { cn } from '../../lib/utils'

// ── Event Type Config ────────────────────────────────────────
const EVENT_CONFIG: Record<TimelineEvent['type'], {
  icon: React.ReactNode
  color: string
  bg: string
  label: string
}> = {
  search: {
    icon: <Search className="h-2.5 w-2.5" />,
    color: '#38bdf8',
    bg: 'rgba(56,189,248,0.1)',
    label: '搜索'
  },
  reason: {
    icon: <Brain className="h-2.5 w-2.5" />,
    color: '#a78bfa',
    bg: 'rgba(167,139,250,0.1)',
    label: '推理'
  },
  api: {
    icon: <Zap className="h-2.5 w-2.5" />,
    color: '#fbbf24',
    bg: 'rgba(251,191,36,0.1)',
    label: 'API'
  },
  token: {
    icon: <Hash className="h-2.5 w-2.5" />,
    color: '#34d399',
    bg: 'rgba(52,211,153,0.1)',
    label: 'Token'
  },
  tool: {
    icon: <Terminal className="h-2.5 w-2.5" />,
    color: '#f87171',
    bg: 'rgba(248,113,113,0.1)',
    label: '工具'
  },
  step: {
    icon: <ArrowDown className="h-2.5 w-2.5" />,
    color: '#8b949e',
    bg: 'rgba(139,148,158,0.1)',
    label: '步骤'
  }
}

const STATUS_DOT = {
  idle: 'bg-white/20',
  thinking: 'bg-neon-purple animate-pulse',
  running: 'bg-neon-blue animate-pulse',
  complete: 'bg-neon-green',
  error: 'bg-neon-red'
} as const

// ── Single Timeline Entry ────────────────────────────────────
const TimelineEntry: React.FC<{
  event: TimelineEvent
  agent: { icon: string; name: string; color: string }
  isLatest: boolean
  baseTime: number
}> = ({ event, agent, isLatest, baseTime }) => {
  const cfg = EVENT_CONFIG[event.type]
  const delay = ((event.timestamp - baseTime) / 1000).toFixed(1)

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="relative pl-6 py-1.5"
    >
      {/* Connector line */}
      <div className="absolute left-[7px] top-0 bottom-0 w-px bg-white/5" />

      {/* Event dot */}
      <motion.div
        className="absolute left-0 top-2.5 h-3.5 w-3.5 rounded-full flex items-center justify-center"
        style={{ background: cfg.bg, border: `1.5px solid ${cfg.color}` }}
        animate={isLatest && event.type === 'reason' ? { scale: [1, 1.3, 1], opacity: [1, 0.6, 1] } : {}}
        transition={isLatest && event.type === 'reason' ? { duration: 0.8, repeat: Infinity } : {}}
      >
        <span style={{ color: cfg.color }}>{cfg.icon}</span>
      </motion.div>

      {/* Content */}
      <div className="flex items-start gap-2 group">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[9px] text-white/20 font-mono">+{delay}s</span>
            <span className="text-[10px] text-white/30">{agent.name}</span>
            <span className="text-[9px] px-1 py-px rounded" style={{ color: cfg.color, background: cfg.bg }}>
              {cfg.label}
            </span>
          </div>
          <p className="text-xs text-white/70 leading-snug truncate">{event.label}</p>
          {event.detail && (
            <p className="text-[10px] text-white/30 mt-0.5 font-mono truncate">{event.detail}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {event.tokens && (
            <span className="text-[9px] text-neon-green/70 font-mono">{event.tokens} T</span>
          )}
          {event.duration && (
            <span className="text-[9px] text-white/30 font-mono">{event.duration}ms</span>
          )}
        </div>
      </div>
    </motion.div>
  )
}

// ── Agent Summary Card ───────────────────────────────────────
const AgentSummaryCard: React.FC<{
  agentId: AgentId
  isActive: boolean
  onClick: () => void
}> = ({ agentId, isActive, onClick }) => {
  const agent = AGENT_REGISTRY[agentId]
  const { agents } = useChatStore()
  const node = agents[agentId]
  const status = node.status

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      className={cn(
        'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-left',
        isActive ? 'bg-white/8 border border-white/15' : 'hover:bg-white/5 border border-transparent'
      )}
    >
      <div
        className={cn('h-2 w-2 rounded-full shrink-0', STATUS_DOT[status])}
        style={status !== 'idle' ? { background: agent.color } : undefined}
      />
      <span className="text-base">{agent.icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-foreground truncate">{agent.name}</p>
        <p className="text-[9px] text-white/30 truncate">
          {node.status === 'idle' ? agent.role :
           node.status === 'running' ? (node.currentTask?.slice(0, 20) + '...' || '运行中') :
           node.status === 'thinking' ? '深度思考中...' :
           node.status === 'complete' ? `完成 · ${node.timeline.length} 步` :
           node.status === 'error' ? '执行出错' : ''}
        </p>
      </div>
      {node.timeline.length > 0 && (
        <span className="text-[9px] text-white/20 shrink-0">
          {node.timeline.length}
        </span>
      )}
    </motion.button>
  )
}

// ── Token Stream Visualization ────────────────────────────────
const TokenStreamBar: React.FC<{ agentId: AgentId }> = ({ agentId }) => {
  const { agents } = useChatStore()
  const node = agents[agentId]
  const outputLen = (node.output ?? '').length

  if (node.status !== 'running' && node.status !== 'thinking') return null

  // Simulate token streaming with animated bars
  const bars = 12
  return (
    <div className="px-3 pb-2">
      <div className="flex items-center gap-0.5 h-4">
        {Array.from({ length: bars }).map((_, i) => (
          <motion.div
            key={i}
            className="flex-1 rounded-sm"
            style={{ background: `${agent.color}88` }}
            animate={{
              height: [4, Math.random() * 12 + 4, 4],
              opacity: [0.3, 0.8, 0.3]
            }}
            transition={{
              duration: 0.4 + Math.random() * 0.3,
              repeat: Infinity,
              delay: i * 0.05,
              ease: 'easeInOut'
            }}
          />
        ))}
      </div>
      <div className="flex justify-between text-[9px] text-white/20 mt-1">
        <span>Token Stream</span>
        <span>~{outputLen} chars</span>
      </div>
    </div>
  )
}

// ── Main Timeline Panel ─────────────────────────────────────
export const AgentTimeline: React.FC = () => {
  const { agents, isMultiAgentMode, workflow } = useChatStore()
  const [selectedAgent, setSelectedAgent] = React.useState<AgentId | null>('hermes-alpha')

  const allAgents = Object.keys(AGENT_REGISTRY) as AgentId[]
  const activeAgents = allAgents.filter((id) => agents[id].status !== 'idle' || id === selectedAgent)
  const hasActivity = activeAgents.some((id) => agents[id].timeline.length > 0)

  const selectedNode = selectedAgent ? agents[selectedAgent] : null
  const selectedReg = selectedAgent ? AGENT_REGISTRY[selectedAgent] : null

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 shrink-0">
        <div className="flex items-center gap-2">
          <Network className="h-3.5 w-3.5 text-white/40" />
          <span className="text-xs font-medium text-white/60">Agent Timeline</span>
        </div>
        {workflow && (
          <div className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full bg-neon-blue/10 border border-neon-blue/20 text-neon-blue">
            <motion.div
              className="h-1 w-1 rounded-full bg-neon-blue"
              animate={{ scale: [1, 1.5, 1] }}
              transition={{ duration: 0.5, repeat: Infinity }}
            />
            {workflow.nodes.filter(n => n.status === 'running').length} 运行中
          </div>
        )}
      </div>

      {/* Agent selector tabs */}
      <div className="flex gap-1 px-3 py-2 border-b border-white/5 shrink-0 overflow-x-auto scrollbar-thin">
        {allAgents.map((id) => (
          <AgentSummaryCard
            key={id}
            agentId={id}
            isActive={selectedAgent === id}
            onClick={() => setSelectedAgent(id)}
          />
        ))}
      </div>

      {/* Selected agent detail */}
      <AnimatePresence mode="wait">
        {selectedAgent && selectedNode && selectedReg && (
          <motion.div
            key={selectedAgent}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex-1 overflow-hidden flex flex-col"
          >
            {/* Agent header */}
            <div className="px-4 py-3 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">{selectedReg.icon}</span>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{selectedReg.name}</h3>
                  <p className="text-[10px] text-white/40">{selectedReg.role}</p>
                </div>
              </div>
              {/* Status + progress */}
              <div className="flex items-center gap-2">
                <div className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[selectedNode.status])} />
                <span className="text-[10px] text-white/50">
                  {selectedNode.status === 'idle' ? '待机中' :
                   selectedNode.status === 'running' ? `运行中 · ${selectedNode.progress}%` :
                   selectedNode.status === 'thinking' ? '深度思考中' :
                   selectedNode.status === 'complete' ? '已完成' :
                   '出错'}
                </span>
                {selectedNode.startedAt && (
                  <span className="text-[10px] text-white/20 ml-auto">
                    {selectedNode.finishedAt
                      ? `${((selectedNode.finishedAt - selectedNode.startedAt) / 1000).toFixed(1)}s`
                      : `${((Date.now() - selectedNode.startedAt) / 1000).toFixed(0)}s`
                    }
                  </span>
                )}
              </div>
              {selectedNode.status === 'running' && (
                <div className="mt-2 h-1 bg-white/5 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: selectedReg.color }}
                    animate={{ width: `${selectedNode.progress}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              )}
            </div>

            {/* Token stream visualization */}
            <TokenStreamBar agentId={selectedAgent} />

            {/* Timeline events */}
            <div className="flex-1 overflow-y-auto px-3 py-2">
              {selectedNode.timeline.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="mb-3"
                  >
                    {selectedNode.status === 'running' ? (
                      <div className="h-8 w-8 rounded-xl bg-neon-blue/10 border border-neon-blue/20 flex items-center justify-center">
                        <Loader2 className="h-4 w-4 text-neon-blue animate-spin" />
                      </div>
                    ) : selectedNode.status === 'thinking' ? (
                      <div className="h-8 w-8 rounded-xl bg-neon-purple/10 border border-neon-purple/20 flex items-center justify-center">
                        <Brain className="h-4 w-4 text-neon-purple animate-pulse" />
                      </div>
                    ) : (
                      <div className="h-8 w-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <Clock className="h-4 w-4 text-white/20" />
                      </div>
                    )}
                  </motion.div>
                  <p className="text-xs text-white/30">
                    {selectedNode.status === 'running' ? 'Agent 正在执行任务...' :
                     selectedNode.status === 'thinking' ? '深度思考中...' :
                     selectedNode.status === 'complete' ? '执行完成，无额外记录' :
                     '等待任务启动'}
                  </p>
                </div>
              ) : (
                <div className="space-y-0">
                  {selectedNode.timeline.map((event, idx) => (
                    <TimelineEntry
                      key={event.id}
                      event={event}
                      agent={{ icon: selectedReg.icon, name: selectedReg.name, color: selectedReg.color }}
                      isLatest={idx === selectedNode.timeline.length - 1}
                      baseTime={selectedNode.startedAt ?? event.timestamp}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Output preview */}
            {selectedNode.output && (
              <div className="px-3 pb-3 shrink-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-white/30">输出预览</span>
                  <span className="text-[9px] text-white/20">{selectedNode.output.length} chars</span>
                </div>
                <div className="rounded-lg bg-white/3 border border-white/5 p-2 max-h-20 overflow-hidden">
                  <p className="text-[10px] text-white/40 font-mono leading-relaxed">
                    {selectedNode.output.slice(0, 200)}...
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
