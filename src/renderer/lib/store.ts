/**
 * Hermes Agent — Zustand Store (Multi-Agent Edition)
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AgentId, AgentNode, WorkflowRun, TimelineEvent, FileAttachment, AgentMessage } from '../types/multiagent'
import type { Message } from '../types'

// ── Agent Registry ──────────────────────────────────────────
export const AGENT_REGISTRY: Record<AgentId, Omit<AgentNode, 'status' | 'progress' | 'timeline' | 'currentTask' | 'output' | 'error' | 'startedAt' | 'finishedAt'>> = {
  'hermes-alpha': {
    id: 'hermes-alpha',
    name: 'Hermes Alpha',
    icon: '🤖',
    color: '#38bdf8',
    role: '主控 Agent',
    description: '理解任务、协调子 Agent、整合输出',
    tools: ['对话', '调度', '整合']
  },
  'research': {
    id: 'research',
    name: 'Research Agent',
    icon: '🔍',
    color: '#a78bfa',
    role: '信息检索 Agent',
    description: '网络搜索、文档分析、资料整理',
    tools: ['search', 'fetch', 'analyze']
  },
  'trend': {
    id: 'trend',
    name: 'Trend Agent',
    icon: '📊',
    color: '#34d399',
    role: '趋势分析 Agent',
    description: '数据分析、趋势识别、模式发现',
    tools: ['analyze', 'compare', 'predict']
  },
  'ranking': {
    id: 'ranking',
    name: 'Ranking Agent',
    icon: '🏆',
    color: '#fbbf24',
    role: '排序评估 Agent',
    description: '多维度排序、优先级评估、筛选推荐',
    tools: ['rank', 'score', 'filter']
  },
  'strategy': {
    id: 'strategy',
    name: 'Strategy Agent',
    icon: '🎯',
    color: '#f87171',
    role: '策略规划 Agent',
    description: '方案制定、执行计划、风险评估',
    tools: ['plan', 'evaluate', 'optimize']
  }
}

// ── Agent State ────────────────────────────────────────────
interface AgentState {
  id: AgentId
  status: 'idle' | 'thinking' | 'running' | 'complete' | 'error'
  currentTask?: string
  progress: number
  output?: string
  error?: string
  startedAt?: number
  finishedAt?: number
  timeline: TimelineEvent[]
}

function makeAgent(id: AgentId): AgentNode {
  const reg = AGENT_REGISTRY[id]
  return { ...reg, status: 'idle', progress: 0, timeline: [] }
}

// ── Store Interface ────────────────────────────────────────
interface ChatStore {
  // ── Messages ──────────────────────────────────────────
  messages: Message[]
  addMessage: (msg: Omit<Message, 'id'>) => string
  updateMessage: (id: string, updates: Partial<Message>) => void
  clearMessages: () => void

  // ── Settings ──────────────────────────────────────────
  settings: {
    deepseekApiKey: string
    deepseekModel: string
    thinkingChainEnabled: boolean
    theme: 'dark' | 'light'
  }
  updateSettings: (updates: Partial<ChatStore['settings']>) => void

  // ── Agent Status ──────────────────────────────────────
  agentStatuses: Record<AgentId, 'idle' | 'thinking' | 'running' | 'complete' | 'error'>
  updateAgentStatus: (id: AgentId, status: AgentStatus) => void

  // ── API Usage ─────────────────────────────────────────
  apiCallCount: number
  todayCalls: number
  totalInputTokens: number
  totalOutputTokens: number
  addApiUsage: (input: number, output: number) => void

  // ── File Attachments ──────────────────────────────────
  attachments: FileAttachment[]
  addAttachment: (file: FileAttachment) => void
  removeAttachment: (id: string) => void
  updateAttachment: (id: string, updates: Partial<FileAttachment>) => void

  // ── Multi-Agent ──────────────────────────────────────
  agents: Record<AgentId, AgentNode>
  workflow: WorkflowRun | null
  isMultiAgentMode: boolean
  currentTaskId: string | null

  // Agent lifecycle
  initAgent: (id: AgentId) => void
  updateAgent: (id: AgentId, updates: Partial<AgentNode>) => void
  resetAgent: (id: AgentId) => void
  resetAllAgents: () => void

  // Timeline
  addTimelineEvent: (agentId: AgentId, event: Omit<TimelineEvent, 'id' | 'timestamp'>) => void
  clearTimeline: (agentId: AgentId) => void

  // Workflow
  startWorkflow: (task: string, agentIds: AgentId[]) => void
  updateWorkflowStatus: (status: WorkflowRun['status']) => void
  endWorkflow: (result: string) => void

  // Mode
  setMultiAgentMode: (enabled: boolean) => void
}

// ── Store Implementation ───────────────────────────────────
export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      // ── Messages ──────────────────────────────────────
      messages: [],
      addMessage: (msg) => {
        const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        set((s) => ({ messages: [...s.messages, { ...msg, id }] }))
        return id
      },
      updateMessage: (id, updates) => {
        set((s) => ({
          messages: s.messages.map((m) => (m.id === id ? { ...m, ...updates } : m))
        }))
      },
      clearMessages: () => set({ messages: [] }),

      // ── Settings ──────────────────────────────────────
      settings: {
        deepseekApiKey: '',
        deepseekModel: 'deepseek-chat',
        thinkingChainEnabled: true,
        theme: 'dark'
      },
      updateSettings: (updates) => {
        set((s) => ({ settings: { ...s.settings, ...updates } }))
      },

      // ── Agent Status ─────────────────────────────────
      agentStatuses: {
        'hermes-alpha': 'idle',
        'research': 'idle',
        'trend': 'idle',
        'ranking': 'idle',
        'strategy': 'idle'
      },
      updateAgentStatus: (id, status) => {
        set((s) => ({
          agentStatuses: { ...s.agentStatuses, [id]: status }
        }))
      },

      // ── API Usage ─────────────────────────────────────
      apiCallCount: 0,
      todayCalls: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      addApiUsage: (input, output) => {
        set((s) => ({
          apiCallCount: s.apiCallCount + 1,
          todayCalls: s.todayCalls + 1,
          totalInputTokens: s.totalInputTokens + input,
          totalOutputTokens: s.totalOutputTokens + output
        }))
      },

      // ── Attachments ───────────────────────────────────
      attachments: [],
      addAttachment: (file) => {
        set((s) => ({ attachments: [...s.attachments, file] }))
      },
      removeAttachment: (id) => {
        set((s) => ({ attachments: s.attachments.filter((a) => a.id !== id) }))
      },
      updateAttachment: (id, updates) => {
        set((s) => ({
          attachments: s.attachments.map((a) => (a.id === id ? { ...a, ...updates } : a))
        }))
      },

      // ── Multi-Agent ───────────────────────────────────
      agents: {
        'hermes-alpha': makeAgent('hermes-alpha'),
        'research': makeAgent('research'),
        'trend': makeAgent('trend'),
        'ranking': makeAgent('ranking'),
        'strategy': makeAgent('strategy')
      },
      workflow: null,
      isMultiAgentMode: false,
      currentTaskId: null,

      initAgent: (id) => {
        set((s) => ({
          agents: { ...s.agents, [id]: makeAgent(id) }
        }))
      },

      updateAgent: (id, updates) => {
        set((s) => ({
          agents: { ...s.agents, [id]: { ...s.agents[id], ...updates } }
        }))
      },

      resetAgent: (id) => {
        set((s) => ({
          agents: { ...s.agents, [id]: makeAgent(id) }
        }))
      },

      resetAllAgents: () => {
        const agents = Object.fromEntries(
          Object.keys(AGENT_REGISTRY).map((id) => [id, makeAgent(id as AgentId)])
        ) as Record<AgentId, AgentNode>
        set({ agents, workflow: null, currentTaskId: null })
      },

      addTimelineEvent: (agentId, event) => {
        const id = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`
        set((s) => ({
          agents: {
            ...s.agents,
            [agentId]: {
              ...s.agents[agentId],
              timeline: [
                ...s.agents[agentId].timeline,
                { ...event, id, timestamp: Date.now() }
              ]
            }
          }
        }))
      },

      clearTimeline: (agentId) => {
        set((s) => ({
          agents: {
            ...s.agents,
            [agentId]: { ...s.agents[agentId], timeline: [] }
          }
        }))
      },

      startWorkflow: (task, agentIds) => {
        const nodes = agentIds.map((id) => makeAgent(id))
        const run: WorkflowRun = {
          id: `wf_${Date.now()}`,
          nodes,
          edges: [],
          status: 'running',
          createdAt: Date.now(),
          input: task,
          result: undefined
        }
        set({ workflow: run, currentTaskId: run.id, isMultiAgentMode: true })
      },

      updateWorkflowStatus: (status) => {
        set((s) => ({
          workflow: s.workflow ? { ...s.workflow, status } : null
        }))
      },

      endWorkflow: (result) => {
        set((s) => ({
          workflow: s.workflow
            ? { ...s.workflow, status: 'complete', finishedAt: Date.now(), result }
            : null,
          isMultiAgentMode: false
        }))
      },

      setMultiAgentMode: (enabled) => set({ isMultiAgentMode: enabled })
    }),
    {
      name: 'hermes-store-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        settings: s.settings,
        apiCallCount: s.apiCallCount,
        todayCalls: s.todayCalls,
        totalInputTokens: s.totalInputTokens,
        totalOutputTokens: s.totalOutputTokens,
        attachments: s.attachments
      })
    }
  )
)

// Helper
export type AgentStatus = 'idle' | 'thinking' | 'running' | 'complete' | 'error'
