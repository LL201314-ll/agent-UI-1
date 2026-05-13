/**
 * Hermes Agent — File Upload Component
 * 拖拽上传 PDF / TXT / DOCX / 图片
 */
import React, { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileText, Image, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import { processFile, ACCEPTED_EXTENSIONS } from '../../lib/file-upload'
import type { FileAttachment } from '../../types/multiagent'

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const FILE_ICON: Record<string, React.ReactNode> = {
  pdf: <FileText className="h-4 w-4 text-neon-red/70" />,
  txt: <FileText className="h-4 w-4 text-white/40" />,
  md: <FileText className="h-4 w-4 text-neon-blue/70" />,
  docx: <FileText className="h-4 w-4 text-neon-blue/70" />,
  jpg: <Image className="h-4 w-4 text-neon-purple/70" />,
  png: <Image className="h-4 w-4 text-neon-purple/70" />,
  gif: <Image className="h-4 w-4 text-neon-green/70" />,
  webp: <Image className="h-4 w-4 text-neon-blue/70" />,
  unknown: <FileText className="h-4 w-4 text-white/20" />
}

export const FileUploadZone: React.FC<{
  attachments: FileAttachment[]
  onAdd: (file: Omit<FileAttachment, 'id'>) => void
  onRemove: (id: string) => void
}> = ({ attachments, onAdd, onRemove }) => {
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    setUploading(true)
    const fileArr = Array.from(files)
    for (const file of fileArr) {
      const id = `file_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`
      try {
        const result = await processFile(file)
        onAdd({ id, ...result })
      } catch {
        onAdd({ id, name: file.name, type: file.type, size: file.size, status: 'error' })
      }
    }
    setUploading(false)
  }, [onAdd])

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true) }
  const onDragLeave = () => setIsDragging(false)
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    handleFiles(e.dataTransfer.files)
  }
  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handleFiles(e.target.files)
  }

  return (
    <div className="space-y-2">
      {/* Drop zone */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'relative flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200',
          isDragging
            ? 'border-neon-blue/60 bg-neon-blue/5 scale-[1.01]'
            : 'border-white/10 hover:border-white/20 hover:bg-white/3'
        )}
        style={{ minHeight: 80 }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          multiple
          className="hidden"
          onChange={onInputChange}
        />

        {uploading ? (
          <>
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Loader2 className="h-5 w-5 text-neon-blue" />
            </motion.div>
            <p className="text-xs text-white/40">处理中...</p>
          </>
        ) : (
          <>
            <motion.div
              animate={isDragging ? { scale: 1.1 } : { scale: 1 }}
              transition={{ duration: 0.2 }}
            >
              <Upload className={cn('h-5 w-5 transition-colors', isDragging ? 'text-neon-blue' : 'text-white/30')} />
            </motion.div>
            <div className="text-center">
              <p className="text-xs text-white/40">
                {isDragging ? '释放以上传' : '拖拽文件或点击上传'}
              </p>
              <p className="text-[10px] text-white/20 mt-0.5">
                PDF · TXT · DOCX · 图片（≤10MB）
              </p>
            </div>
          </>
        )}
      </div>

      {/* Attachment list */}
      <AnimatePresence>
        {attachments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-1.5 overflow-hidden"
          >
            {attachments.map((file) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/4 border border-white/8"
              >
                {/* Icon */}
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 shrink-0">
                  {file.status === 'uploading' ? (
                    <Loader2 className="h-3.5 w-3.5 text-white/40 animate-spin" />
                  ) : file.status === 'error' ? (
                    <AlertCircle className="h-3.5 w-3.5 text-neon-red/70" />
                  ) : (
                    FILE_ICON[file.type.includes('pdf') ? 'pdf' :
                      file.type.startsWith('image/') ? file.type.slice(6) : 'unknown'] ??
                    FILE_ICON.unknown
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground truncate">{file.name}</p>
                  <p className="text-[9px] text-white/30">
                    {file.status === 'ready' ? (
                      file.textContent ? `${formatFileSize(file.size)} · 已提取 ${file.textContent.length} 字` : formatFileSize(file.size)
                    ) : file.status === 'error' ? (
                      '处理失败'
                    ) : '处理中...'}
                  </p>
                </div>

                {/* Status */}
                {file.status === 'ready' && (
                  <CheckCircle2 className="h-3 w-3 text-neon-green/70 shrink-0" />
                )}

                {/* Remove */}
                <button
                  onClick={() => onRemove(file.id)}
                  className="text-white/20 hover:text-neon-red/70 transition-colors shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
