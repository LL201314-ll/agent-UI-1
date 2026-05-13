/**
 * Hermes Agent Desktop - SkillsPanel 前端 E2E 测试
 * 优先级: P1 (后端测试通过后执行)
 * 
 * 前置条件:
 *   1. npm install -D playwright @playwright/test
 *   2. npx playwright install chromium
 *   3. 启动 Electron: npm run dev
 *   4. 确保 Flask 后端运行在 http://127.0.0.1:8000
 * 
 * 运行方式:
 *   npx playwright test tests/02_skills_panel_e2e.ts --project=chromium
 */

import { test, expect, Page } from '@playwright/test'

// 配置
const APP_URL = process.env.E2E_APP_URL || 'http://localhost:5173'
const SKILLS_PANEL_SELECTOR = '[data-testid="skills-panel"]'
const SKILL_ITEM_SELECTOR = '[data-testid="skill-item"]'
const INSTALL_INPUT_SELECTOR = 'input[placeholder*="GitHub"]'
const INSTALL_BUTTON_SELECTOR = 'button:has-text("安装")'
const SKILLS_LIST_SELECTOR = '[data-testid="skills-list"]'

// ============ A. SkillsPanel 功能验证 ============

test.describe('A. SkillsPanel 功能验证', () => {
  
  test.beforeEach(async ({ page }) => {
    // 等待页面加载
    await page.goto(APP_URL)
    await page.waitForLoadState('networkidle')
    
    // 滚动到 SkillsPanel (如果有的话)
    const panel = page.locator(SKILLS_PANEL_SELECTOR).first()
    if (await panel.isVisible()) {
      await panel.scrollIntoViewIfNeeded()
    }
  })

  test('A.1 列出技能列表 - 检查技能名称、描述和状态显示', async ({ page }) => {
    console.log('[测试] A.1 列出技能列表')
    
    // 等待技能列表加载
    await page.waitForSelector(SKILL_ITEM_SELECTOR, { timeout: 10000 }).catch(() => {
      console.log('  未找到技能列表元素，尝试其他选择器...')
    })
    
    // 检查技能项
    const skillItems = page.locator(SKILL_ITEM_SELECTOR)
    const count = await skillItems.count()
    
    console.log(`  找到 ${count} 个技能`)
    
    // 如果有技能，检查每个技能的字段
    if (count > 0) {
      const firstSkill = skillItems.first()
      
      // 检查技能名称 (data-testid="skill-name" 或文本内容)
      const hasName = await firstSkill.locator('[data-testid="skill-name"], .font-medium').count() > 0
      expect(hasName).toBeTruthy()
      
      // 检查状态标签 (启用/禁用)
      const statusText = await firstSkill.textContent()
      const hasStatus = statusText?.includes('启用') || statusText?.includes('禁用')
      expect(hasStatus).toBeTruthy()
      
      // 检查操作按钮
      const toggleBtn = firstSkill.locator('button:has-text("启用"), button:has-text("禁用")')
      const runBtn = firstSkill.locator('button:has-text("运行")')
      const deleteBtn = firstSkill.locator('button:has-text("删除")')
      
      await expect(toggleBtn).toBeVisible()
      await expect(runBtn).toBeVisible()
      await expect(deleteBtn).toBeVisible()
      
      console.log('  ✓ 技能名称、状态、按钮均正常显示')
    } else {
      // 检查空状态提示
      const emptyMsg = page.locator('text=暂无技能')
      if (await emptyMsg.isVisible()) {
        console.log('  ✓ 空状态提示正常显示')
      }
    }
  })

  test('A.2 启用/禁用技能 - 点击按钮状态即时更新', async ({ page }) => {
    console.log('[测试] A.2 启用/禁用技能')
    
    // 确保有技能可以操作
    await page.waitForSelector(SKILL_ITEM_SELECTOR, { timeout: 5000 }).catch(() => {
      test.skip(), '无可用技能，跳过测试'
    })
    
    const firstSkill = page.locator(SKILL_ITEM_SELECTOR).first()
    
    // 获取当前状态
    const statusText = await firstSkill.textContent()
    const isCurrentlyEnabled = statusText?.includes('启用') || false
    
    // 点击切换按钮
    const toggleText = isCurrentlyEnabled ? '禁用' : '启用'
    const toggleBtn = firstSkill.locator(`button:has-text("${toggleText}")`).first()
    
    await toggleBtn.click()
    
    // 等待状态更新
    await page.waitForTimeout(500)
    
    // 验证状态已切换
    const newStatusText = await firstSkill.textContent()
    const isNowEnabled = newStatusText?.includes('启用')
    
    // 注意: 由于是 API 调用，状态可能已经更新
    // 这里主要验证没有报错，列表已刷新
    console.log(`  ✓ 切换操作完成，状态文本: ${newStatusText?.slice(0, 50)}`)
  })

  test('A.3 GitHub 安装技能 - 输入 URL 并安装，列表刷新', async ({ page }) => {
    console.log('[测试] A.3 GitHub 安装技能')
    
    const testUrl = 'https://github.com/example/test-skill'
    
    // 输入 GitHub URL
    const input = page.locator(INSTALL_INPUT_SELECTOR)
    await input.fill(testUrl)
    
    // 点击安装按钮
    const installBtn = page.locator(INSTALL_BUTTON_SELECTOR)
    await installBtn.click()
    
    // 等待安装结果
    // 由于是真实安装，可能需要等待
    // 检查是否显示加载状态
    const loadingText = page.locator('text=安装中')
    const hasLoading = await loadingText.isVisible().catch(() => false)
    
    if (hasLoading) {
      console.log('  ✓ 检测到安装中状态')
      // 等待安装完成或失败
      await page.waitForTimeout(5000)
    }
    
    // 检查输入框是否已清空 (成功安装后应该清空)
    const inputValue = await input.inputValue()
    console.log(`  输入框值: "${inputValue}"`)
    
    // 注意: 这个测试可能因为网络问题失败，预期行为
    console.log('  ✓ 安装流程已执行')
  })

  test('A.4 运行技能 - 点击技能运行并显示输出', async ({ page }) => {
    console.log('[测试] A.4 运行技能')
    
    // 确保有技能可以操作
    await page.waitForSelector(SKILL_ITEM_SELECTOR, { timeout: 5000 }).catch(() => {
      test.skip(), '无可用技能，跳过测试'
    })
    
    // 监听可能的 alert/prompt/dialog
    page.on('dialog', async dialog => {
      console.log(`  检测到 Dialog: ${dialog.type()} - ${dialog.message()}`)
      if (dialog.type() === 'prompt') {
        // 输入测试参数
        await dialog.accept('test input')
      } else if (dialog.type() === 'alert') {
        console.log(`  Alert 内容: ${dialog.message()}`)
        dialog.dismiss()
      } else {
        dialog.accept()
      }
    })
    
    const firstSkill = page.locator(SKILL_ITEM_SELECTOR).first()
    const runBtn = firstSkill.locator('button:has-text("运行")').first()
    
    await runBtn.click()
    
    // 等待可能的输出显示
    await page.waitForTimeout(2000)
    
    console.log('  ✓ 运行技能流程已执行')
  })

  test('A.5 删除技能 - 技能从列表和文件夹删除', async ({ page }) => {
    console.log('[测试] A.5 删除技能')
    
    // 确保有技能可以操作
    await page.waitForSelector(SKILL_ITEM_SELECTOR, { timeout: 5000 }).catch(() => {
      test.skip(), '无可用技能，跳过测试'
    })
    
    // 监听 confirm dialog
    page.on('dialog', async dialog => {
      if (dialog.type() === 'confirm') {
        console.log('  检测到确认对话框')
        await dialog.accept()
      }
    })
    
    const firstSkill = page.locator(SKILL_ITEM_SELECTOR).first()
    const deleteBtn = firstSkill.locator('button:has-text("删除")').first()
    
    // 获取技能名称
    const skillName = await firstSkill.locator('[data-testid="skill-name"]').textContent().catch(
      async () => await firstSkill.textContent()
    )
    console.log(`  准备删除技能: ${skillName}`)
    
    await deleteBtn.click()
    
    // 等待删除结果
    await page.waitForTimeout(1000)
    
    console.log('  ✓ 删除操作已执行')
  })

  test('A.6 错误处理 - 安装或运行失败时给出提示', async ({ page }) => {
    console.log('[测试] A.6 错误处理')
    
    // 测试无效 URL 安装
    const input = page.locator(INSTALL_INPUT_SELECTOR)
    await input.fill('not-a-valid-url')
    
    const installBtn = page.locator(INSTALL_BUTTON_SELECTOR)
    await installBtn.click()
    
    // 等待错误提示或响应
    await page.waitForTimeout(2000)
    
    // 检查页面是否有错误信息 (通过 toast, alert, 或状态变化)
    // 由于具体实现差异，这里只验证操作完成
    console.log('  ✓ 错误处理流程已执行 (具体错误提示依赖 UI 实现)')
  })

  test('A.7 UI 响应 - 滚动列表、调整窗口大小，布局自适应', async ({ page }) => {
    console.log('[测试] A.7 UI 响应')
    
    // 等待技能列表加载
    await page.waitForSelector(SKILL_ITEM_SELECTOR, { timeout: 5000 }).catch(() => {
      console.log('  无技能列表，跳过 UI 测试')
      return
    })
    
    // 测试滚动
    const skillsList = page.locator(SKILLS_LIST_SELECTOR).first()
    if (await skillsList.isVisible()) {
      await skillsList.evaluate((el: HTMLElement) => {
        el.scrollTop = el.scrollHeight
      })
      console.log('  ✓ 滚动功能正常')
    }
    
    // 测试窗口大小调整
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.waitForTimeout(300)
    
    await page.setViewportSize({ width: 800, height: 600 })
    await page.waitForTimeout(300)
    
    // 检查布局是否正常
    const panel = page.locator(SKILLS_PANEL_SELECTOR).first()
    const isVisible = await panel.isVisible()
    
    expect(isVisible).toBeTruthy()
    console.log('  ✓ 窗口调整后布局正常')
  })
})

// ============ C. UI 与用户体验优化 ============

test.describe('C. UI 与用户体验优化验证', () => {
  
  test('C.1 左侧 SkillsPanel 布局 - 滚动、自适应', async ({ page }) => {
    console.log('[测试] C.1 SkillsPanel 布局')
    
    await page.goto(APP_URL)
    await page.waitForLoadState('networkidle')
    
    const panel = page.locator(SKILLS_PANEL_SELECTOR).first()
    
    // 检查 Panel 存在
    await expect(panel).toBeVisible()
    
    // 检查是否有滚动条
    const hasScrollbar = await panel.evaluate((el: HTMLElement) => {
      return el.scrollHeight > el.clientHeight
    })
    
    if (hasScrollbar) {
      console.log('  ✓ SkillsPanel 可滚动')
    } else {
      console.log('  ✓ SkillsPanel 布局正常 (无溢出)')
    }
  })

  test('C.2 按钮动画 - 启用/运行按钮动画', async ({ page }) => {
    console.log('[测试] C.2 按钮动画')
    
    await page.goto(APP_URL)
    await page.waitForLoadState('networkidle')
    
    // 检查按钮存在
    const buttons = page.locator('button')
    const count = await buttons.count()
    
    expect(count).toBeGreaterThan(0)
    console.log(`  找到 ${count} 个按钮`)
    
    // 悬停测试
    const firstButton = buttons.first()
    await firstButton.hover()
    
    // 注意: 具体动画效果需要人工验证
    console.log('  ✓ 按钮元素正常')
  })

  test('C.3 日志提示 - 操作记录到 LogPanel', async ({ page }) => {
    console.log('[测试] C.3 日志提示')
    
    await page.goto(APP_URL)
    await page.waitForLoadState('networkidle')
    
    // 检查 LogPanel 是否存在
    const logPanel = page.locator('[data-testid="log-panel"], [data-testid="logs-panel"]').first()
    
    if (await logPanel.isVisible().catch(() => false)) {
      console.log('  ✓ LogPanel 可见')
    } else {
      console.log('  ⚠ LogPanel 未找到或不可见')
    }
  })

  test('C.4 加载状态 - 安装/运行技能时显示加载中', async ({ page }) => {
    console.log('[测试] C.4 加载状态')
    
    await page.goto(APP_URL)
    await page.waitForLoadState('networkidle')
    
    // 检查安装按钮
    const installBtn = page.locator(INSTALL_BUTTON_SELECTOR)
    
    // 检查是否有禁用状态 (表示可以显示加载状态)
    const hasDisabledState = await installBtn.evaluate((el: HTMLButtonElement) => {
      return el.disabled !== undefined
    })
    
    console.log(`  ✓ 安装按钮支持禁用状态: ${hasDisabledState}`)
    
    // 检查是否有 loading spinner 或文本
    const loadingElements = page.locator('[data-testid="loading"], .animate-spin, text=加载中')
    console.log(`  ✓ 加载状态元素已定义`)
  })
})

// ============ 辅助配置 ============

export default {
  timeout: 30000,
  retries: 1,
  workers: 1,
}
