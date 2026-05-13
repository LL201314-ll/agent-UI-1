import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, Plus, ChevronRight } from 'lucide-react'
import type { Agent } from '../../types'

interface AgentListProps {
  agents: Agent[]
  activeAgentId: string | null
  onSelectAgent: (id: string) => void
}

// Agent 卡片组件
function AgentCard({ 
  agent, 
  isActive, 
  onClick 
}: { 
  agent: Agent
  isActive: boolean
  onClick: () => void
}) {
  const statusColors = {
    idle: 'text-dark-400',
    thinking: 'text-cyan-400',
    running: 'text-purple-400',
    complete: 'text-green-400',
    error: 'text-red-400'
  }
  
  const statusDotColors = {
    idle: 'bg-dark-500',
    thinking: 'bg-cyan-500 animate-pulse',
    running: 'bg-purple-500 animate-pulse',
    complete: 'bg-green-500',
    error: 'bg-red-500'
  }

  return (
    <motion.button
      onClick={onClick}
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ x: 4, backgroundColor: 'rgba(255,255,255,0.05)' }}
      whileTap={{ scale: 0.98 }}
      className={`
        w-full text-left p-3 rounded-xl transition-all duration-200 border
        ${isActive 
          ? 'bg-gradient-to-r from-cyan-500/10 to-purple-500/10 border-cyan-500/30 shadow-lg shadow-cyan-500/10' 
          : 'bg-transparent border-white/5 hover:border-white/10'
        }
      `}
    >
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <motion.div 
          className={`
            w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold
            bg-gradient-to-br ${isActive ? 'from-cyan-500 to-purple-500' : 'from-dark-700 to-dark-800'}
            text-white
          `}
          animate={isActive ? { scale: [1, 1.05, 1] } : {}}
          transition={{ duration: 2, repeat: Infinity }}
        >
          {agent.name.charAt(0)}
        </motion.div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-200 truncate">{agent.name}</span>
            {isActive && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-2 h-2 rounded-full bg-cyan-400"
              />
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <motion.div
              className={`w-1.5 h-1.5 rounded-full ${statusDotColors[agent.status]}`}
            />
            <span className={`text-xs ${statusColors[agent.status]}`}>
              {agent.status === 'thinking' ? '思考中' : 
               agent.status === 'running' ? '运行中' : 
               agent.status === 'complete' ? '已完成' :
               agent.status === 'error' ? '错误' : '待机'}
            </span>
          </div>
        </div>

        {/* Arrow */}
        <ChevronRight className={`w-4 h-4 text-dark-500 transition-transform ${isActive ? 'rotate-90 text-cyan-400' : ''}`} />
      </div>

      {/* Description */}
      {agent.description && (
        <p className="mt-2 text-xs text-dark-400 line-clamp-2">{agent.description}</p>
      )}
    </motion.button>
  )
}

export function AgentList({ agents, activeAgentId, onSelectAgent }: AgentListProps) {
  const [showAdd, setShowAdd] = useState(false)

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 flex items-center gap-2">
            <Bot className="w-4 h-4 text-cyan-400" />
            Agent 列表
          </h2>
          <motion.button
            onClick={() => setShowAdd(!showAdd)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="p-1.5 rounded-lg text-dark-400 hover:text-cyan-400 hover:bg-white/5 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </motion.button>
        </div>
        <p className="text-xs text-dark-500 mt-1">选择或创建一个 Agent</p>
      </div>

      {/* Agent 列表 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence mode="popLayout">
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              isActive={agent.id === activeAgentId}
              onClick={() => onSelectAgent(agent.id)}
            />
          ))}
        </AnimatePresence>

        {agents.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-12 text-dark-500"
          >
            <Bot className="w-12 h-12 mb-3 opacity-30" />
            <p className="text-sm">暂无 Agent</p>
            <p className="text-xs mt-1">点击 + 创建第一个 Agent</p>
          </motion.div>
        )}
      </div>

      {/* Stats */}
      <div className="p-3 border-t border-white/5">
        <div className="flex items-center justify-between text-xs text-dark-500">
          <span>{agents.length} 个 Agent</span>
          <span>{agents.filter(a => a.status === 'running' || a.status === 'thinking').length} 运行中</span>
        </div>
      </div>
    </div>
  )
}