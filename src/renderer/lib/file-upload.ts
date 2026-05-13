/**
 * Hermes Agent — File Upload Handler
 * 支持 PDF, TXT, DOCX, 图片
 * 提取文本内容供 AI 分析
 */
import type { FileAttachment } from '../types/multiagent'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp'
}

export const ACCEPTED_EXTENSIONS = '.pdf,.txt,.md,.docx,.jpg,.jpeg,.png,.gif,.webp'

export function getFileType(mime: string): string {
  return ALLOWED_TYPES[mime.toLowerCase()] ?? 'unknown'
}

export function isFileAllowed(file: File): boolean {
  const type = file.type.toLowerCase()
  return file.size <= MAX_FILE_SIZE && (type in ALLOWED_TYPES)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ── Safe dynamic import helper ───────────────────────────────
async function safeImport<T>(name: string): Promise<T | null> {
  try {
    return await import(/* @vite-ignore */ name)
  } catch {
    return null
  }
}

// ── Text Extraction ─────────────────────────────────────────
async function extractTextFromPDF(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const pdfjsLib = await safeImport<typeof import('pdfjs-dist')>('pdfjs-dist')
    if (!pdfjsLib) return '[PDF.js 未安装，无法解析 PDF。请手动复制文本内容]'

    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
    const pdf = await loadingTask.promise
    let text = ''
    for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      const pageText = content.items
        .map((item: unknown) => ('str' in (item as Record<string, unknown>) ? (item as { str: string }).str : ''))
        .join(' ')
      text += pageText + '\n'
    }
    return text.trim().slice(0, 8000) || '[PDF 中无文本内容]'
  } catch {
    return '[PDF 解析失败，请手动复制文本]'
  }
}

async function extractTextFromImage(_arrayBuffer: ArrayBuffer): Promise<string> {
  return '[图片内容 - 可通过 Vision API 分析或手动描述内容]'
}

async function extractTextFromDOCX(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const JSZip = await safeImport<typeof import('jszip')>('jszip')
    if (!JSZip) return '[JSZip 未安装，无法解析 DOCX。请转换为 TXT 格式]'

    const zip = await JSZip.loadAsync(arrayBuffer)
    const contentXml = await zip.file('word/document.xml')?.async('string')
    if (!contentXml) return '[DOCX 结构异常，无法提取内容]'

    const texts = contentXml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) ?? []
    return texts.map((t) => t.replace(/<\/?[^>]+>/g, '')).join(' ').slice(0, 8000)
  } catch {
    return '[DOCX 解析失败]'
  }
}

// ── Main: Process File ─────────────────────────────────────
export async function processFile(file: File): Promise<Omit<FileAttachment, 'id'>> {
  const type = getFileType(file.type)

  if (type === 'unknown') {
    return { name: file.name, type: file.type, size: file.size, status: 'error' }
  }
  if (file.size > MAX_FILE_SIZE) {
    return { name: file.name, type: file.type, size: file.size, status: 'error' }
  }

  const arrayBuffer = await file.arrayBuffer()
  let textContent = ''

  if (type === 'pdf') {
    textContent = await extractTextFromPDF(arrayBuffer)
  } else if (['jpg', 'png', 'gif', 'webp'].includes(type)) {
    textContent = await extractTextFromImage(arrayBuffer)
  } else if (type === 'docx') {
    textContent = await extractTextFromDOCX(arrayBuffer)
  } else if (type === 'txt' || type === 'md') {
    textContent = await file.text()
  }

  const dataUrl: string = await new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve((e.target?.result as string) ?? '')
    reader.readAsDataURL(file)
  })

  return {
    name: file.name,
    type: file.type,
    size: file.size,
    dataUrl,
    textContent,
    status: 'ready'
  }
}

// ── File Drop Zone Helper ──────────────────────────────────
export function createFileDropHandler(
  onFile: (attachment: Omit<FileAttachment, 'id'>) => void,
  onError: (msg: string) => void
): (event: React.DragEvent | React.ChangeEvent<HTMLInputElement>) => void {
  return async (event: React.DragEvent | React.ChangeEvent<HTMLInputElement>) => {
    event.preventDefault()

    const files: File[] = []
    if ('dataTransfer' in event) {
      for (let i = 0; i < event.dataTransfer.files.length; i++) {
        files.push(event.dataTransfer.files[i])
      }
    } else if (event.target.files) {
      for (let i = 0; i < event.target.files.length; i++) {
        files.push(event.target.files[i])
      }
    }

    for (const file of files) {
      if (!isFileAllowed(file)) {
        onError(`不支持的文件类型或文件过大: ${file.name}`)
        continue
      }
      const result = await processFile(file)
      onFile(result)
    }
  }
}
