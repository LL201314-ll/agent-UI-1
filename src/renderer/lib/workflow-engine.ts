/**
 * Hermes Agent — Workflow Engine
 * DAG 可视化 + 执行控制
 */
import type { AgentId, WorkflowRun, WorkflowEdge, AgentNode } from '../types/multiagent'
import { useChatStore, AGENT_REGISTRY } from './store'

// ── Workflow Templates ──────────────────────────────────────
export const WORKFLOW_TEMPLATES: Record<string, { agents: AgentId[]; mode: 'parallel' | 'sequential' | 'cascade' }> = {
  'research-deep': {
    agents: ['research', 'trend'],
    mode: 'sequential'
  },
  'full-analysis': {
    agents: ['research', 'trend', 'ranking'],
    mode: 'cascade'
  },
  'strategy-plan': {
    agents: ['research', 'trend', 'ranking', 'strategy'],
    mode: 'cascade'
  },
  'quick-answer': {
    agents: ['hermes-alpha'],
    mode: 'parallel'
  }
}

// ── DAG Layout ─────────────────────────────────────────────
export interface NodePosition {
  id: AgentId
  x: number
  y: number
  status: AgentNode['status']
}

export function computeDAGLayout(nodes: AgentNode[], edges: WorkflowEdge[]): NodePosition[] {
  if (nodes.length === 0) return []

  // Simple horizontal layout
  const cols = Math.min(nodes.length, 3)
  const rows = Math.ceil(nodes.length / cols)
  const nodeW = 200
  const nodeH = 120
  const gapX = 80
  const gapY = 60
  const startX = 40
  const startY = 40

  return nodes.map((node, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    return {
      id: node.id,
      x: startX + col * (nodeW + gapX),
      y: startY + row * (nodeH + gapY),
      status: node.status
    }
  })
}

export function getEdgesForLayout(nodes: AgentNode[], positions: NodePosition[]): Array<{
  from: { x: number; y: number }
  to: { x: number; y: number }
  label?: string
}> {
  const posMap = Object.fromEntries(positions.map((p) => [p.id, p]))
  const nodesArr = nodes
  const edges: Array<{ from: { x: number; y: number }; to: { x: number; y: number }; label?: string }> = []

  for (let i = 0; i < nodesArr.length - 1; i++) {
    const from = posMap[nodesArr[i].id]
    const to = posMap[nodesArr[i + 1].id]
    if (from && to) {
      edges.push({
        from: { x: from.x + 200, y: from.y + 60 },
        to: { x: to.x, y: to.y + 60 },
        label: i === 0 ? '启动' : undefined
      })
    }
  }
  return edges
}

// ── Workflow Executor ──────────────────────────────────────
export function createWorkflow(
  task: string,
  agents: AgentId[],
  mode: 'parallel' | 'sequential' | 'cascade' = 'sequential'
): WorkflowRun {
  const nodes = agents.map((id) => ({
    ...AGENT_REGISTRY[id],
    status: 'idle' as const,
    progress: 0,
    timeline: []
  }))

  const edges: WorkflowEdge[] = []
  for (let i = 0; i < agents.length - 1; i++) {
    edges.push({ id: `e_${i}`, from: agents[i], to: agents[i + 1] })
  }

  return {
    id: `wf_${Date.now()}`,
    nodes,
    edges,
    status: 'idle',
    createdAt: Date.now(),
    input: task
  }
}
