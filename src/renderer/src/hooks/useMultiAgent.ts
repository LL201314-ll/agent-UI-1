import { useState, useCallback, useRef } from 'react'
import { v4 as uuidv4 } from 'uuid'
import type { Agent, Message, TokenUsage, LogEntry } from '../types'
import { deepseekService } from '../lib/deepseek'

interface MultiAgentState {
  agents: Agent[]
  messages: Message[]
  activeAgentId: string | null
  isStreaming: boolean
  tokenUsage: TokenUsage
}

interface UseMultiAgentOptions {
  onLog?: (log: Omit<LogEntry, 'id' | 'timestamp'>) => void
  onAgentUpdate?: (agent: Agent) => void
}

export function useMultiAgent(options: UseMultiAgentOptions = {}) {
  const [state, setState] = useState<MultiAgentState>({
    agents: [],
    messages: [],
    activeAgentId: null,
    isStreaming: false,
    tokenUsage: { prompt: 0, completion: 0, total: 0 },
  })
  
  const abortControllerRef = useRef<AbortController | null>(null)
  
  // 创建 Agent
  const createAgent = useCallback((name: string, description?: string): Agent => {
    const agent: Agent = {
      id: uuidv4(),
      name,
      description,
      status: 'idle',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    
    setState(prev => ({
      ...prev,
      agents: [...prev.agents, agent],
    }))
    
    options.onLog?.({
      level: 'info',
      message: `创建 Agent: ${name}`,
      source: 'MultiAgent',
      agentId: agent.id,
    })
    
    return agent
  }, [options])
  
  // 设置活跃 Agent
  const setActiveAgent = useCallback((agentId: string | null) => {
    setState(prev => ({
      ...prev,
      activeAgentId: agentId,
    }))
  }, [])
  
  // 更新 Agent 状态
  const updateAgentStatus = useCallback((agentId: string, status: Agent['status']) => {
    setState(prev => ({
      ...prev,
      agents: prev.agents.map(a =>
        a.id === agentId ? { ...a, status, updatedAt: Date.now() } : a
      ),
    }))
  }, [])
  
  // 发送消息（流式）
  const sendMessage = useCallback(async (content: string, agentId?: string) => {
    const targetAgentId = agentId || state.activeAgentId
    
    // 创建用户消息
    const userMessage: Message = {
      id: uuidv4(),
      role: 'user',
      content,
      timestamp: Date.now(),
      agentId: targetAgentId || undefined,
    }
    
    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isStreaming: true,
    }))
    
    // 创建占位 Assistant 消息
    const assistantMessage: Message = {
      id: uuidv4(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
      agentId: targetAgentId || undefined,
    }
    
    setState(prev => ({
      ...prev,
      messages: [...prev.messages, assistantMessage],
    }))
    
    if (targetAgentId) {
      updateAgentStatus(targetAgentId, 'thinking')
    }
    
    options.onLog?.({
      level: 'info',
      message: `开始处理: "${content.slice(0, 50)}..."`,
      source: 'Chat',
      agentId: targetAgentId,
    })
    
    try {
      abortControllerRef.current = new AbortController()
      
      // 准备历史消息
      const history = state.messages
        .filter(m => !m.isStreaming)
        .concat(userMessage)
      
      let accumulatedContent = ''
      let tokenCount = 0
      
      // 使用 DeepSeek API（或占位实现）
      // 如果 API 调用失败，自动降级到占位实现
      let usePlaceholder = !deepseekService.isConfigured()
      
      if (!usePlaceholder) {
        try {
          // 尝试调用真实 API
          const stream = deepseekService.streamChat(history, (token, done) => {
            accumulatedContent += token
            tokenCount++
          })
          
          for await (const chunk of stream) {
            // 检查是否被中止
            if (abortControllerRef.current?.signal.aborted) {
              break
            }
            
            // 更新消息内容
            setState(prev => ({
              ...prev,
              messages: prev.messages.map(m =>
                m.id === assistantMessage.id
                  ? { ...m, content: m.content + chunk }
                  : m
              ),
            }))
          }
        } catch (apiError) {
          // API 调用失败，显示错误信息
          const errorMsg = apiError instanceof Error ? apiError.message : 'Unknown error'
          
          // 更新消息显示错误
          setState(prev => ({
            ...prev,
            messages: prev.messages.map(m =>
              m.id === assistantMessage.id
                ? { 
                    ...m, 
                    content: `**API 调用失败**\n\n错误信息：${errorMsg}\n\n可能原因：\n1. API Key 无效或已过期\n2. 网络连接问题\n3. 模型名称不正确\n\n请检查设置中的 API Key，或切换到演示模式（清空 API Key）。`,
                    isStreaming: false 
                  }
                : m
            ),
            isStreaming: false,
          }))
          
          if (targetAgentId) {
            updateAgentStatus(targetAgentId, 'error')
          }
          
          options.onLog?.({
            level: 'error',
            message: `API 调用失败: ${errorMsg}`,
            source: 'Chat',
            agentId: targetAgentId,
          })
          
          // 直接返回，不再继续
          return
        }
      }
      
      // 使用占位实现（未配置 API 或 API 调用失败）
      if (usePlaceholder) {
        const stream = deepseekService.streamChatPlaceholder(history, (token, done) => {
          accumulatedContent += token
          tokenCount++
        })
        
        for await (const chunk of stream) {
          // 检查是否被中止
          if (abortControllerRef.current?.signal.aborted) {
            break
          }
          
          // 更新消息内容
          setState(prev => ({
            ...prev,
            messages: prev.messages.map(m =>
              m.id === assistantMessage.id
                ? { ...m, content: m.content + chunk }
                : m
            ),
          }))
        }
      }
      
      // 完成
      setState(prev => ({
        ...prev,
        messages: prev.messages.map(m =>
          m.id === assistantMessage.id
            ? { ...m, isStreaming: false, tokenUsage: { prompt: 0, completion: tokenCount, total: tokenCount } }
            : m
        ),
        isStreaming: false,
        tokenUsage: {
          prompt: prev.tokenUsage.prompt,
          completion: prev.tokenUsage.completion + tokenCount,
          total: prev.tokenUsage.total + tokenCount,
        },
      }))
      
      if (targetAgentId) {
        updateAgentStatus(targetAgentId, 'complete')
      }
      
      options.onLog?.({
        level: 'info',
        message: `处理完成，共 ${tokenCount} tokens`,
        source: 'Chat',
        agentId: targetAgentId,
      })
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      
      setState(prev => ({
        ...prev,
        messages: prev.messages.map(m =>
          m.id === assistantMessage.id
            ? { ...m, content: `❌ 错误: ${errorMessage}`, isStreaming: false }
            : m
        ),
        isStreaming: false,
      }))
      
      if (targetAgentId) {
        updateAgentStatus(targetAgentId, 'error')
      }
      
      options.onLog?.({
        level: 'error',
        message: errorMessage,
        source: 'Chat',
        agentId: targetAgentId,
      })
    }
  }, [state, updateAgentStatus, options])
  
  // 中止当前流
  const abortStream = useCallback(() => {
    abortControllerRef.current?.abort()
    setState(prev => ({ ...prev, isStreaming: false }))
    options.onLog?.({
      level: 'warn',
      message: '流式输出已中止',
      source: 'MultiAgent',
    })
  }, [options])
  
  // 清空消息
  const clearMessages = useCallback(() => {
    setState(prev => ({ ...prev, messages: [] }))
  }, [])
  
  // 删除 Agent
  const deleteAgent = useCallback((agentId: string) => {
    setState(prev => ({
      ...prev,
      agents: prev.agents.filter(a => a.id !== agentId),
      activeAgentId: prev.activeAgentId === agentId ? null : prev.activeAgentId,
    }))
    
    options.onLog?.({
      level: 'info',
      message: 'Agent 已删除',
      source: 'MultiAgent',
      agentId,
    })
  }, [options])
  
  return {
    ...state,
    createAgent,
    deleteAgent,
    setActiveAgent,
    updateAgentStatus,
    sendMessage,
    abortStream,
    clearMessages,
  }
}

export default useMultiAgent
