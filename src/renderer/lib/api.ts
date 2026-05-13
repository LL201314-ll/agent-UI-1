/**
 * Hermes 流式聊天 API
 * - fetch ReadableStream 逐字输出
 * - 支持 AbortController 停止生成
 * - 解析 DeepSeek reasoning_content
 * - 自动收集 usage 数据
 */

const PROXY_URL = 'http://localhost:18900/v1/chat/completions'

export interface UsageStats {
  inputTokens: number
  outputTokens: number
  totalTokens: number
}

export interface StreamCallbacks {
  onChunk: (text: string, thinking?: string) => void
  onDone: (usage?: UsageStats) => void
  onError: (err: string) => void
}

export class StreamChatController {
  private controller: AbortController | null = null
  private aborted = false

  abort() {
    this.aborted = true
    this.controller?.abort()
  }

  isAborted() {
    return this.aborted
  }

  async stream(
    request: {
      model: string
      messages: Array<{ role: string; content: string }>
      stream?: boolean
      temperature?: number
      max_tokens?: number
    },
    callbacks: StreamCallbacks
  ): Promise<void> {
    const { onChunk, onDone, onError } = callbacks
    this.aborted = false
    this.controller = new AbortController()

    try {
      const res = await fetch(PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...request, stream: true }),
        signal: this.controller.signal
      })

      if (!res.ok) {
        const errBody = await res.text()
        let msg = `HTTP ${res.status}`
        try {
          const e = JSON.parse(errBody)
          msg = e.error?.message || e.error?.detail || msg
        } catch {}
        onError(msg)
        return
      }

      if (!res.body) {
        onError('No response body')
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buffer = ''
      let lastUsage: UsageStats | null = null

      while (true) {
        if (this.aborted) break

        let value: Uint8Array | undefined
        let done = false
        try {
          ({ value, done } = await reader.read())
        } catch (e) {
          if ((e as Error).name === 'AbortError') break
          throw e
        }

        if (done || !value) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (this.aborted) break
          const trimmed = line.trim()
          if (!trimmed) continue

          // DeepSeek 流式格式：直接是 JSON 行，不带 "data: " 前缀
          if (trimmed === '[DONE]') continue

          try {
            const chunk = JSON.parse(trimmed)
            const delta = chunk.choices?.[0]?.delta

            // 收集最终 usage
            if (chunk.usage) {
              lastUsage = {
                inputTokens: chunk.usage.prompt_tokens || 0,
                outputTokens: chunk.usage.completion_tokens || 0,
                totalTokens: chunk.usage.total_tokens || 0
              }
            }

            if (delta?.content) {
              onChunk(delta.content)
            }
            if (delta?.reasoning_content) {
              onChunk('', delta.reasoning_content)
            }
          } catch {
            // 忽略解析错误（空行或非 JSON 行）
          }
        }
      }

      if (!this.aborted) {
        onDone(lastUsage || undefined)
      }
    } catch (err) {
      const e = err as Error
      if (e.name === 'AbortError') {
        // 正常中断，不报错
        return
      }
      if (e.message.includes('fetch') || e.message.includes('network') || e.message.includes('Failed')) {
        onError('无法连接 API 代理服务，请确保应用已启动。')
      } else {
        onError(e.message)
      }
    }
  }
}

export function buildMessages(
  userInput: string,
  history: Array<{ role: string; content: string }>
): Array<{ role: string; content: string }> {
  return [
    {
      role: 'system',
      content: `你是一个强大的 AI 助手，名叫 Hermes。请以友好、专业的方式回答用户的问题。回答时使用 Markdown 格式，代码块请注明语言。`
    },
    ...history,
    { role: 'user', content: userInput }
  ]
}

export function formatTokenCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}
