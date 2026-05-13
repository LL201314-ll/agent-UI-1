/**
 * Hermes Agent Desktop - SkillsPanel UI 优化版本
 * 
 * 优化内容:
 * - C.1 Framer Motion 按钮动画
 * - C.2 技能卡片动画
 * - C.3 加载状态优化
 * - C.4 Toast 通知替代 alert
 * - C.5 布局自适应
 * - C.6 日志记录集成
 * 
 * 使用方法:
 * 1. 用此文件替换 src/renderer/src/components/Skills/SkillsPanel.tsx
 * 2. 或导入其中的组件和 hook 到现有文件
 */

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Sparkles, 
  Trash2, 
  Play, 
  Power, 
  Download, 
  RefreshCw, 
  ChevronDown,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle
} from 'lucide-react'

// ============ 类型定义 ============

interface Skill {
  name: string
  description: string
  enabled: boolean
  source?: string
}

interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

// ============ 动画配置 ============

const cardVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: { 
    opacity: 1, 
    y: 0, 
    scale: 1,
    transition: { duration: 0.3, ease: 'easeOut' }
  },
  exit: { 
    opacity: 0, 
    x: -100,
    transition: { duration: 0.2 }
  }
}

const buttonVariants = {
  idle: { scale: 1 },
  hover: { scale: 1.05 },
  tap: { scale: 0.95 },
  loading: { 
    rotate: 360, 
    transition: { 
      duration: 1, 
      repeat: Infinity, 
      ease: 'linear' 
    }
  }
}

const toastVariants = {
  initial: { opacity: 0, y: -50, x: '-50%' },
  animate: { opacity: 1, y: 0, x: '-50%' },
  exit: { opacity: 0, y: -20, x: '-50%' }
}

// ============ Toast 组件 ============

interface ToastProps {
  toast: ToastMessage
  onDismiss: (id: string) => void
}

function Toast({ toast, onDismiss }: ToastProps) {
  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-green-400" />,
    error: <XCircle className="w-5 h-5 text-red-400" />,
    info: <AlertCircle className="w-5 h-5 text-blue-400" />
  }
  
  const bgColors = {
    success: 'bg-green-900/90 border-green-500',
    error: 'bg-red-900/90 border-red-500',
    info: 'bg-blue-900/90 border-blue-500'
  }
  
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 4000)
    return () => clearTimeout(timer)
  }, [toast.id, onDismiss])
  
  return (
    <motion.div
      variants={toastVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`fixed top-4 left-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border backdrop-blur-sm ${bgColors[toast.type]}`}
    >
      {icons[toast.type]}
      <span className="text-white text-sm">{toast.message}</span>
      <button 
        onClick={() => onDismiss(toast.id)}
        className="ml-2 text-white/60 hover:text-white"
      >
        ×
      </button>
    </motion.div>
  )
}

// ============ 日志 Hook ============

interface LogEntry {
  timestamp: Date
  level: 'info' | 'warn' | 'error'
  message: string
  source: string
}

function useLogger() {
  const logsRef = useRef<LogEntry[]>([])
  
  const log = useCallback((level: LogEntry['level'], message: string, source: string = 'SkillsPanel') => {
    const entry: LogEntry = { timestamp: new Date(), level, message, source }
    logsRef.current = [entry, ...logsRef.current].slice(0, 100) // 保留最近 100 条
    
    // 同时发送到 Electron 日志
    if (window.electronAPI) {
      window.electronAPI.log(level, message, source)
    }
    
    console.log(`[${source}][${level.toUpperCase()}] ${message}`)
  }, [])
  
  return { logs: logsRef.current, log }
}

// ============ 技能卡片组件 ============

interface SkillCardProps {
  skill: Skill
  onToggle: (skill: Skill) => void
  onRun: (skill: Skill) => void
  onDelete: (skill: Skill) => void
  isLoading: boolean
}

function SkillCard({ skill, onToggle, onRun, onDelete, isLoading }: SkillCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  
  return (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      layout
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className={`relative p-4 rounded-xl border transition-colors duration-200 ${
        skill.enabled 
          ? 'bg-gradient-to-br from-gray-800 to-gray-900 border-cyan-500/30' 
          : 'bg-gray-800/50 border-gray-700/50'
      } ${isHovered ? 'shadow-lg shadow-cyan-500/10' : ''}`}
    >
      {/* 头部 */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <Sparkles className={`w-4 h-4 ${skill.enabled ? 'text-cyan-400' : 'text-gray-500'}`} />
          <span className={`font-semibold ${skill.enabled ? 'text-cyan-300' : 'text-gray-400'}`}>
            {skill.name}
          </span>
        </div>
        
        <motion.span
          initial={false}
          animate={{ 
            backgroundColor: skill.enabled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(107, 114, 128, 0.2)',
            color: skill.enabled ? '#4ade80' : '#9ca3af'
          }}
          className="text-xs px-2 py-0.5 rounded-full font-medium"
        >
          {skill.enabled ? '启用' : '禁用'}
        </motion.span>
      </div>
      
      {/* 描述 */}
      <p className="text-sm text-gray-400 mb-3 line-clamp-2">
        {skill.description || '暂无描述'}
      </p>
      
      {/* 操作按钮 */}
      <div className="flex gap-2">
        {/* 启用/禁用按钮 */}
        <motion.button
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
          onClick={() => onToggle(skill)}
          disabled={isLoading}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            skill.enabled
              ? 'bg-gray-700 hover:bg-gray-600 text-gray-200'
              : 'bg-green-600/20 hover:bg-green-600/30 text-green-400 border border-green-500/30'
          } disabled:opacity-50`}
        >
          <motion.span
            animate={isLoading ? { rotate: 360 } : { rotate: 0 }}
            transition={isLoading ? { duration: 1, repeat: Infinity } : {}}
          >
            <Power className="w-3.5 h-3.5" />
          </motion.span>
          {skill.enabled ? '禁用' : '启用'}
        </motion.button>
        
        {/* 运行按钮 */}
        <motion.button
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
          onClick={() => onRun(skill)}
          disabled={isLoading}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 transition-colors disabled:opacity-50"
        >
          <motion.span
            animate={isLoading ? { rotate: 360 } : { rotate: 0 }}
            transition={isLoading ? { duration: 1, repeat: Infinity } : {}}
          >
            <Play className="w-3.5 h-3.5" />
          </motion.span>
          运行
        </motion.button>
        
        {/* 删除按钮 */}
        <motion.button
          variants={buttonVariants}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(239, 68, 68, 0.3)' }}
          whileTap="tap"
          onClick={() => onDelete(skill)}
          disabled={isLoading}
          className="px-3 py-2 rounded-lg text-sm font-medium bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 transition-colors disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </motion.button>
      </div>
    </motion.div>
  )
}

// ============ 主组件 ============

export default function SkillsPanelOptimized() {
  const [skills, setSkills] = useState<Skill[]>([])
  const [newSkillURL, setNewSkillURL] = useState('')
  const [loading, setLoading] = useState(false)
  const [actionSkill, setActionSkill] = useState<string | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [isExpanded, setIsExpanded] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)
  const { log } = useLogger()
  
  // 添加 Toast
  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
  }, [])
  
  // 移除 Toast
  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])
  
  // 刷新技能列表
  const refreshSkills = useCallback(async () => {
    try {
      const list: Skill[] = await window.electronAPI.skillsList()
      setSkills(list || [])
      log('info', `Loaded ${list.length} skills`, 'SkillsPanel')
    } catch (error) {
      log('error', `Failed to load skills: ${error}`, 'SkillsPanel')
      addToast('error', '加载技能列表失败')
    }
  }, [log, addToast])
  
  useEffect(() => {
    refreshSkills()
  }, [refreshSkills])
  
  // 切换技能状态
  const toggleSkill = async (skill: Skill) => {
    setActionSkill(skill.name)
    log('info', `Toggling skill: ${skill.name}`, 'SkillsPanel')
    
    try {
      await window.electronAPI.skillsToggle(skill.name, !skill.enabled)
      await refreshSkills()
      addToast('success', `${skill.name} 已${!skill.enabled ? '启用' : '禁用'}`)
    } catch (error) {
      log('error', `Failed to toggle skill: ${error}`, 'SkillsPanel')
      addToast('error', `操作失败: ${error}`)
    } finally {
      setActionSkill(null)
    }
  }
  
  // 安装技能
  const installSkill = async () => {
    if (!newSkillURL.trim()) return
    
    setLoading(true)
    log('info', `Installing skill from: ${newSkillURL}`, 'SkillsPanel')
    
    try {
      const result = await window.electronAPI.skillsInstall(newSkillURL)
      
      if (result.error) {
        log('error', `Install failed: ${result.error}`, 'SkillsPanel')
        addToast('error', `安装失败: ${result.error}`)
      } else {
        log('info', `Skill installed: ${result.skill}`, 'SkillsPanel')
        addToast('success', `成功安装: ${result.skill}`)
        setNewSkillURL('')
        await refreshSkills()
      }
    } catch (error) {
      log('error', `Install exception: ${error}`, 'SkillsPanel')
      addToast('error', `安装异常: ${error}`)
    } finally {
      setLoading(false)
    }
  }
  
  // 运行技能
  const runSkill = async (skill: Skill) => {
    setActionSkill(skill.name)
    log('info', `Running skill: ${skill.name}`, 'SkillsPanel')
    
    // 简单的输入对话框
    const input = window.prompt(`输入参数给 ${skill.name}`)
    if (input === null) return // 用户取消
    
    try {
      const result = await window.electronAPI.skillsRun(skill.name, input)
      
      if (result.error) {
        log('error', `Run failed: ${result.error}`, 'SkillsPanel')
        addToast('error', `运行失败: ${result.error}`)
      } else {
        log('info', `Skill output: ${result.output}`, 'SkillsPanel')
        addToast('success', `运行完成`)
        // 显示输出
        window.alert(`输出:\n${result.output}`)
      }
    } catch (error) {
      log('error', `Run exception: ${error}`, 'SkillsPanel')
      addToast('error', `运行异常: ${error}`)
    } finally {
      setActionSkill(null)
    }
  }
  
  // 删除技能
  const deleteSkill = async (skill: Skill) => {
    if (!window.confirm(`确定删除技能 "${skill.name}" 吗？此操作不可撤销。`)) {
      return
    }
    
    setActionSkill(skill.name)
    log('info', `Deleting skill: ${skill.name}`, 'SkillsPanel')
    
    try {
      const result = await window.electronAPI.skillsDelete(skill.name)
      
      if (result.error) {
        log('error', `Delete failed: ${result.error}`, 'SkillsPanel')
        addToast('error', `删除失败: ${result.error}`)
      } else {
        log('info', `Skill deleted: ${skill.name}`, 'SkillsPanel')
        addToast('success', `已删除: ${skill.name}`)
        await refreshSkills()
      }
    } catch (error) {
      log('error', `Delete exception: ${error}`, 'SkillsPanel')
      addToast('error', `删除异常: ${error}`)
    } finally {
      setActionSkill(null)
    }
  }
  
  // 键盘快捷键
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newSkillURL.trim()) {
      installSkill()
    }
  }
  
  return (
    <>
      {/* Toast 通知 */}
      <AnimatePresence>
        {toasts.map(toast => (
          <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </AnimatePresence>
      
      {/* 主面板 */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col h-full bg-gradient-to-b from-gray-900 to-gray-950 text-white"
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-cyan-400">技能管理</h2>
            <span className="text-xs text-gray-500">({skills.length})</span>
          </div>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded hover:bg-gray-800 transition-colors"
          >
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="w-5 h-5 text-gray-400" />
            </motion.div>
          </motion.button>
        </div>
        
        {/* 可折叠内容 */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-1 flex flex-col overflow-hidden"
            >
              {/* 安装区域 */}
              <div className="p-4 border-b border-gray-800">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSkillURL}
                    onChange={(e) => setNewSkillURL(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="输入 GitHub 仓库 URL 安装技能"
                    disabled={loading}
                    className="flex-1 px-3 py-2 rounded-l-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-colors disabled:opacity-50"
                  />
                  
                  <motion.button
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                    onClick={installSkill}
                    disabled={loading || !newSkillURL.trim()}
                    className="px-4 py-2 rounded-r-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? (
                      <motion.span variants={buttonVariants} animate="loading">
                        <Loader2 className="w-4 h-4" />
                      </motion.span>
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {loading ? '安装中...' : '安装'}
                  </motion.button>
                </div>
              </div>
              
              {/* 技能列表 */}
              <div 
                ref={listRef}
                className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin"
              >
                <AnimatePresence mode="popLayout">
                  {skills.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center py-12 text-gray-500"
                    >
                      <Sparkles className="w-12 h-12 mb-4 opacity-50" />
                      <p className="text-center">
                        暂无技能<br />
                        <span className="text-sm">从 GitHub 安装新技能开始使用</span>
                      </p>
                    </motion.div>
                  ) : (
                    skills.map((skill) => (
                      <SkillCard
                        key={skill.name}
                        skill={skill}
                        onToggle={toggleSkill}
                        onRun={runSkill}
                        onDelete={deleteSkill}
                        isLoading={actionSkill === skill.name}
                      />
                    ))
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  )
}

// ============ 导出 Hook 供其他组件使用 ============

export { useLogger }
export type { LogEntry, Skill, ToastMessage }
