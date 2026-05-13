import React, { ReactNode, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Menu } from 'lucide-react'

interface LayoutProps {
  children?: ReactNode
  sidebar: ReactNode
  chatArea: ReactNode
  logPanel: ReactNode
}

// 侧边栏宽度
const SIDEBAR_WIDTH = 260
const LOG_PANEL_WIDTH = 320

export function Layout({ children, sidebar, chatArea, logPanel }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [logPanelOpen, setLogPanelOpen] = useState(true)

  return (
    <div className="flex h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-dark-950 text-gray-100 overflow-hidden">
      {/* 背景装饰 - Cyan + Purple 渐变光晕 */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-radial from-cyan-500/3 to-transparent rounded-full blur-3xl" />
      </div>

      {/* 左侧边栏 - Agent 列表 */}
      <AnimatePresence mode="wait">
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: SIDEBAR_WIDTH, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="relative flex-shrink-0 border-r border-white/5 bg-dark-950/50 backdrop-blur-sm overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 to-transparent pointer-events-none" />
            {sidebar}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* 左侧栏toggle按钮 */}
      <motion.button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-r-lg bg-dark-800 border border-l-0 border-white/10 text-dark-400 hover:text-cyan-400 hover:bg-dark-700 transition-colors"
        style={{ left: sidebarOpen ? SIDEBAR_WIDTH - 1 : 0 }}
      >
        {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
      </motion.button>

      {/* 中间聊天区域 */}
      <main className="relative flex-1 flex flex-col min-w-0">
        {chatArea}
      </main>

      {/* 右侧栏toggle按钮 */}
      <motion.button
        onClick={() => setLogPanelOpen(!logPanelOpen)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        className="absolute right-0 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-l-lg bg-dark-800 border border-r-0 border-white/10 text-dark-400 hover:text-purple-400 hover:bg-dark-700 transition-colors"
        style={{ right: logPanelOpen ? LOG_PANEL_WIDTH - 1 : 0 }}
      >
        {logPanelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
      </motion.button>

      {/* 右侧系统日志 */}
      <AnimatePresence mode="wait">
        {logPanelOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: LOG_PANEL_WIDTH, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="relative flex-shrink-0 border-l border-white/5 bg-dark-950/50 backdrop-blur-sm overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-purple-500/5 to-transparent pointer-events-none" />
            {logPanel}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* 子内容 */}
      {children}
    </div>
  )
}
