/**
 * Hermes Agent — Multi-Agent Types
 */

export type AgentId = 'hermes-alpha' | 'research' | 'trend' | 'ranking' | 'strategy'

export type AgentStatus = 'idle' | 'thinking' | 'running' | 'complete' | 'error'

export type ToolStatus = 'pending' | 'running' | 'done' | 'error'

export interface ToolCall {
  id: string
  name: string
  args: Record<string, unknown>
  result?: string
  status: ToolStatus
  duration?: number
  timestamp: number
}

export interface TimelineEvent {
  id: string
  agentId: AgentId
  type: 'search' | 'reason' | 'api' | 'token' | 'tool' | 'step'
  label: string
  detail?: string
  duration?: number
  tokens?: number
  timestamp: number
}

export interface AgentNode {
  id: AgentId
  name: string
  icon: string
  color: string
  status: AgentStatus
  role: string
  description: string
  tools: string[]
  currentTask?: string
  progress: number // 0-100
  output?: string
  error?: string
  startedAt?: number
  finishedAt?: number
  timeline: TimelineEvent[]
}

export interface WorkflowEdge {
  id: string
  from: AgentId
  to: AgentId
  label?: string
}

export interface WorkflowRun {
  id: string
  nodes: AgentNode[]
  edges: WorkflowEdge[]
  status: 'idle' | 'running' | 'complete' | 'error'
  createdAt: number
  finishedAt?: number
  input: string
  result?: string
}

export interface FileAttachment {
  id: string
  name: string
  type: string
  size: number
  dataUrl?: string
  textContent?: string
  status: 'uploading' | 'ready' | 'error'
  progress?: number
}

export interface AgentMessage {
  id: string
  role: 'user' | 'assistant' | 'agent'
  agentId?: AgentId
  content: string
  thinking?: string
  toolCalls?: ToolCall[]
  timestamp: number
  isStreaming?: boolean
  attachments?: FileAttachment[]
  metadata?: {
    tokens?: number
    model?: string
    duration?: number
  }
}
