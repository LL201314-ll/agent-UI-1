import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Message } from '../../types'
import { ChatMessage } from './Message'
import { RefreshCw } from 'lucide-react'

interface ChatAreaProps {
  messages: Message[]
  isLoading: boolean
  onSendMessage: (content: string) => void
  onClearChat: () => void
  agentName?: string
}

export function ChatArea({ messages, isLoading, onSendMessage, onClearChat, agentName = 'Assistant' }: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const input = form.elements.namedItem('message') as HTMLInputElement
    const content = input.value.trim()
    if (content) {
      onSendMessage(content)
      input.value = ''
    }
  }

  return (
    <div className="flex flex-col h-full relative">
      {/* 背景装饰 */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-purple-500/5 rounded-full blur-3xl" />
      </div>

      {/* 顶部标题栏 */}
      <motion.header 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative px-6 py-4 border-b border-white/5 bg-dark-950/30 backdrop-blur-sm flex items-center justify-between z-10"
      >
        <div>
          <h1 className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400">
            AI Chat
          </h1>
          <p className="text-xs text-dark-400">与 {agentName} 对话</p>
        </div>
        <motion.button
          onClick={onClearChat}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-3 py-1.5 text-xs text-dark-400 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors flex items-center gap-1.5"
        >
          <RefreshCw className="w-3 h-3" />
          清空对话
        </motion.button>
      </motion.header>

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 relative z-10">
        <AnimatePresence mode="popLayout">
          {messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center h-full text-dark-500"
            >
              <div className="w-20 h-20 mb-4 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center">
                <span className="text-4xl">💬</span>
              </div>
              <p className="text-lg text-gray-300">开始与 AI 对话</p>
              <p className="text-sm mt-2 text-dark-400">发送消息开始对话</p>
            </motion.div>
          ) : (
            messages.map((message, index) => (
              <ChatMessage 
                key={message.id} 
                message={message}
                index={index}
              />
            ))
          )}
        </AnimatePresence>
        
        {/* 加载动画 */}
        {isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-3 p-4"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center"
            >
              <span className="text-white text-sm">AI</span>
            </motion.div>
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-2 h-2 rounded-full bg-cyan-400"
                  animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                  transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
            </div>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* 输入框 */}
      <motion.form 
        onSubmit={handleSubmit} 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative p-4 border-t border-white/5 bg-dark-950/30 backdrop-blur-sm z-10"
      >
        <div className="flex gap-3">
          <motion.input
            name="message"
            type="text"
            ref={inputRef}
            placeholder="输入消息... (Enter 发送)"
            className="flex-1 px-4 py-3 bg-dark-800/50 border border-white/10 rounded-xl text-gray-100 placeholder-dark-500 focus:outline-none focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 transition-all"
            whileFocus={{ scale: 1.01 }}
          />
          <motion.button
            type="submit"
            disabled={isLoading}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-400 hover:to-purple-400 text-white font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/20"
          >
            发送
          </motion.button>
        </div>
      </motion.form>
    </div>
  )
}