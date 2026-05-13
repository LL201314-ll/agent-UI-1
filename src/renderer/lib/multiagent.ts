/**
 * Hermes Agent — Multi-Agent Orchestrator
 * 负责调度所有子 Agent、协调工作流、流式聚合输出
 */
import { useChatStore, AGENT_REGISTRY } from './store'
import type { AgentId, AgentNode, TimelineEvent, WorkflowRun } from '../types/multiagent'

// ── Agent Prompt Templates ──────────────────────────────────
export const AGENT_PROMPTS: Record<AgentId, { system: string; task: string }> = {
  'hermes-alpha': {
    system: `你叫 Hermes Alpha，是 Hermes Agent 系统的主控 Agent。
你的职责：
1. 理解用户的复杂任务
2. 将任务分解为子任务，分配给专业 Agent
3. 协调多个 Agent 的并行/串行执行
4. 整合所有 Agent 的输出，给出最终回答
5. 保持对话上下文，记忆重要信息

可用 Agent：
- research: 信息检索、网络搜索、文档分析
- trend: 趋势分析、数据模式识别
- ranking: 多维度排序、评估筛选
- strategy: 策略制定、方案规划、风险评估

风格：专业、简洁、有条理。回复用 Markdown 格式。`,
    task: '用户请求：{task}'
  },
  'research': {
    system: `你是专业的信息检索 Agent，代号 Research。
职责：
- 网络搜索获取最新信息
- 分析和提取关键数据
- 整理结构化的信息摘要
- 标注信息来源

输出格式：
## 检索结果

### 关键发现
- ...

### 数据来源
- ...

### 置信度
高/中/低（基于信息来源可靠性）`,
    task: '研究任务：{task}\n\n搜索关键词：{keywords}'
  },
  'trend': {
    system: `你是专业的趋势分析 Agent，代号 Trend。
职责：
- 从数据中发现趋势和模式
- 时间序列分析
- 对比分析（多维度横向比较）
- 异常检测和变化点识别
- 预测性分析（基于历史推断未来）

输出格式：
## 趋势分析

### 核心趋势
...

### 关键变化点
...

### 预测/推断
...

### 可视化建议
...`,
    task: '分析任务：{task}\n\n数据/内容：\n{content}'
  },
  'ranking': {
    system: `你是专业的排序评估 Agent，代号 Ranking。
职责：
- 根据多个维度对选项进行评估
- 计算综合得分
- 给出排序理由
- 提供决策建议

评估维度：
- 相关性（Relevance）
- 质量（Quality）
- 成本效益（Cost-effectiveness）
- 风险（Risk）
- 可行性（Feasibility）

输出格式：
## 评估排序

### 综合得分
| 排名 | 选项 | 综合分 | 优势 | 劣势 |
|------|------|--------|------|------|

### 推荐
首选：... 理由：...

### 风险提示
...`,
    task: '评估任务：{task}\n\n待评估选项：\n{options}'
  },
  'strategy': {
    system: `你是专业的策略规划 Agent，代号 Strategy。
职责：
- 制定详细的执行计划
- 识别潜在风险和应对措施
- 优化资源配置
- 设置里程碑和检查点
- 给出时间线和优先级

输出格式：
## 战略规划

### 目标分解
1. ...

### 执行路线图
- 阶段1：...（时间）
- 阶段2：...（时间）
- ...

### 资源配置
...

### 风险评估
| 风险 | 概率 | 影响 | 应对 |
|------|------|------|------|

### 成功指标
...`,
    task: '规划任务：{task}\n\n约束条件：\n{constraints}'
  }
}

// ── StreamChatController ────────────────────────────────────
type ChunkCallback = (text: string, thinking?: string) => void
type DoneCallback = (usage?: { inputTokens: number; outputTokens: number }) => void
type ErrorCallback = (error: string) => void

export class StreamChatController {
  private abortController: AbortController
  private isAborted = false

  constructor() {
    this.abortController = new AbortController()
  }

  abort() {
    this.isAborted = true
    this.abortController.abort()
  }

  private buildMessages(prompt: string, history: Array<{ role: string; content: string }> = []) {
    const msgs: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: prompt }
    ]
    for (const h of history) {
      msgs.push({ role: h.role as 'user' | 'assistant', content: h.content })
    }
    return msgs
  }

  async stream(
    body: {
      model: string
      messages: Array<{ role: string; content: string }>
      temperature?: number
      max_tokens?: number
    },
    callbacks: { onChunk: ChunkCallback; onDone: DoneCallback; onError: ErrorCallback }
  ) {
    const { onChunk, onDone, onError } = callbacks
    this.isAborted = false

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: this.abortController.signal
      })

      if (!response.ok) {
        const err = await response.text()
        onError(`请求失败: ${response.status} - ${err}`)
        return
      }

      if (!response.body) {
        onError('响应无内容')
        return
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullContent = ''
      let usage: { inputTokens: number; outputTokens: number } | undefined

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue

          try {
            const parsed = JSON.parse(data)
            const text = parsed.choices?.[0]?.delta?.content ?? ''
            const thinking = parsed.choices?.[0]?.delta?.thinking ?? ''
            if (text) {
              fullContent += text
              onChunk(text, undefined)
            }
            if (thinking) {
              onChunk('', thinking)
            }
            if (parsed.usage) {
              usage = {
                inputTokens: parsed.usage.prompt_tokens ?? 0,
                outputTokens: parsed.usage.completion_tokens ?? 0
              }
            }
          } catch {
            // ignore parse errors for partial JSON
          }
        }
      }

      if (!this.isAborted) {
        onDone(usage)
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        // aborted, not an error
        onDone()
      } else {
        onError(err instanceof Error ? err.message : String(err))
      }
    }
  }
}

// ── Agent Runner ────────────────────────────────────────────
export class AgentRunner {
  private controller: StreamChatController
  private agentId: AgentId
  private task: string
  private context: Record<string, unknown>
  private store = useChatStore.getState()

  constructor(agentId: AgentId, task: string, context: Record<string, unknown> = {}) {
    this.agentId = agentId
    this.task = task
    this.context = context
    this.controller = new StreamChatController()
    this.store.updateAgentStatus(agentId, 'running')
    this.store.updateAgent(agentId, {
      status: 'running',
      startedAt: Date.now(),
      currentTask: task,
      timeline: [],
      progress: 0
    })
  }

  async run(): Promise<string> {
    const store = useChatStore.getState()
    const prompts = AGENT_PROMPTS[this.agentId]
    if (!prompts) throw new Error(`Unknown agent: ${this.agentId}`)

    const systemPrompt = prompts.system
    const userPrompt = this.fillTemplate(prompts.task)
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`

    return new Promise((resolve, reject) => {
      const ctrl = new StreamChatController()
      let fullOutput = ''

      // Timeline: start
      this.addTimeline('step', `开始执行 ${AGENT_REGISTRY[this.agentId].name}`)

      ctrl.stream(
        {
          model: store.settings.deepseekModel || 'deepseek-chat',
          messages: [{ role: 'user', content: fullPrompt }],
          temperature: 0.7,
          max_tokens: 4096
        },
        {
          onChunk: (text, thinking) => {
            if (text) {
              fullOutput += text
              const progress = Math.min(95, Math.floor((fullOutput.length / 500) * 100))
              this.store.updateAgent(this.agentId, {
                output: fullOutput,
                progress,
                thinking
              })
            }
            if (thinking) {
              this.addTimeline('reason', '思考中...')
            }
          },
          onDone: (usage) => {
            this.store.updateAgent(this.agentId, {
              output: fullOutput,
              status: 'complete',
              progress: 100,
              finishedAt: Date.now()
            })
            this.store.updateAgentStatus(this.agentId, 'complete')
            this.addTimeline('step', `${AGENT_REGISTRY[this.agentId].name} 完成`)
            if (usage) {
              this.addTimeline('token', `消耗 Token`, undefined, usage.outputTokens)
              this.store.addApiUsage(usage.inputTokens, usage.outputTokens)
            }
            resolve(fullOutput)
          },
          onError: (err) => {
            this.store.updateAgent(this.agentId, {
              status: 'error',
              error: err,
              finishedAt: Date.now()
            })
            this.store.updateAgentStatus(this.agentId, 'error')
            this.addTimeline('step', `错误: ${err}`)
            reject(new Error(err))
          }
        }
      )
    })
  }

  private fillTemplate(template: string): string {
    return template
      .replace('{task}', this.task)
      .replace('{keywords}', (this.context.keywords as string) || this.task)
      .replace('{content}', (this.context.content as string) || this.task)
      .replace('{options}', (this.context.options as string) || this.task)
      .replace('{constraints}', (this.context.constraints as string) || this.task)
  }

  private addTimeline(
    type: TimelineEvent['type'],
    label: string,
    detail?: string,
    tokens?: number,
    duration?: number
  ) {
    useChatStore.getState().addTimelineEvent(this.agentId, {
      agentId: this.agentId,
      type,
      label,
      detail,
      tokens,
      duration
    })
  }

  abort() {
    this.controller.abort()
  }
}

// ── Multi-Agent Orchestrator ────────────────────────────────
export interface OrchestratorConfig {
  agents: AgentId[]
  mode: 'parallel' | 'sequential' | 'cascade'
  onAgentUpdate?: (agentId: AgentId, state: AgentNode) => void
  onChunk?: (agentId: AgentId, text: string, thinking?: string) => void
  onAllDone?: (results: Record<AgentId, string>, final: string) => void
  onError?: (agentId: AgentId, error: string) => void
}

export class MultiAgentOrchestrator {
  private config: OrchestratorConfig
  private runners: Map<AgentId, AgentRunner> = new Map()
  private results: Map<AgentId, string> = new Map()
  private store = useChatStore.getState()

  constructor(config: OrchestratorConfig) {
    this.config = config
  }

  async run(task: string): Promise<string> {
    const { agents, mode } = this.config
    this.store.startWorkflow(task, agents)

    try {
      if (mode === 'parallel') {
        // Run all agents in parallel
        const runs = agents.map((id) => this.runAgent(id, task))
        const outputs = await Promise.allSettled(runs)
        outputs.forEach((r, i) => {
          if (r.status === 'fulfilled') {
            this.results.set(agents[i], r.value)
          }
        })
      } else if (mode === 'sequential') {
        // Run agents one by one, pass previous result as context
        for (const id of agents) {
          const context = Object.fromEntries(this.results.entries())
          const taskWithContext = `${task}\n\n前序 Agent 结果：\n${Object.entries(context).map(([k, v]) => `【${k}】\n${v}`).join('\n\n')}`
          try {
            const output = await this.runAgent(id, taskWithContext)
            this.results.set(id, output)
          } catch {
            // continue with next agent
          }
        }
      } else if (mode === 'cascade') {
        // Cascade: each agent builds on the previous one's output
        let currentTask = task
        for (const id of agents) {
          const output = await this.runAgent(id, currentTask)
          this.results.set(id, output)
          currentTask = output // next agent gets previous output
        }
      }

      // Synthesize final result
      const final = this.synthesize(task, this.results)
      this.store.endWorkflow(final)

      this.config.onAllDone?.(Object.fromEntries(this.results), final)
      return final
    } catch (err) {
      this.store.updateWorkflowStatus('error')
      throw err
    }
  }

  private async runAgent(id: AgentId, task: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const runner = new AgentRunner(id, task)
      this.runners.set(id, runner)

      runner.run().then(resolve).catch((err) => {
        this.config.onError?.(id, err.message)
        reject(err)
      })
    })
  }

  private synthesize(task: string, results: Map<AgentId, string>): string {
    const lines = Object.entries(Object.fromEntries(results)).map(
      ([id, output]) => `## ${AGENT_REGISTRY[id as AgentId].name} 结果\n\n${output}`
    )
    return `## 任务：${task}\n\n${lines.join('\n\n---\n\n')}`
  }

  abort() {
    for (const runner of this.runners.values()) {
      runner.abort()
    }
  }
}

// ── Quick Task Dispatcher ───────────────────────────────────
export async function dispatchToAgent(
  agentId: AgentId,
  task: string,
  context: Record<string, unknown> = {}
): Promise<string> {
  const runner = new AgentRunner(agentId, task, context)
  return runner.run()
}
