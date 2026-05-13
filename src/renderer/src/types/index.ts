// Agent types with LangGraph support
export interface TokenUsage {
  prompt: number
  completion: number
  total: number
}

export interface AgentNode {
  id: string
  name: string
  type: 'agent' | 'tool' | 'condition' | 'output'
  status: 'idle' | 'running' | 'completed' | 'error'
  config: Record<string, any>
}

export interface AgentEdge {
  id: string
  source: string
  target: string
  label?: string
}

export interface AgentWorkflow {
  nodes: AgentNode[]
  edges: AgentEdge[]
}

export interface Agent {
  id: string
  name: string
  description?: string
  status: 'idle' | 'thinking' | 'running' | 'complete' | 'error'
  workflow?: AgentWorkflow
  tokenUsage?: TokenUsage
  createdAt: number
  updatedAt: number
}

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system' | 'agent'
  content: string
  timestamp: number
  agentId?: string
  isStreaming?: boolean
  tokenUsage?: TokenUsage
}

export interface LogEntry {
  id: string
  level: 'info' | 'warn' | 'error' | 'debug'
  message: string
  timestamp: number
  source: string
  agentId?: string
  nodeId?: string
}

export interface ChatState {
  messages: Message[]
  isLoading: boolean
  activeAgentId: string | null
}

export interface AgentsState {
  agents: Agent[]
  activeAgentId: string | null
}

// API Types
export interface DeepSeekMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface DeepSeekRequest {
  model: string
  messages: DeepSeekMessage[]
  stream?: boolean
  temperature?: number
  max_tokens?: number
}

export interface DeepSeekResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: DeepSeekMessage
    finish_reason: string
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

// LangGraph Types
export interface LangGraphNode {
  id: string
  type: 'agent' | 'tool' | 'condition' | 'output' | 'input'
  data: {
    label: string
    description?: string
    agentId?: string
    toolName?: string
    condition?: string
  }
  position: { x: number; y: number }
}

export interface LangGraphEdge {
  id: string
  source: string
  target: string
  label?: string
  animated?: boolean
}

export interface LangGraphState {
  nodes: LangGraphNode[]
  edges: LangGraphEdge[]
  selectedNodeId?: string
  runningNodeId?: string
}

// Skills Types
export interface Skill {
  name: string
  description?: string
  enabled: boolean
  source?: string
}

export interface SkillsState {
  skills: Skill[]
  loading: boolean
  error?: string
}
