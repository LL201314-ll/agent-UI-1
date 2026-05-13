/**
 * Hermes Agent — Workflow Canvas
 * 可视化 DAG 工作流 + 节点状态动画
 */
import React, { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play, Pause, RotateCcw, Zap, GitBranch,
  CheckCircle2, XCircle, Loader2, Brain, Clock
} from 'lucide-react'
import type { AgentNode, WorkflowRun, AgentId } from '../../types/multiagent'
import { useChatStore, AGENT_REGISTRY } from '../../lib/store'
import { cn } from '../../lib/utils'

// ── Status Colors ───────────────────────────────────────────
const STATUS_CONFIG = {
  idle: { label: '待机', color: '#6b7280', bg: 'rgba(107,114,128,0.15)', border: 'rgba(107,114,128,0.3)', glow: 'none' },
  thinking: { label: '思考中', color: '#a78bfa', bg: 'rgba(167,139,250,0.15)', border: 'rgba(167,139,250,0.4)', glow: '0 0 20px rgba(167,139,250,0.3)' },
  running: { label: '运行中', color: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.4)', glow: '0 0 20px rgba(56,189,248,0.3)' },
  complete: { label: '完成', color: '#34d399', bg: 'rgba(52,211,153,0.15)', border: 'rgba(52,211,153,0.4)', glow: '0 0 20px rgba(52,211,153,0.2)' },
  error: { label: '错误', color: '#f87171', bg: 'rgba(248,113,113,0.15)', border: 'rgba(248,113,113,0.4)', glow: '0 0 20px rgba(248,113,113,0.3)' }
} as const

// ── SVG Edge ────────────────────────────────────────────────
const WorkflowEdge: React.FC<{
  from: { x: number; y: number }
  to: { x: number; y: number }
  active: boolean
  progress: number
}> = ({ from, to, active, progress }) => {
  const midX = (from.x + to.x) / 2
  const path = `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`
  const pathLen = Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2) * 1.2

  return (
    <g>
      {/* Shadow glow */}
      {active && (
        <path
          d={path}
          fill="none"
          stroke="url(#edge-glow)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.4"
        />
      )}
      {/* Background track */}
      <path
        d={path}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="6 4"
      />
      {/* Active progress */}
      {active && (
        <motion.path
          d={path}
          fill="none"
          stroke="url(#edge-gradient)"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: progress / 100 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          style={{ strokeDasharray: `${pathLen}`, strokeDashoffset: 0 }}
        />
      )}
      {/* Arrow head */}
      <circle
        cx={to.x}
        cy={to.y}
        r="3"
        fill={active ? '#38bdf8' : 'rgba(255,255,255,0.1)'}
      />
    </g>
  )
}

// ── Agent Node Card ─────────────────────────────────────────
const AgentNodeCard: React.FC<{
  node: AgentNode
  position: { x: number; y: number }
  isActive: boolean
  isNext: boolean
  index: number
  onClick: () => void
}> = ({ node, position, isActive, isNext, index, onClick }) => {
  const cfg = STATUS_CONFIG[node.status]
  const isComplete = node.status === 'complete'
  const isError = node.status === 'error'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4, ease: 'easeOut' }}
      style={{ left: position.x, top: position.y }}
      className="absolute w-[200px] cursor-pointer select-none"
      onClick={onClick}
    >
      <motion.div
        animate={{
          borderColor: isActive ? cfg.border : 'rgba(255,255,255,0.08)',
          boxShadow: isActive ? cfg.glow : 'none',
          scale: isNext ? 1.03 : 1
        }}
        transition={{ duration: 0.3 }}
        className={cn(
          'relative rounded-2xl border backdrop-blur-sm overflow-hidden',
          'transition-all duration-300',
          cfg.bg
        )}
      >
        {/* Status stripe */}
        <motion.div
          className="h-0.5 w-full"
          style={{ background: cfg.color }}
          animate={node.status === 'running' ? {
            background: ['linear-gradient(90deg,#38bdf8,#a78bfa,#38bdf8)'],
            backgroundSize: ['200% 100%'],
            backgroundPosition: ['100% 0'],
          } : {}}
          transition={node.status === 'running' ? {
            backgroundPosition: { duration: 2, repeat: Infinity, ease: 'linear' }
          } : { duration: 0 }}
        />

        <div className="p-3.5">
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <motion.span
                className="text-lg"
                animate={node.status === 'thinking' ? { scale: [1, 1.15, 1] } : {}}
                transition={node.status === 'thinking' ? { duration: 1.5, repeat: Infinity } : {}}
              >
                {node.icon}
              </motion.span>
              <div>
                <p className="text-xs font-semibold text-foreground leading-tight">{node.name}</p>
                <p className="text-[10px]" style={{ color: cfg.color }}>{cfg.label}</p>
              </div>
            </div>
            {isComplete && <CheckCircle2 className="h-4 w-4 text-neon-green" />}
            {isError && <XCircle className="h-4 w-4 text-neon-red" />}
            {node.status === 'running' && (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              >
                <Loader2 className="h-4 w-4 text-neon-blue" />
              </motion.div>
            )}
          </div>

          {/* Task preview */}
          {node.currentTask && (
            <p className="text-[10px] text-white/40 truncate mb-2 leading-tight">
              {node.currentTask.slice(0, 40)}{node.currentTask.length > 40 ? '...' : ''}
            </p>
          )}

          {/* Progress bar */}
          {node.status === 'running' && (
            <div className="mt-1.5">
              <div className="flex justify-between text-[9px] text-white/30 mb-0.5">
                <span>进度</span>
                <span style={{ color: cfg.color }}>{node.progress}%</span>
              </div>
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: `linear-gradient(90deg, ${cfg.color}, ${cfg.color}88)` }}
                  animate={{ width: `${node.progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>
          )}

          {/* Timeline count */}
          {node.timeline.length > 0 && (
            <div className="flex items-center gap-1 mt-1.5 text-[9px] text-white/30">
              <Clock className="h-2.5 w-2.5" />
              {node.timeline.length} 步
            </div>
          )}

          {/* Duration */}
          {node.startedAt && (
            <p className="text-[9px] text-white/20 mt-1">
              {node.finishedAt
                ? `耗时 ${((node.finishedAt - node.startedAt) / 1000).toFixed(1)}s`
                : `进行中 ${((Date.now() - node.startedAt) / 1000).toFixed(0)}s`
              }
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Workflow Canvas ─────────────────────────────────────────
export const WorkflowCanvas: React.FC = () => {
  const { agents, workflow, isMultiAgentMode, resetAllAgents } = useChatStore()
  const [selectedAgent, setSelectedAgent] = useState<AgentId | null>(null)

  const activeAgents = Object.values(agents).filter((a) => a.status !== 'idle' || isMultiAgentMode)
  const runningAgents = activeAgents.filter((a) => a.status === 'running' || a.status === 'thinking')
  const completedAgents = activeAgents.filter((a) => a.status === 'complete')
  const nextAgent = runningAgents.length > 0
    ? runningAgents[0]
    : activeAgents[completedAgents.length] ?? null

  // Compute node positions (horizontal flow)
  const positions = useMemo(() => {
    const arr = activeAgents
    const nodeW = 200
    const nodeH = 120
    const gapX = 100
    const gapY = 80
    const startX = 40
    const startY = 20

    return arr.map((node, i) => ({
      id: node.id,
      x: startX + i * (nodeW + gapX),
      y: startY + Math.floor(i / 2) * (nodeH + gapY),
      status: node.status
    }))
  }, [activeAgents])

  const posMap = Object.fromEntries(positions.map((p) => [p.id, p]))

  if (!isMultiAgentMode) {
    return (
      <div className="flex flex-col h-full items-center justify-center text-center px-8">
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="mb-4"
        >
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-neon-blue/20 to-neon-purple/20 blur-xl" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
              <GitBranch className="h-7 w-7 text-white/30" />
            </div>
          </div>
        </motion.div>
        <h3 className="text-sm font-medium text-white/40 mb-1.5">多 Agent 模式未激活</h3>
        <p className="text-xs text-white/20 max-w-xs">
          在底部输入框输入任务，选择多 Agent 模式后可激活 Research · Trend · Ranking · Strategy Agent 协作工作流
        </p>
        <div className="flex gap-2 mt-4 flex-wrap justify-center">
          {(['research', 'trend', 'ranking', 'strategy'] as AgentId[]).map((id) => (
            <div key={id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] text-white/30">
              <span>{AGENT_REGISTRY[id].icon}</span>
              <span>{AGENT_REGISTRY[id].name}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full overflow-auto p-4">
      {/* SVG for edges */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
        <defs>
          <linearGradient id="edge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
          <filter id="edge-glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {positions.map((pos, i) => {
          const nextPos = positions[i + 1]
          if (!nextPos) return null
          const isActive = activeAgents[i]?.status === 'running' || activeAgents[i]?.status === 'complete'
          return (
            <WorkflowEdge
              key={`${pos.id}-${nextPos.id}`}
              from={{ x: pos.x + 200, y: pos.y + 60 }}
              to={{ x: nextPos.x, y: nextPos.y + 60 }}
              active={isActive}
              progress={activeAgents[i]?.progress ?? 0}
            />
          )
        })}
      </svg>

      {/* Agent nodes */}
      <div className="relative" style={{ width: positions.length * 300, height: Math.ceil(positions.length / 2) * 200 }}>
        {activeAgents.map((node, i) => (
          <AgentNodeCard
            key={node.id}
            node={node}
            position={posMap[node.id] ?? { x: 0, y: 0 }}
            isActive={node.status === 'running' || node.status === 'thinking'}
            isNext={nextAgent?.id === node.id}
            index={i}
            onClick={() => setSelectedAgent(node.id === selectedAgent ? null : node.id)}
          />
        ))}
      </div>

      {/* Selected agent detail overlay */}
      <AnimatePresence>
        {selectedAgent && agents[selectedAgent] && (
          <AgentNodeDetail
            agent={agents[selectedAgent]}
            onClose={() => setSelectedAgent(null)}
          />
        )}
      </AnimatePresence>

      {/* Reset button */}
      <button
        onClick={resetAllAgents}
        className="absolute bottom-4 right-4 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white/40 hover:text-white/70 hover:bg-white/10 transition-all"
      >
        <RotateCcw className="h-3 w-3" />
        重置
      </button>
    </div>
  )
}

// ── Agent Node Detail Overlay ────────────────────────────────
const AgentNodeDetail: React.FC<{ agent: AgentNode; onClose: () => void }> = ({
  agent,
  onClose
}) => {
  const cfg = STATUS_CONFIG[agent.status]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="absolute bottom-16 left-4 right-4 max-h-64 rounded-2xl border border-white/10 bg-[#0d1117]/95 backdrop-blur-xl overflow-hidden z-50"
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-lg">{agent.icon}</span>
          <span className="text-sm font-semibold text-foreground">{agent.name}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full border" style={{ color: cfg.color, borderColor: cfg.border, background: cfg.bg }}>
            {cfg.label}
          </span>
        </div>
        <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
          ✕
        </button>
      </div>

      <div className="p-4 overflow-y-auto max-h-44 space-y-1">
        {agent.timeline.length === 0 ? (
          <p className="text-xs text-white/20 text-center py-4">暂无执行记录</p>
        ) : (
          agent.timeline.map((event) => (
            <div key={event.id} className="flex items-center gap-2.5 text-xs py-1 border-b border-white/5 last:border-0">
              <span className="text-[9px] text-white/30 w-16 shrink-0">
                +{((event.timestamp - (agent.startedAt ?? event.timestamp)) / 1000).toFixed(1)}s
              </span>
              <span className={cn(
                'h-1.5 w-1.5 rounded-full shrink-0',
                event.type === 'search' ? 'bg-neon-blue' :
                event.type === 'reason' ? 'bg-neon-purple' :
                event.type === 'api' ? 'bg-neon-yellow' :
                event.type === 'token' ? 'bg-neon-green' : 'bg-white/30'
              )} />
              <span className="text-white/60">{event.label}</span>
              {event.tokens && <span className="text-neon-green/60 ml-auto">{event.tokens} tokens</span>}
              {event.duration && <span className="text-white/30 ml-auto">{event.duration}ms</span>}
            </div>
          ))
        )}
      </div>
    </motion.div>
  )
}
