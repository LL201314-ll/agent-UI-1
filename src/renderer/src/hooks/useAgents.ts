import { useState, useCallback } from 'react'
import { Agent } from '../types'

// 默认 Agent 列表
const defaultAgents: Agent[] = [
  {
    id: 'agent-1',
    name: 'Claude',
    description: 'Anthropic Claude AI Assistant',
    status: 'idle',
    createdAt: Date.now()
  },
  {
    id: 'agent-2',
    name: 'GPT-4',
    description: 'OpenAI GPT-4 Assistant',
    status: 'idle',
    createdAt: Date.now() - 1000
  },
  {
    id: 'agent-3',
    name: 'Gemini',
    description: 'Google Gemini Pro',
    status: 'idle',
    createdAt: Date.now() - 2000
  }
]

export function useAgents() {
  const [agents, setAgents] = useState<Agent[]>(defaultAgents)
  const [activeAgentId, setActiveAgentId] = useState<string>('agent-1')

  const activeAgent = agents.find(a => a.id === activeAgentId) || agents[0]

  const addAgent = useCallback((agent: Omit<Agent, 'id' | 'createdAt' | 'status'>) => {
    const newAgent: Agent = {
      ...agent,
      id: `agent-${Date.now()}`,
      status: 'idle',
      createdAt: Date.now()
    }
    setAgents(prev => [...prev, newAgent])
    return newAgent
  }, [])

  const removeAgent = useCallback((id: string) => {
    setAgents(prev => prev.filter(a => a.id !== id))
    if (activeAgentId === id) {
      setActiveAgentId(agents[0]?.id || '')
    }
  }, [activeAgentId, agents])

  const updateAgentStatus = useCallback((id: string, status: Agent['status']) => {
    setAgents(prev => prev.map(a => 
      a.id === id ? { ...a, status } : a
    ))
  }, [])

  return {
    agents,
    activeAgent,
    activeAgentId,
    setActiveAgentId,
    addAgent,
    removeAgent,
    updateAgentStatus
  }
}