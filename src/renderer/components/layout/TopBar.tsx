/**
 * Hermes Agent — Top Bar
 * 顶部状态栏：系统状态 · Agent 统计 · Token 消耗 · 时钟
 */
import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Cpu, HardDrive, Wifi, BarChart2, Network, Zap } from 'lucide-react'
import { useChatStore, AGENT_REGISTRY } from '../../lib/store'
import { cn, formatTokenCount } from '../../lib/utils'
import type { AgentId } from '../../types/multiagent'

const StatusDot: React.FC<{ color: string; label: string; sub?: string; pulse?: boolean }> = ({
  color,
  label,
  sub,
  pulse = false
}) => (
  <div className="flex items-center gap-2">
    <motion.div
      className="h-1.5 w-1.5 rounded-full"
      style={{ backgroundColor: color }}
      animate={pulse ? { opacity: [1, 0.3, 1], scale: [1, 0.7, 1] } : {}}
      transition={{ duration: 1.5, repeat: pulse ? Infinity : 0 }}
    />
    <span className="text-[11px] text-white/50">
      {label}
      {sub && <span className="ml-1 text-white/30">{sub}</span>}
    </span>
  </div>
)

export const TopBar: React.FC = () => {
  const {
    agentStatuses,
    isStreaming,
    isMultiAgentMode,
    apiCallCount,
    todayCalls,
    totalInputTokens,
    totalOutputTokens,
    workflow
  } = useChatStore()
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const agentIds = Object.keys(AGENT_REGISTRY) as AgentId[]
  const runningCount = agentIds.filter((id) => agentStatuses[id] === 'running').length
  const thinkingCount = agentIds.filter((id) => agentStatuses[id] === 'thinking').length
  const activeCount = runningCount + thinkingCount

  return (
    <motion.header
      initial={{ y: -48, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="h-11 border-b border-white/5 bg-[#0d1117]/80 backdrop-blur-md flex items-center justify-between px-4 shrink-0"
    >
      {/* Left: Logo + version */}
      <div className="flex items-center gap-2.5">
        <motion.div
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-neon-blue to-neon-purple"
          animate={{ boxShadow: [
            '0 0 12px rgba(56,189,248,0.4)',
            '0 0 24px rgba(168,85,247,0.3)',
            '0 0 12px rgba(56,189,248,0.4)'
          ] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <span className="text-xs font-bold text-white">H</span>
        </motion.div>
        <div>
          <span className="font-bold text-sm text-white/90" style={{ textShadow: '0 0 20px rgba(56,189,248,0.4)' }}>
            Hermes Agent
          </span>
          <span className="ml-1.5 text-[9px] text-white/20">v1.0</span>
        </div>
      </div>

      {/* Center: System status */}
      <div className="flex items-center gap-5">
        <StatusDot color="#34d399" label="系统" sub="在线" />

        <div className="h-3 w-px bg-white/10" />

        {/* Multi-agent indicator */}
        {isMultiAgentMode && (
          <>
            <div className="flex items-center gap-1.5">
              <motion.div
                className="h-1.5 w-1.5 rounded-full bg-neon-blue"
                animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 0.5, repeat: Infinity }}
              />
              <span className="text-[11px] text-neon-blue/80">多 Agent</span>
            </div>
            <div className="h-3 w-px bg-white/10" />
          </>
        )}

        {/* Agent stats */}
        <div className="flex items-center gap-1.5">
          <Cpu className="h-3 w-3 text-white/30" />
          <span className="text-[11px] text-white/50">
            {activeCount > 0
              ? `${activeCount} Agent ${thinkingCount > 0 ? '思考' : '运行'}中`
              : 'Agent 就绪'}
          </span>
        </div>

        <div className="h-3 w-px bg-white/10" />

        {/* Stream status */}
        <div className="flex items-center gap-1.5">
          <HardDrive className="h-3 w-3 text-white/30" />
          <span className={cn(
            'text-[11px]',
            isStreaming ? 'text-neon-blue animate-pulse' : 'text-white/50'
          )}>
            {isStreaming ? '生成中' : '待机'}
          </span>
        </div>

        {/* Workflow status */}
        {workflow && (
          <>
            <div className="h-3 w-px bg-white/10" />
            <div className="flex items-center gap-1.5">
              <Network className="h-3 w-3 text-neon-purple/70" />
              <span className="text-[11px] text-neon-purple/70">
                {workflow.nodes.filter(n => n.status === 'running').length}/{workflow.nodes.length} 运行
              </span>
            </div>
          </>
        )}
      </div>

      {/* Right: API Usage + Clock */}
      <div className="flex items-center gap-3.5">
        {/* API Stats */}
        <div className="flex items-center gap-3 text-[10px] text-white/30">
          <div className="flex items-center gap-1">
            <BarChart2 className="h-3 w-3" />
            <span>
              今日 <span className="text-neon-blue font-medium">{todayCalls}</span> 次
            </span>
          </div>
          <div className="h-3 w-px bg-white/10" />
          <div className="flex items-center gap-1.5">
            <span>In:</span>
            <span className="text-neon-purple font-medium">{formatTokenCount(totalInputTokens)}</span>
            <span className="text-white/20">/</span>
            <span>Out:</span>
            <span className="text-neon-blue font-medium">{formatTokenCount(totalOutputTokens)}</span>
          </div>
        </div>

        <div className="h-3 w-px bg-white/10" />
        <Wifi className={cn(
          'h-3 w-3',
          isStreaming ? 'text-neon-blue' : isMultiAgentMode ? 'text-neon-purple' : 'text-neon-green/50'
        )} />
        <span className="font-mono text-[11px] text-white/40 tabular-nums">
          {time.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </div>
    </motion.header>
  )
}
