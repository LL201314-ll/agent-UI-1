// DeepSeek API Service
import type { Message, DeepSeekRequest, DeepSeekResponse, TokenUsage } from '../types'

const API_BASE_URL = 'https://api.deepseek.com'

class DeepSeekService {
  private apiKey: string = ''
  private defaultModel: string = 'deepseek-chat'

  setApiKey(key: string) {
    this.apiKey = key
  }

  setDefaultModel(model: string) {
    this.defaultModel = model
  }

  isConfigured(): boolean {
    return !!this.apiKey
  }

  // 健康检查 - 走 IPC 主进程代理，绕过 CORS
  async checkHealth(): Promise<{ok: boolean, message: string, data?: any}> {
    if (!this.apiKey) {
      return { ok: false, message: 'API Key 未配置' }
    }

    try {
      const result = await window.electronAPI.deepseekTest(this.apiKey)
      return result
    } catch (err: any) {
      return { ok: false, message: `网络错误: ${err.message || err}` }
    }
  }

  // 流式请求 - 通过 IPC 主进程代理，绕过 CORS
  async *streamChat(
    messages: Message[],
    onToken: (token: string, done: boolean) => void
  ): AsyncGenerator<string, void, unknown> {
    if (!this.apiKey) {
      throw new Error('API key not configured')
    }

    // 生成唯一请求 ID，避免多个并发请求的事件混淆
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`

    const mappedMessages = messages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : m.role,
      content: m.content
    }))

    // 发起流式请求（走主进程，绕过 CORS）
    window.electronAPI.deepseekStream(this.apiKey, mappedMessages, requestId)

    // 用 Promise + 队列把事件转成 AsyncGenerator
    const tokenQueue: string[] = []
    let done = false
    let error: string | null = null
    let resolver: (() => void) | null = null

    const notify = () => { resolver?.(); resolver = null }

    const unsubToken = window.electronAPI.on(`deepseek-stream-token-${requestId}`, (token: string) => {
      tokenQueue.push(token)
      notify()
    })
    const unsubDone = window.electronAPI.on(`deepseek-stream-done-${requestId}`, () => {
      done = true
      notify()
    })
    const unsubError = window.electronAPI.on(`deepseek-stream-error-${requestId}`, (err: string) => {
      error = err
      done = true
      notify()
    })

    const cleanup = () => {
      unsubToken()
      unsubDone()
      unsubError()
    }

    try {
      while (true) {
        // 消费队列中已有的 token
        while (tokenQueue.length > 0) {
          const token = tokenQueue.shift()!
          onToken(token, false)
          yield token
        }

        if (done) break

        // 等待下一个事件
        await new Promise<void>(resolve => { resolver = resolve })
      }

      if (error) {
        throw new Error(error)
      }

      onToken('', true)
    } finally {
      cleanup()
    }
  }

  // 非流式请求 - 走 IPC 主进程代理，绕过 CORS
  async chat(messages: Message[]): Promise<{
    content: string
    tokenUsage: TokenUsage
  }> {
    if (!this.apiKey) {
      throw new Error('API key not configured')
    }

    const mappedMessages = messages.map(m => ({
      role: m.role === 'assistant' ? 'assistant' : m.role,
      content: m.content
    }))

    const result = await window.electronAPI.deepseekChat(this.apiKey, mappedMessages)

    if (!result.ok) {
      throw new Error(`API Error: ${result.error}`)
    }

    return {
      content: result.content,
      tokenUsage: {
        prompt: result.usage?.prompt_tokens || 0,
        completion: result.usage?.completion_tokens || 0,
        total: result.usage?.total_tokens || 0
      }
    }
  }

  // 流式输出的占位实现（用于本地开发/测试）
  async *streamChatPlaceholder(
    messages: Message[],
    onToken: (token: string, done: boolean) => void
  ): AsyncGenerator<string, void, unknown> {
    const placeholderResponse = `好的，我收到了你的消息："${messages[messages.length - 1]?.content || ''}"

这是一个流式输出的演示。在这个占位实现中，你可以：
1. 配置 DeepSeek API Key 来使用真实的 API
2. 查看下方的 Token 统计
3. 观察工作流图中的节点执行状态

当前支持的配置：
- 模型：deepseek-chat
- 温度：0.7
- 最大 Token：4096

请在设置中配置你的 DeepSeek API Key。`

    const words = placeholderResponse.split('')

    for (const word of words) {
      await new Promise(resolve => setTimeout(resolve, 20))
      onToken(word, false)
      yield word
    }

    onToken('', true)
  }
}

export const deepseekService = new DeepSeekService()
export default deepseekService
