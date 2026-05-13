export type AgentStatus = 'idle' | 'thinking' | 'working' | 'error' | 'done'

export interface Agent {
  id: string
  name: string
  emoji: string
  color: string
  status: AgentStatus
  description: string
  task?: string
  progress?: number
}

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  timestamp: number
  agentId?: string
  isStreaming?: boolean
  thinking?: string
  toolCalls?: ToolCall[]
}

export interface ToolCall {
  id: string
  name: string
  input: Record<string, unknown>
  output?: string
  status: 'pending' | 'running' | 'done' | 'error'
  startTime: number
  endTime?: number
}

export interface LogEntry {
  id: string
  type: 'info' | 'think' | 'tool' | 'error' | 'success'
  content: string
  timestamp: number
  agentId?: string
}

export interface AppSettings {
  deepseekApiKey: string
  deepseekModel: string
  theme: 'dark' | 'light'
  streamingEnabled: boolean
  thinkingChainEnabled: boolean
}

export interface ChatRequest {
  model: string
  messages: Array<{ role: string; content: string }>
  stream?: boolean
  temperature?: number
  max_tokens?: number
}

export interface ChatStreamChunk {
  id: string
  choices: Array<{
    delta: { content?: string; reasoning_content?: string }
    finish_reason?: string
  }>
}
