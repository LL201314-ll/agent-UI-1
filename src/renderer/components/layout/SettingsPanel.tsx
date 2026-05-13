import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings, X, Key, Cpu, Eye, FlaskConical, ExternalLink } from 'lucide-react'
import { useChatStore } from '../../lib/store'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Switch } from '@radix-ui/react-switch'
import * as Tooltip from '@radix-ui/react-tooltip'

export const SettingsPanel: React.FC = () => {
  const { settings, updateSettings } = useChatStore()
  const [open, setOpen] = useState(false)
  const [apiKey, setApiKey] = useState(settings.deepseekApiKey)

  const handleSave = async () => {
    updateSettings({ deepseekApiKey: apiKey })
    // Try to persist to env
    try {
      await (window as any).api?.setEnv('DEEPSEEK_API_KEY', apiKey)
    } catch {}
    setOpen(false)
  }

  return (
    <>
      <Tooltip.Provider>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button
              onClick={() => setOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
            >
              <Settings className="h-4 w-4" />
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content className="bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded-md border border-border">
              设置
              <Tooltip.Arrow className="fill-secondary" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-50"
            >
              <div className="rounded-2xl border border-border/50 bg-card shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Settings className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-sm">设置</h2>
                      <p className="text-xs text-muted-foreground">配置 Hermes Agent</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                  {/* API Key */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <Key className="h-3.5 w-3.5 text-muted-foreground" />
                      DeepSeek API Key
                    </label>
                    <Input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                      className="bg-secondary/50"
                    />
                    <p className="text-[10px] text-muted-foreground/60">
                      从{' '}
                      <a
                        href="https://platform.deepseek.com/api_keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        platform.deepseek.com
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>{' '}
                      获取
                    </p>
                  </div>

                  {/* Model */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
                      模型
                    </label>
                    <select
                      value={settings.deepseekModel}
                      onChange={(e) => updateSettings({ deepseekModel: e.target.value })}
                      className="flex h-9 w-full rounded-lg border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="deepseek-chat">deepseek-chat (通用)</option>
                      <option value="deepseek-coder">deepseek-coder (代码)</option>
                      <option value="deepseek-reasoner">deepseek-reasoner (推理)</option>
                    </select>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">流式输出</p>
                          <p className="text-[10px] text-muted-foreground/60">打字机效果，逐字显示回复</p>
                        </div>
                      </div>
                      <Switch
                        checked={settings.streamingEnabled}
                        onCheckedChange={(v) => updateSettings({ streamingEnabled: v })}
                        className="data-[state=checked]:bg-primary"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="h-3.5 w-3.5 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">思考链</p>
                          <p className="text-[10px] text-muted-foreground/60">显示 AI 推理过程</p>
                        </div>
                      </div>
                      <Switch
                        checked={settings.thinkingChainEnabled}
                        onCheckedChange={(v) => updateSettings({ thinkingChainEnabled: v })}
                        className="data-[state=checked]:bg-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border/50 bg-secondary/20">
                  <Button variant="ghost" onClick={() => setOpen(false)}>取消</Button>
                  <Button onClick={handleSave} className="glow-blue">保存</Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
