/**
 * Hermes Agent — Multi-Agent Input Bar
 * 集成了文件上传、多 Agent 模式切换、高级快捷键
 */
import React, { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Send, Square, Paperclip, Zap, Network, Brain,
  ChevronDown, ChevronUp, Wand2, Settings2, X, Check
} from 'lucide-react'
import { Button } from '../ui/button'
import { FileUploadZone } from '../upload/FileUpload'
import { useChatStore, AGENT_REGISTRY } from '../../lib/store'
import { MultiAgentOrchestrator } from '../../lib/multiagent'
import { cn } from '../../lib/utils'
import type { AgentId, FileAttachment } from '../../types/multiagent'

// ── Agent Selection Chips ────────────────────────────────────
const AgentChip: React.FC<{
  id: AgentId
  selected: boolean
  onToggle: () => void
}> = ({ id, selected, onToggle }) => {
  const reg = AGENT_REGISTRY[id]
  return (
    <motion.button
      onClick={onToggle}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all border',
        selected
          ? 'border-current bg-current/10 text-foreground'
          : 'border-white/10 bg-white/3 text-white/50 hover:text-white/80 hover:border-white/20'
      )}
      style={selected ? { borderColor: reg.color + '60', color: reg.color } : {}}
    >
      <span>{reg.icon}</span>
      <span>{reg.name}</span>
      {selected && <Check className="h-2.5 w-2.5" />}
    </motion.button>
  )
}

// ── Mode Selector ────────────────────────────────────────────
const MODE_OPTIONS = [
  { id: 'single', label: '单 Agent', icon: <Brain className="h-3 w-3" />, desc: 'Hermes Alpha 独立回答' },
  { id: 'parallel', label: '并行模式', icon: <Zap className="h-3 w-3" />, desc: '多 Agent 同时执行' },
  { id: 'cascade', label: '级联模式', icon: <Network className="h-3 w-3" />, desc: '按顺序传递结果' }
] as const

type Mode = 'single' | 'parallel' | 'cascade'

// ── Main MultiAgentInput ─────────────────────────────────────
export const MultiAgentInput: React.FC = () => {
  const {
    messages, addMessage, updateMessage, isStreaming, setStreaming,
    updateAgentStatus, addApiUsage,
    attachments, addAttachment, removeAttachment,
    isMultiAgentMode, setMultiAgentMode, workflow
  } = useChatStore()

  const [input, setInput] = useState('')
  const [mode, setMode] = useState<Mode>('single')
  const [selectedAgents, setSelectedAgents] = useState<Set<AgentId>>(new Set(['hermes-alpha']))
  const [showAgentPicker, setShowAgentPicker] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [orchestrator, setOrchestrator] = useState<MultiAgentOrchestrator | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const toggleAgent = (id: AgentId) => {
    setSelectedAgents((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        if (next.size > 1) next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const ta = e.target
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`
  }

  const buildAttachmentContext = () => {
    if (attachments.length === 0) return ''
    return attachments
      .filter((a) => a.status === 'ready' && a.textContent)
      .map((a) => `【文件: ${a.name}】\n${a.textContent}`)
      .join('\n\n')
  }

  const handleSubmit = useCallback(async () => {
    const text = input.trim()
    if (!text || isStreaming) return

    const attachmentContext = buildAttachmentContext()
    const fullInput = attachmentContext ? `${text}\n\n${attachmentContext}` : text
    const agentIds = Array.from(selectedAgents)

    setInput('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    // User message
    addMessage({ role: 'user', content: text, timestamp: Date.now() })

    if (mode === 'single' && agentIds.length === 1 && agentIds[0] === 'hermes-alpha') {
      // Single agent chat
      await runSingleAgent(text, fullInput)
    } else {
      // Multi-agent
      await runMultiAgent(text, agentIds, mode)
    }
  }, [input, isStreaming, selectedAgents, mode, attachments])

  const runSingleAgent = async (displayText: string, fullText: string) => {
    const store = useChatStore.getState()
    const { StreamChatController } = await import('../../lib/api')

    const msgId = addMessage({ role: 'assistant', content: '', timestamp: Date.now(), isStreaming: true })
    updateAgentStatus('hermes-alpha', 'thinking')
    setStreaming(true)

    const ctrl = new (StreamChatController as new () => InstanceType<typeof StreamChatController>)()
    let fullContent = ''
    let fullThinking = ''

    ctrl.stream(
      {
        model: store.settings.deepseekModel || 'deepseek-chat',
        messages: [
          ...store.messages.slice(-40).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: fullText }
        ],
        temperature: 0.7,
        max_tokens: 8192
      },
      {
        onChunk: (text, thinking) => {
          if (text) {
            fullContent += text
            updateMessage(msgId, { content: fullContent })
          }
          if (thinking) {
            fullThinking = thinking
            updateMessage(msgId, { thinking: fullThinking })
          }
        },
        onDone: (usage) => {
          updateMessage(msgId, { isStreaming: false })
          updateAgentStatus('hermes-alpha', 'idle')
          setStreaming(false)
          if (usage) addApiUsage(usage.inputTokens, usage.outputTokens)
        },
        onError: (err) => {
          updateMessage(msgId, { content: `**错误**: ${err}`, isStreaming: false })
          updateAgentStatus('hermes-alpha', 'error')
          setStreaming(false)
        }
      }
    )
  }

  const runMultiAgent = async (displayText: string, agentIds: AgentId[], runMode: Mode) => {
    const msgId = addMessage({
      role: 'assistant',
      agentId: 'hermes-alpha',
      content: '',
      timestamp: Date.now(),
      isStreaming: true
    })

    // Activate multi-agent mode
    setMultiAgentMode(true)

    const orch = new MultiAgentOrchestrator({
      agents: agentIds,
      mode: runMode === 'parallel' ? 'parallel' : runMode === 'cascade' ? 'cascade' : 'sequential',
      onChunk: (agentId, text, thinking) => {
        // Update the message with stream progress
        const store = useChatStore.getState()
        const current = store.messages.find((m) => m.id === msgId)
        if (current) {
          updateMessage(msgId, {
            content: (current.content || '') + text,
            thinking: thinking ?? current.thinking
          })
        }
      },
      onAllDone: (results, final) => {
        updateMessage(msgId, { content: final, isStreaming: false })
        setStreaming(false)
        setMultiAgentMode(false)
      },
      onError: (agentId, err) => {
        const store = useChatStore.getState()
        const current = store.messages.find((m) => m.id === msgId)
        updateMessage(msgId, {
          content: (current?.content || '') + `\n\n**${AGENT_REGISTRY[agentId].name} 错误**: ${err}`,
          isStreaming: false
        })
        setStreaming(false)
        setMultiAgentMode(false)
      }
    })

    setOrchestrator(orch)

    try {
      const final = await orch.run(displayText)
      updateMessage(msgId, { content: final, isStreaming: false })
    } catch {
      // Error handled in onError callback
    }
    setStreaming(false)
  }

  const handleStop = () => {
    orchestrator?.abort()
    setStreaming(false)
    setMultiAgentMode(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
    if (e.key === 'Escape' && isStreaming) {
      handleStop()
    }
  }

  const allAgentIds = Object.keys(AGENT_REGISTRY) as AgentId[]

  return (
    <div className="w-full">
      {/* ── Agent Picker ── */}
      <AnimatePresence>
        {showAgentPicker && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="px-3 pb-3 overflow-hidden"
          >
            <div className="rounded-xl border border-white/10 bg-[#0d1117]/90 backdrop-blur-xl p-3 space-y-3">
              {/* Mode selector */}
              <div>
                <p className="text-[10px] text-white/30 mb-2 uppercase tracking-wider">执行模式</p>
                <div className="flex gap-1.5">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setMode(opt.id)}
                      className={cn(
                        'flex-1 flex flex-col items-center gap-1 px-3 py-2 rounded-xl text-xs transition-all border',
                        mode === opt.id
                          ? 'bg-neon-blue/10 border-neon-blue/30 text-neon-blue'
                          : 'bg-white/3 border-white/8 text-white/40 hover:text-white/70 hover:border-white/15'
                      )}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                      <span className="text-[9px] text-white/20 font-normal">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Agent selection */}
              <div>
                <p className="text-[10px] text-white/30 mb-2 uppercase tracking-wider">
                  选择 Agent {mode !== 'single' ? '(可多选)' : '(单选)'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {allAgentIds.map((id) => (
                    <AgentChip
                      key={id}
                      id={id}
                      selected={selectedAgents.has(id)}
                      onToggle={() => toggleAgent(id)}
                    />
                  ))}
                </div>
                <p className="text-[9px] text-white/20 mt-1.5">
                  {mode === 'single'
                    ? '单 Agent 模式将忽略其他选择'
                    : `已选 ${selectedAgents.size} 个 Agent · ${mode === 'parallel' ? '并行' : mode === 'cascade' ? '级联' : '顺序'}执行`}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── File Upload ── */}
      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="px-3 pb-3 overflow-hidden"
          >
            <div className="rounded-xl border border-white/10 bg-[#0d1117]/90 backdrop-blur-xl p-3">
              <FileUploadZone
                attachments={attachments}
                onAdd={(file) => addAttachment({ id: `att_${Date.now()}`, ...file })}
                onRemove={removeAttachment}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Input Row ── */}
      <div className="flex items-end gap-2 bg-[#161b22] rounded-2xl border border-border/60 focus-within:border-neon-blue/40 transition-colors px-4 py-3">
        {/* Left controls */}
        <div className="flex items-center gap-1 shrink-0 pb-0.5">
          <button
            onClick={() => { setShowUpload(!showUpload); if (showAgentPicker) setShowAgentPicker(false) }}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg transition-all',
              showUpload ? 'bg-neon-blue/15 text-neon-blue' : 'text-white/30 hover:text-white/60 hover:bg-white/5'
            )}
            title="上传文件"
          >
            <Paperclip className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => { setShowAgentPicker(!showAgentPicker); if (showUpload) setShowUpload(false) }}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg transition-all',
              showAgentPicker ? 'bg-neon-purple/15 text-neon-purple' : 'text-white/30 hover:text-white/60 hover:bg-white/5'
            )}
            title="多 Agent 模式"
          >
            <Network className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'single'
              ? '输入消息，Hermes Alpha 将为您解答...'
              : `输入任务，${selectedAgents.size} 个 Agent 将协作完成...`
          }
          disabled={isStreaming}
          rows={1}
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 resize-none outline-none leading-relaxed disabled:opacity-50"
          style={{ minHeight: 24, maxHeight: 160 }}
        />

        {/* Right controls */}
        <div className="flex items-center gap-1.5 shrink-0 pb-0.5">
          {input.length > 0 && (
            <span className={cn(
              'text-[10px] pb-0.5',
              input.length > 4000 ? 'text-neon-red/70' : 'text-white/20'
            )}>
              {input.length}
            </span>
          )}
          {isStreaming ? (
            <Button
              onClick={handleStop}
              size="icon"
              className="h-7 w-7 rounded-xl bg-neon-red/20 hover:bg-neon-red/30 border border-neon-red/30 text-neon-red"
            >
              <Square className="h-3 w-3 fill-current" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!input.trim()}
              size="icon"
              className="h-7 w-7 rounded-xl bg-neon-blue/20 hover:bg-neon-blue/30 border border-neon-blue/30 text-neon-blue transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Send className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-center gap-3 mt-1.5 px-2">
        {isMultiAgentMode && workflow && (
          <div className="flex items-center gap-1.5 text-[10px] text-neon-blue/60">
            <motion.div
              className="h-1 w-1 rounded-full bg-neon-blue"
              animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 0.5, repeat: Infinity }}
            />
            {workflow.nodes.filter(n => n.status === 'running').length}/{workflow.nodes.length} Agent 运行中
          </div>
        )}
        <span className="text-[10px] text-white/15">
          Enter {isStreaming ? '· Esc 停止' : '发送 · Shift+Enter 换行'}
        </span>
      </div>
    </div>
  )
}
