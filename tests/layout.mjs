import { _electron as electron } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const electronBinary = process.platform === 'darwin'
  ? path.join(root, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron')
  : path.join(root, 'node_modules/electron/dist/electron.exe')
const dir = path.join(root, 'tests', '.tmp', 'layout')
const dataDir = path.join(dir, 'data')
const startupDir = path.join(dir, 'startup')
fs.rmSync(dir, { recursive: true, force: true })
fs.mkdirSync(dataDir, { recursive: true })
fs.mkdirSync(startupDir, { recursive: true })

const now = new Date()
const task = {
  id: 'layout-one-task',
  title: '只有一项待办时的布局，标题很长时也能在紧凑窗口中展开并阅读完整内容',
  note: Array.from({ length: 20 }, (_, index) => `第 ${index + 1} 行备注`).join('\n'),
  important: false,
  urgent: false,
  createdAt: new Date(now.getTime() - 60_000).toISOString(),
  updatedAt: null,
  archivedAt: null
}

fs.writeFileSync(
  path.join(dataDir, 'tasks.json'),
  JSON.stringify({ version: 1, tasks: [task] }, null, 2),
  'utf8'
)
fs.writeFileSync(
  path.join(dataDir, 'settings.json'),
  JSON.stringify(
    { theme: 'dark', alwaysOnTop: false, launchAtLogin: false, windowPosition: null },
    null,
    2
  ),
  'utf8'
)

let passed = 0
let failed = 0
const failures = []

function check(condition, message) {
  if (condition) {
    passed += 1
    console.log(`PASS  ${message}`)
  } else {
    failed += 1
    failures.push(message)
    console.error(`FAIL  ${message}`)
  }
}

const env = {
  ...process.env,
  FUJIAN_TEST_HIDDEN: '1',
  FUJIAN_LANGUAGE: 'zh-CN',
  FUJIAN_DATA_DIR: dataDir,
  FUJIAN_STARTUP_DIR: startupDir
}
delete env.ELECTRON_RUN_AS_NODE

let app
try {
  app = await electron.launch({
    executablePath: electronBinary,
    args: [root, '--no-sandbox'],
    cwd: root,
    env,
    timeout: 30_000
  })
  const page = await app.firstWindow({ timeout: 30_000 })
  await page.locator('.app').waitFor({ state: 'visible', timeout: 15_000 })
  await page.waitForTimeout(1000)

  const geometry = await page.evaluate(() => {
    const appEl = document.querySelector('.app')
    if (!(appEl instanceof HTMLElement)) throw new Error('missing .app')
    const style = getComputedStyle(document.body)
    const appRect = appEl.getBoundingClientRect()
    return {
      contentHeight:
        Math.ceil(appRect.height) +
        (Number.parseFloat(style.paddingTop) || 0) +
        (Number.parseFloat(style.paddingBottom) || 0),
      innerHeight,
      innerWidth,
      appBottom: appRect.bottom,
      taskCount: document.querySelectorAll('.task').length
    }
  })
  const windowState = await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]
    return { contentSize: window.getContentSize() }
  })

  check(geometry.taskCount === 1, '单任务布局已加载')
  check(
    Math.abs(windowState.contentSize[1] - geometry.contentHeight) <= 1,
    '窗口高度与单任务内容高度一致，没有底部空白'
  )
  check(
    geometry.innerHeight - geometry.appBottom <= 1,
    '内容表面一直铺到窗口底部'
  )

  const dragEdges = await page.evaluate(() => {
    const rect = (selector) => {
      const element = document.querySelector(selector)
      if (!(element instanceof HTMLElement)) return null
      const bounds = element.getBoundingClientRect()
      return {
        top: bounds.top,
        right: bounds.right,
        bottom: bounds.bottom,
        left: bounds.left,
        width: bounds.width,
        height: bounds.height,
        region: getComputedStyle(element).getPropertyValue('-webkit-app-region')
      }
    }
    return {
      top: rect('.window-drag-edge--top'),
      left: rect('.window-drag-edge--left'),
      right: rect('.window-drag-edge--right'),
      addButton: rect('.add-button')
    }
  })
  check(
    dragEdges.top?.top === 0 &&
      dragEdges.top.width === geometry.innerWidth &&
      dragEdges.top.height === 16 &&
      dragEdges.left?.left === 0 &&
      dragEdges.right?.right === geometry.innerWidth &&
      dragEdges.top.region === 'drag' &&
      dragEdges.left.region === 'drag' &&
      dragEdges.right.region === 'drag',
    '顶部与左右边缘都有拖拽热区'
  )
  check(
    dragEdges.top?.bottom != null &&
      dragEdges.addButton != null &&
      dragEdges.top.bottom <= dragEdges.addButton.top,
    '边缘拖拽区没有覆盖顶部按钮'
  )

  const taskCard = page.locator('.task')
  const summary = taskCard.locator('.task__summary')
  const headerOffsets = () => summary.evaluate((element) => {
    const left = element.getBoundingClientRect().left
    return ['.priority-mark', '.task__title'].map((selector) =>
      element.querySelector(selector).getBoundingClientRect().left - left
    )
  })
  const hasBalancedDetail = () => taskCard.evaluate((element) => {
    const card = element.getBoundingClientRect()
    return ['.task__note', '.task__meta', '.task__actions'].every((selector) => {
      const row = element.querySelector(selector).getBoundingClientRect()
      return Math.abs(row.left - card.left - 13) < 1 && Math.abs(card.right - row.right - 13) < 1
    })
  })

  const collapsedHeaderOffsets = await headerOffsets()
  await summary.click()
  check(await hasBalancedDetail(), '常规布局的正文、时间和操作区左右各留 13px')
  check(
    (await headerOffsets()).every((offset, index) => offset === collapsedHeaderOffsets[index]),
    '展开待办时保留优先级标记和标题的原有位置'
  )
  await summary.click()

  await page.locator('.add-button').click()
  await page.locator('.composer').waitFor({ state: 'visible' })
  check(
    (await page.locator('.composer__hint').count()) === 0 &&
      !(await page.locator('.composer__footer').innerText()).includes('Enter 添加'),
    '添加面板不再显示 Enter 添加 提示'
  )

  await page.keyboard.press('Escape')
  await page.locator('.composer').waitFor({ state: 'hidden' })
  await page.waitForFunction((height) => innerHeight === height, geometry.innerHeight)
  await app.evaluate(({ BrowserWindow, screen }) => {
    const { x, y } = screen.getPrimaryDisplay().workArea
    BrowserWindow.getAllWindows()[0].setPosition(x + 50, y + 40)
  })
  const grip = page.getByRole('button', { name: '调整窗口大小', exact: true })
  const dateLine = page.locator('.date-line')
  const gripBounds = await grip.boundingBox()
  const gripX = gripBounds.x + gripBounds.width / 2
  const gripY = gripBounds.y + gripBounds.height / 2
  await page.mouse.move(gripX, gripY)
  await page.mouse.down()
  await page.mouse.move(gripX - 220, gripY, { steps: 10 })
  await page.mouse.up()
  await page.waitForFunction(() => innerWidth === 214)
  const compactSize = await page.evaluate(() => [innerWidth, innerHeight])
  const [tabs, actions] = await Promise.all([
    page.getByRole('tablist').boundingBox(),
    page.locator('.topbar__actions').boundingBox()
  ])
  check(
    !(await dateLine.isVisible()) && tabs.x + tabs.width <= actions.x &&
      Math.abs(tabs.y - actions.y) <= 1 && actions.x + actions.width <= compactSize[0],
    '拖到待办最小宽度时，标签与三个按钮合为一行且均未超出窗口'
  )

  const taskTitle = summary.locator('.task__title')
  check(await taskTitle.evaluate((el) => el.scrollWidth > el.clientWidth), '紧凑布局收起时仅显示一行标题')
  await summary.click()
  const detail = page.locator('.task__note')
  check(await hasBalancedDetail(), '紧凑布局同样使用对称边距')
  check(await detail.evaluate((el) => el.scrollHeight > el.clientHeight), '紧凑布局的长备注可在原处滚动')
  if (process.platform === 'darwin') {
    const content = page.locator('.main-content')
    check(
      await content.evaluate((el) => [el, ...el.querySelectorAll('.task-list, .task__note')].every(
        (node) => getComputedStyle(node).scrollbarWidth === 'none' && node.clientWidth === node.offsetWidth
      )),
      'macOS 待办列表和长备注隐藏滚动条且不预留轨道宽度'
    )
    await summary.hover()
    await page.mouse.wheel(0, 500)
    await page.waitForFunction(() => {
      const el = document.querySelector('.main-content')
      return el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop <= 1
    }, null, { timeout: 3000 })
  }
  const archive = page.getByRole('button', { name: '归档', exact: true })
  await archive.scrollIntoViewIfNeeded()
  const [archiveBounds, compactGripBounds, scrolledTabs] = await Promise.all([
    archive.boundingBox(), grip.boundingBox(), page.getByRole('tablist').boundingBox()
  ])
  check(
    scrolledTabs.y === tabs.y && archiveBounds.y + archiveBounds.height <= compactGripBounds.y,
    '滚动到任务操作时，顶部标签和缩放手柄保持在原位'
  )
  await summary.click()

  const resize = async (tab, width, height) => {
    await page.evaluate(([tab, width, height]) => {
      window.fujian.resizeWindowManually(tab, { width, height }, true)
    }, [tab, width, height])
  }
  await page.getByRole('tab', { name: '随记' }).click()
  await page.waitForFunction(() => innerWidth === 408)
  await resize('notes', 214, 220)
  await page.waitForFunction(() => innerWidth === 320 && innerHeight === 220)
  check(await dateLine.isVisible(), '随记保留常规布局和 320px 最小宽度')

  await page.getByRole('tab', { name: '待办' }).click()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, compactSize)
  check(!(await dateLine.isVisible()), '切回待办时恢复之前保存的紧凑尺寸')
  await resize('tasks', 225, 200)
  await page.waitForFunction(() => innerWidth === 225)
  check(!(await dateLine.isVisible()), '待办宽度为 225px 时使用紧凑布局')
  await resize('tasks', 226, 200)
  await page.waitForFunction(() => innerWidth === 226)
  const regularToolbarFits = await page.locator('.main-header').evaluate((header) => {
    const date = header.querySelector('.date-line')
    const actions = header.querySelector('.topbar__actions').getBoundingClientRect()
    const tabs = header.querySelector('.view-switch').getBoundingClientRect()
    return date.scrollWidth <= date.clientWidth && date.getBoundingClientRect().right <= actions.left &&
      actions.right <= innerWidth && actions.bottom <= tabs.top
  })
  check(await dateLine.isVisible() && regularToolbarFits, '待办宽度为 226px 时恢复常规布局，日期和按钮不重叠')
  await resize('tasks', 300, 200)
  await page.waitForFunction(() => innerWidth === 300)
  check(await dateLine.isVisible(), '旧切换点 300px 现在使用常规布局')
  await page.getByRole('tab', { name: '随记' }).click()
  await page.waitForFunction(() => innerWidth === 320 && innerHeight === 220)
  check(await dateLine.isVisible(), '切回随记时恢复之前保存的常规尺寸')

  console.log(`\nRESULT passed=${passed} failed=${failed}`)
  if (failed) console.log('Failures:', failures)
} catch (error) {
  failed += 1
  console.error('TEST CRASH:', error)
} finally {
  try { await app?.close() } catch { /* ignore */ }
  fs.rmSync(dir, { recursive: true, force: true })
}

process.exit(failed ? 1 : 0)
