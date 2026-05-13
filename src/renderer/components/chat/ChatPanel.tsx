/**
 * Hermes Agent — ChatPanel
 * 完整的流式聊天 UI
 * - 逐字输出（Typewriter effect）
 * - 自动滚动
 * - 停止生成
 * - Markdown + 代码高亮
 * - 消息历史
 * - 思考链展示
 */

import React, { useRef, useEffect, useCallback, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, CheckCheck, Trash2, MessageSquarePlus } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { useChatStore } from '../../lib/store'
import { cn, formatTime, formatDuration } from '../../lib/utils'
import { Button } from '../ui/button'
import { MultiAgentInput } from '../input/MultiAgentInput'
import { Input } from '../ui/input'
import { ScrollArea } from '../ui/separator'
import hljs from 'highlight.js'
import type { Message } from '../../types'

// ============================================================
// 代码块组件（支持高亮 + 复制）
// ============================================================
const CodeBlock: React.FC<{
  inline?: boolean
  className?: string
  children?: React.ReactNode
}> = ({ inline, className, children }) => {
  const [copied, setCopied] = useState(false)
  const match = /language-(\w+)/.exec(className || '')
  const lang = match ? match[1] : ''
  const code = String(children || '').replace(/\n$/, '')

  if (inline) {
    return (
      <code className="bg-secondary/80 px-1.5 py-0.5 rounded text-xs font-mono text-neon-blue border border-border/30">
        {children}
      </code>
    )
  }

  const highlighted = lang && hljs.getLanguage(lang)
    ? hljs.highlight(code, { language: lang }).value
    : hljs.highlightAuto(code).value

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="group relative rounded-xl border border-border/50 bg-[#0d1117] overflow-hidden my-3">
      {lang && (
        <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 bg-[#161b22]">
          <span className="text-[11px] text-white/40 font-mono">{lang}</span>
          <button
            onClick={handleCopy}
            className={cn(
              'flex items-center gap-1.5 text-[11px] transition-all',
              copied ? 'text-emerald-400' : 'text-white/40 hover:text-white/70'
            )}
          >
            {copied ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? '已复制' : '复制代码'}
          </button>
        </div>
      )}
      <pre className="p-4 overflow-x-auto scrollbar-thin">
        <code
          className={cn('text-[13px] font-mono leading-relaxed', `language-${lang}`)}
          dangerouslySetInnerHTML={{ __html: highlighted + '\n' }}
        />
      </pre>
    </div>
  )
}

// ============================================================
// 打字机光标
// ============================================================
const TypingCursor: React.FC = () => (
  <motion.span
    animate={{ opacity: [1, 0, 1] }}
    transition={{ duration: 0.7, repeat: Infinity }}
    className="ml-0.5 inline-block h-4 w-0.5 bg-neon-blue align-middle"
  />
)

// ============================================================
// 单条消息气泡
// ============================================================
const MessageBubble: React.FC<{ message: Message; isNew?: boolean }> = ({
  message,
  isNew
}) => {
  const isUser = message.role === 'user'
  const isAssistant = message.role === 'assistant'
  const isStreaming = message.isStreaming

  return (
    <motion.div
      initial={isNew ? { opacity: 0, y: 16, scale: 0.98 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={cn('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
    >
      {/* 头像 */}
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-lg',
          isUser
            ? 'bg-gradient-to-br from-neon-blue/30 to-neon-blue/10 text-neon-blue ring-1 ring-neon-blue/20'
            : 'bg-gradient-to-br from-neon-purple/30 to-neon-purple/10 text-neon-purple ring-1 ring-neon-purple/20'
        )}
      >
        {isUser ? (
          <span className="text-sm">👤</span>
        ) : (
          <span className="text-sm">🤖</span>
        )}
      </div>

      {/* 内容 */}
      <div className={cn('max-w-[78%] space-y-1.5', isUser ? 'items-end' : 'items-start')}>
        {/* 气泡 */}
        <div
          className={cn(
            'rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm',
            isUser
              ? 'rounded-br-md bg-gradient-to-br from-neon-blue/15 to-neon-blue/5 border border-neon-blue/20 text-foreground'
              : 'rounded-bl-md bg-[#161b22] border border-white/5 text-[#e6edf3]'
          )}
        >
          {isUser ? (
            /* 用户消息直接显示 */
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : isAssistant ? (
            /* AI 消息 Markdown 渲染 */
            <div className="prose-invert prose-sm max-w-none
              prose-p:my-1 prose-p:leading-relaxed
              prose-headings:text-[#e6edf3] prose-headings:font-semibold
              prose-h1:text-xl prose-h2:text-lg prose-h3:text-base
              prose-strong:text-white prose-strong:font-semibold
              prose-em:text-[#8b949e] prose-em:italic
              prose-a:text-neon-blue prose-a:no-underline hover:prose-a:underline
              prose-code:text-neon-blue
              prose-pre:p-0 prose-pre:bg-transparent
              prose-blockquote:border-l-neon-purple/50 prose-blockquote:text-[#8b949e]
              prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5
              prose-table:text-xs prose-th:bg-secondary/50 prose-td:border-border/30
              prose-hr:border-border/30
            ">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  code({ className: cls, children: c, ...props }) {
                    const isInline = !cls
                    if (isInline) {
                      return (
                        <code className="bg-white/5 px-1.5 py-0.5 rounded text-xs font-mono text-neon-blue" {...props}>
                          {c}
                        </code>
                      )
                    }
                    return <CodeBlock className={cls}>{c}</CodeBlock>
                  }
                }}
              >
                {message.content || ''}
              </ReactMarkdown>
              {/* 流式光标 */}
              {isStreaming && !message.content && <TypingCursor />}
              {isStreaming && message.content && <TypingCursor />}
            </div>
          ) : null}

          {/* 工具调用 */}
          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mt-2 space-y-1">
              {message.toolCalls.map((tc) => (
                <div
                  key={tc.id}
                  className="flex items-center gap-2 text-xs px-2 py-1 rounded bg-white/5 border border-border/30"
                >
                  <span className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    tc.status === 'running' ? 'bg-neon-yellow animate-pulse' :
                    tc.status === 'done' ? 'bg-neon-green' :
                    tc.status === 'error' ? 'bg-neon-red' : 'bg-white/30'
                  )} />
                  <span className="text-neon-blue font-mono">{tc.name}</span>
                  {tc.status === 'done' && <span className="text-muted-foreground">✓</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 元信息栏 */}
        <div className="flex items-center gap-2 px-1">
          {isAssistant && message.thinking && (
            <div className="flex items-center gap-1 text-[10px] text-neon-purple/60">
              <span className="h-1 w-1 rounded-full bg-neon-purple animate-pulse" />
              思考中
            </div>
          )}
          {isStreaming && (
            <div className="flex items-center gap-1 text-[10px] text-neon-blue/60">
              <motion.div
                className="h-1 w-1 rounded-full bg-neon-blue"
                animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 0.6, repeat: Infinity }}
              />
              生成中
            </div>
          )}
          <span className="text-[10px] text-white/20">{formatTime(message.timestamp)}</span>
        </div>
      </div>
    </motion.div>
  )
}

// ============================================================
// 思考链面板
// ============================================================
const ThinkingChain: React.FC<{ thinking?: string; visible: boolean }> = ({
  thinking,
  visible
}) => {
  const [expanded, setExpanded] = useState(false)
  if (!thinking || !visible) return null

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3 }}
      className="ml-11 mt-1"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-xs text-neon-purple/60 hover:text-neon-purple/80 transition-colors mb-1"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-neon-purple animate-pulse" />
        <span>展开思考链 ({thinking.length} 字)</span>
        <span className="text-[10px] opacity-50">{expanded ? '▲' : '▼'}</span>
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-xl border border-neon-purple/20 bg-neon-purple/5 p-3 text-xs text-[#8b949e] font-mono leading-relaxed whitespace-pre-wrap overflow-hidden"
            style={{ maxHeight: '200px' }}
          >
            {thinking}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ============================================================
// 欢迎页
// ============================================================
const WelcomeScreen: React.FC<{ onExample: (text: string) => void }> = ({ onExample }) => {
  const examples = [
    { icon: '💻', text: '帮我写一个 Python 爬虫抓取网页数据' },
    { icon: '🔍', text: '解释一下什么是 LangGraph 和 Agent 架构' },
    { icon: '🎨', text: '推荐现代前端技术栈，并说明理由' },
    { icon: '🐛', text: '帮我分析并优化这段 React 代码的性能' }
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="text-center py-20 px-8"
    >
      {/* Logo */}
      <motion.div
        className="flex justify-center mb-6"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="relative">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-neon-blue/30 to-neon-purple/30 blur-xl" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-blue/20 to-neon-purple/20 border border-white/10 shadow-2xl">
            <span className="text-3xl">🤖</span>
          </div>
        </div>
      </motion.div>

      <h2 className="text-2xl font-bold text-foreground mb-2">Hermes Agent</h2>
      <p className="text-sm text-muted-foreground mb-8 max-w-md mx-auto">
        你的 AI 助手 · 深度思考 · 流式输出 · 多 Agent 协作
      </p>

      {/* 示例卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
        {examples.map((ex, i) => (
          <motion.button
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            onClick={() => onExample(ex.text)}
            className="group flex items-start gap-3 p-4 rounded-xl border border-border/50 bg-[#161b22]/50 hover:bg-[#161b22] hover:border-neon-blue/30 text-left transition-all"
          >
            <span className="text-2xl shrink-0 mt-0.5">{ex.icon}</span>
            <div>
              <p className="text-sm text-muted-foreground group-hover:text-foreground transition-colors leading-relaxed">
                {ex.text}
              </p>
            </div>
          </motion.button>
        ))}
      </div>

      <p className="text-[11px] text-white/20 mt-8">
        按 <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono">Enter</kbd> 发送 ·{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono">Shift + Enter</kbd> 换行 ·{' '}
        <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono">Esc</kbd> 停止
      </p>
    </motion.div>
  )
}

// ============================================================
// 主 ChatPanel
// ============================================================
export const ChatPanel: React.FC = () => {
  const {
    messages,
    addMessage,
    updateMessage,
    isStreaming,
    setStreaming,
    settings,
    updateAgentStatus,
    addApiUsage,
    clearMessages
  } = useChatStore()

  const bottomRef = useRef<HTMLDivElement>(null)
  const chatContainerRef = useRef<HTMLDivElement>(null)

  // 自动滚动到底部
  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // 输入框自动高度
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const ta = e.target
    ta.style.height = 'auto'
    const newH = Math.min(ta.scrollHeight, 160)
    ta.style.height = `${newH}px`
    setInputHeight(newH)
  }

  // 清空对话
  const handleClear = useCallback(() => {
    if (messages.length > 0 && confirm('确定清空当前对话？')) {
      clearMessages()
    }
  }, [messages.length, clearMessages])

  // 快捷示例（通过 store 触发外部输入框）
  const handleExample = useCallback((text: string) => {
    // 通过自定义事件通知 MultiAgentInput
    window.dispatchEvent(new CustomEvent('hermes:example', { detail: text }))
  }, [])

  // 总消息数
  const msgCount = messages.length
  const userMsgCount = messages.filter((m) => m.role === 'user').length
  const aiMsgCount = messages.filter((m) => m.role === 'assistant').length

  return (
    <div className="flex flex-col h-full bg-background">
      {/* ===== 顶部栏 ===== */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/40 bg-[#0d1117]/80 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-3">
          <MessageSquarePlus className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">
            {msgCount === 0 ? '新对话' : `${userMsgCount} 条消息 · ${aiMsgCount} 条回复`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {msgCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="text-xs text-muted-foreground hover:text-neon-red/80 gap-1.5 h-7 px-2"
            >
              <Trash2 className="h-3 w-3" />
              清空
            </Button>
          )}
          <div className="text-[10px] text-white/20 px-2">
            DeepSeek {settings.deepseekModel}
          </div>
        </div>
      </div>

      {/* ===== 消息区域 ===== */}
      <ScrollArea className="flex-1" ref={chatContainerRef}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
          {msgCount === 0 && <WelcomeScreen onExample={handleExample} />}

          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              const isNew = idx === messages.length - 1 && msg.role === 'assistant'
              return (
                <motion.div
                  key={msg.id}
                  layout="preserve-aspect"
                  className="py-4"
                >
                  <MessageBubble message={msg} isNew={isNew} />
                  {settings.thinkingChainEnabled && msg.role === 'assistant' && msg.thinking && (
                    <ThinkingChain thinking={msg.thinking} visible={!!msg.thinking} />
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>

          <div ref={bottomRef} className="h-4" />
        </div>
      </ScrollArea>

      {/* ===== Multi-Agent 输入区 ===== */}
      <div className="border-t border-white/5 bg-[#0d1117]/80 backdrop-blur-sm shrink-0 px-4 py-3">
        <MultiAgentInput />
      </div>
    </div>
  )
}
