import { useState, useCallback, useRef } from 'react'
import { Message } from '../types'

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  const sendMessage = useCallback(async (content: string, agentId?: string) => {
    // 添加用户消息
    const userMessage: Message = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content,
      timestamp: Date.now()
    }
    setMessages(prev => [...prev, userMessage])
    setIsLoading(true)

    // 创建助手消息占位
    const assistantMessage: Message = {
      id: `msg-${Date.now()}-assistant`,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      agentId,
      isStreaming: true
    }
    setMessages(prev => [...prev, assistantMessage])

    // 模拟流式响应（实际项目中替换为真实 API 调用）
    try {
      abortControllerRef.current = new AbortController()
      
      // 这里替换为真实的流式 API 调用
      // 示例: const response = await fetch('/api/chat', { 
      //   method: 'POST', 
      //   body: JSON.stringify({ content, agentId }),
      //   signal: abortControllerRef.current.signal 
      // })
      
      // 模拟流式输出
      const mockResponses = [
        '我正在思考您的问题',
        '让我分析一下',
        '根据我的理解，',
        '这个问题可以从多个角度来看待。',
        '首先，我们需要明确',
        '其次，',
        '最后，',
        '希望这个回答对您有帮助。'
      ]

      for (const text of mockResponses) {
        await new Promise(resolve => setTimeout(resolve, 300))
        setMessages(prev => prev.map(m => 
          m.id === assistantMessage.id 
            ? { ...m, content: m.content + text }
            : m
        ))
      }

      // 流式结束
      setMessages(prev => prev.map(m => 
        m.id === assistantMessage.id 
          ? { ...m, isStreaming: false }
          : m
      ))

    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        console.error('Chat error:', error)
        setMessages(prev => prev.map(m => 
          m.id === assistantMessage.id 
            ? { ...m, content: '抱歉，发生了错误。', isStreaming: false }
            : m
        ))
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  const clearMessages = useCallback(() => {
    setMessages([])
  }, [])

  const cancelStream = useCallback(() => {
    abortControllerRef.current?.abort()
    setIsLoading(false)
    setMessages(prev => prev.map(m => 
      m.isStreaming ? { ...m, isStreaming: false } : m
    ))
  }, [])

  return {
    messages,
    isLoading,
    sendMessage,
    clearMessages,
    cancelStream
  }
}