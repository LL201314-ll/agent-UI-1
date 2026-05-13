import { useCallback, useMemo } from 'react'
import {
  ReactFlow,
  Node,
  Edge,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  NodeTypes,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { motion } from 'framer-motion'
import type { AgentNode, AgentEdge, AgentWorkflow } from '../../types'

// 自定义节点组件
function AgentNodeComponent({ data }: { data: AgentNode }) {
  const statusColors = {
    idle: 'border-slate-500 bg-slate-800',
    running: 'border-cyan-500 bg-cyan-900/30 animate-pulse',
    completed: 'border-green-500 bg-green-900/30',
    error: 'border-red-500 bg-red-900/30',
  }
  
  const typeIcons = {
    agent: '🤖',
    tool: '🔧',
    condition: '❓',
    output: '📤',
  }
  
  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className={`px-4 py-3 rounded-xl border-2 ${statusColors[data.status]} min-w-[120px]`}
    >
      <div className="flex items-center gap-2">
        <span className="text-lg">{typeIcons[data.type]}</span>
        <span className="font-medium text-white">{data.name}</span>
      </div>
      <div className="text-xs text-slate-400 mt-1 capitalize">{data.status}</div>
    </motion.div>
  )
}

const nodeTypes: NodeTypes = {
  agent: AgentNodeComponent,
}

interface WorkflowDiagramProps {
  workflow: AgentWorkflow
  onNodeClick?: (node: AgentNode) => void
  onConnect?: (source: string, target: string) => void
}

export function WorkflowDiagram({ workflow, onNodeClick, onConnect }: WorkflowDiagramProps) {
  // 转换为 ReactFlow 格式
  const initialNodes: Node[] = useMemo(() => 
    workflow.nodes.map((node, index) => ({
      id: node.id,
      type: 'agent',
      position: { x: (index % 3) * 200 + 100, y: Math.floor(index / 3) * 150 + 50 },
      data: node,
    })),
    [workflow.nodes]
  )
  
  const initialEdges: Edge[] = useMemo(() =>
    workflow.edges.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
      animated: true,
      style: { stroke: '#06b6d4', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#06b6d4' },
    })),
    [workflow.edges]
  )
  
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  
  const onConnectHandler = useCallback(
    (params: Connection) => {
      setEdges(addEdge(params, edges))
      if (params.source && params.target && onConnect) {
        onConnect(params.source, params.target)
      }
    },
    [edges, setEdges, onConnect]
  )
  
  const onNodeClickHandler = useCallback(
    (_: any, node: Node) => {
      if (onNodeClick) {
        onNodeClick(node.data as AgentNode)
      }
    },
    [onNodeClick]
  )
  
  return (
    <div className="h-full w-full min-h-0 bg-slate-900/50 rounded-xl border border-slate-700/50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnectHandler}
        onNodeClick={onNodeClickHandler}
        nodeTypes={nodeTypes}
        fitView
        style={{ width: '100%', height: '100%' }}
        className="bg-transparent"
      >
        <Background color="#334155" gap={20} />
        <Controls className="bg-slate-800 border-slate-600" />
        <MiniMap 
          className="bg-slate-800 border-slate-600"
          nodeColor="#06b6d4"
        />
      </ReactFlow>
    </div>
  )
}

// 默认工作流示例
export const defaultWorkflow: AgentWorkflow = {
  nodes: [
    { id: 'input', name: '用户输入', type: 'agent', status: 'completed', config: {} },
    { id: 'planner', name: '规划器', type: 'agent', status: 'running', config: {} },
    { id: 'researcher', name: '研究员', type: 'agent', status: 'idle', config: {} },
    { id: 'coder', name: '代码生成', type: 'agent', status: 'idle', config: {} },
    { id: 'reviewer', name: '审查员', type: 'agent', status: 'idle', config: {} },
    { id: 'output', name: '输出结果', type: 'output', status: 'idle', config: {} },
  ],
  edges: [
    { id: 'e1', source: 'input', target: 'planner' },
    { id: 'e2', source: 'planner', target: 'researcher', label: '需要调研' },
    { id: 'e3', source: 'planner', target: 'coder', label: '需要编码' },
    { id: 'e4', source: 'researcher', target: 'coder' },
    { id: 'e5', source: 'coder', target: 'reviewer' },
    { id: 'e6', source: 'reviewer', target: 'output' },
  ],
}

export default WorkflowDiagram
