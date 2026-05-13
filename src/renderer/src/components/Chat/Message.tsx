import { motion } from 'framer-motion'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import type { Message as MessageType } from '../../types'

interface MessageProps {
  message: MessageType
  isStreaming?: boolean
}

export function Message({ message, isStreaming }: MessageProps) {
  const isUser = message.role === 'user'
  const isAgent = message.role === 'agent'
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}
    >
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-gradient-to-r from-cyan-600 to-purple-600 text-white'
            : 'bg-slate-800/80 text-slate-100 border border-slate-700/50'
        }`}
      >
        {/* Agent 标识 */}
        {isAgent && message.agentId && (
          <div className="text-xs text-cyan-400 mb-2 font-medium">
            Agent: {message.agentId.slice(0, 8)}
          </div>
        )}
        
        {/* Markdown 内容 */}
        <div className="prose prose-invert prose-sm max-w-none">
          <ReactMarkdown
            components={{
              code({ node, inline, className, children, ...props }: any) {
                const match = /language-(\w+)/.exec(className || '')
                const codeString = String(children).replace(/\n$/, '')
                
                if (!inline && match) {
                  return (
                    <div className="relative my-3">
                      <div className="absolute top-0 right-0 px-2 py-1 text-xs text-slate-400 bg-slate-900/50 rounded-bl">
                        {match[1]}
                      </div>
                      <SyntaxHighlighter
                        style={oneDark}
                        language={match[1]}
                        PreTag="div"
                        customStyle={{
                          margin: 0,
                          borderRadius: '0.5rem',
                          fontSize: '0.85rem',
                        }}
                        {...props}
                      >
                        {codeString}
                      </SyntaxHighlighter>
                    </div>
                  )
                }
                
                return (
                  <code 
                    className="bg-slate-700/50 px-1.5 py-0.5 rounded text-cyan-300 font-mono text-sm"
                    {...props}
                  >
                    {children}
                  </code>
                )
              },
              p({ children }) {
                return <p className="mb-2 last:mb-0">{children}</p>
              },
              ul({ children }) {
                return <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>
              },
              ol({ children }) {
                return <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>
              },
              a({ href, children }) {
                return (
                  <a 
                    href={href} 
                    className="text-cyan-400 hover:text-cyan-300 underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {children}
                  </a>
                )
              },
              blockquote({ children }) {
                return (
                  <blockquote className="border-l-4 border-purple-500/50 pl-4 my-2 text-slate-300 italic">
                    {children}
                  </blockquote>
                )
              },
              h1({ children }) {
                return <h1 className="text-xl font-bold mb-2 text-white">{children}</h1>
              },
              h2({ children }) {
                return <h2 className="text-lg font-bold mb-2 text-white">{children}</h2>
              },
              h3({ children }) {
                return <h3 className="text-base font-bold mb-2 text-white">{children}</h3>
              },
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
        
        {/* 流式输出光标 */}
        {isStreaming && (
          <motion.span
            animate={{ opacity: [1, 0] }}
            transition={{ duration: 0.5, repeat: Infinity }}
            className="inline-block w-2 h-4 bg-cyan-400 ml-1"
          />
        )}
        
        {/* Token 统计 */}
        {message.tokenUsage && (
          <div className="mt-2 pt-2 border-t border-slate-600/50 text-xs text-slate-400 flex gap-3">
            <span>📊 {message.tokenUsage.total} tokens</span>
            <span>↑ {message.tokenUsage.prompt}</span>
            <span>↓ {message.tokenUsage.completion}</span>
          </div>
        )}
        
        {/* 时间戳 */}
        <div className="mt-1 text-xs text-slate-500">
          {new Date(message.timestamp).toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit'
          })}
        </div>
      </div>
    </motion.div>
  )
}

export default Message
