import { _electron as electron } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

if (process.platform !== 'darwin') {
  console.log('SKIP  macOS-only test')
  process.exit(0)
}

const root = process.cwd()
const tmp = path.join(root, 'tests', '.tmp', 'macos')
const dataDir = path.join(tmp, 'data')
fs.rmSync(tmp, { recursive: true, force: true })
fs.mkdirSync(dataDir, { recursive: true })

const now = new Date()
fs.writeFileSync(
  path.join(dataDir, 'tasks.json'),
  JSON.stringify(
    {
      version: 1,
      tasks: [
        {
          id: 'macos-test-task',
          title: 'macOS 原生行为检查',
          note: Array.from({ length: 30 }, (_, index) => `第 ${index + 1} 条专注任务详情`).join('\n'),
          important: false,
          urgent: false,
          createdAt: new Date(now.getTime() - 60_000).toISOString(),
          updatedAt: null,
          archivedAt: null
        },
        {
          id: 'another-task',
          title: '另一条普通任务',
          note: '',
          important: false,
          urgent: false,
          createdAt: now.toISOString(),
          updatedAt: null,
          archivedAt: null
        }
      ]
    },
    null,
    2
  ),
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
  FUJIAN_DATA_DIR: dataDir
}
delete env.ELECTRON_RUN_AS_NODE

let app
try {
  app = await electron.launch({
    executablePath: path.join(
      root,
      'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'
    ),
    args: [root],
    cwd: root,
    env,
    timeout: 30_000
  })
  const page = await app.firstWindow({ timeout: 30_000 })
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push(message.text())
  })

  await page.locator('.app').waitFor({ state: 'visible', timeout: 15_000 })
  await page.waitForTimeout(1000)

  const native = await app.evaluate(({ BrowserWindow, app, Menu }) => {
    const window = BrowserWindow.getAllWindows()[0]
    return {
      platform: process.platform,
      version: process.getSystemVersion(),
      contentSize: window.getContentSize(),
      visible: window.isVisible(),
      focused: window.isFocused(),
      alwaysOnTop: window.isAlwaysOnTop(),
      dockVisible: app.dock ? app.dock.isVisible() : null,
      menu: Menu.getApplicationMenu()?.items.map((item) => ({
        label: item.label,
        items: item.submenu?.items.map((child) => ({
          label: child.label,
          accelerator: child.accelerator
        }))
      }))
    }
  })

  check(native.platform === 'darwin', '运行在 macOS')
  check(native.contentSize[0] === 408, '窗口内容宽度保持 408px')
  check(!native.visible && !native.focused, '测试模式窗口隐藏且不抢焦点')
  check(native.dockVisible === false, 'Dock 图标已隐藏，应用作为菜单栏挂件运行')

  // Exercise the native event handlers without stealing focus from the user.
  const setWindowFocus = async (focused) => {
    await app.evaluate(({ BrowserWindow }, active) => {
      BrowserWindow.getAllWindows()[0].emit(active ? 'focus' : 'blur')
    }, focused)
    await page.waitForFunction((active) =>
      document.documentElement.hasAttribute('data-window-inactive') === !active, focused)
    await page.evaluate(async () => {
      const root = document.documentElement
      await Promise.allSettled(root.getAnimations().map((animation) => animation.finished))
    })
  }
  const appearance = () => page.locator('.app').evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      text: style.color,
      noTextShadow: [element, ...element.querySelectorAll('.task__summary, .task__note, .task__time, button')]
        .every((node) => getComputedStyle(node).textShadow === 'none'),
      tint: style.backgroundImage,
      tintAlpha: ['--surface-top', '--surface-bottom'].map((property) => {
        const color = style.getPropertyValue(property)
        return Number(color.match(/, ([.\d]+)\)$/)?.[1] ?? 1)
      }),
      accent: style.getPropertyValue('--accent'),
      theme: document.documentElement.dataset.theme
    }
  })
  const inactive = await appearance()
  check(
    await page.locator('html[data-window-inactive]').count() === 1 &&
      inactive.text.startsWith('rgba(255, 255, 255,') && inactive.tint.includes('gradient'),
    '深色主题未激活启动时显示浅色文字和玻璃底色'
  )
  await setWindowFocus(true)
  const checkFocusCycle = async (label) => {
    const active = await appearance()
    await setWindowFocus(false)
    const blurred = await appearance()
    check(active.noTextShadow && blurred.noTextShadow, `${label}聚焦和失焦时文字均无辉光`)
    check(
      active.theme === blurred.theme &&
        blurred.text.startsWith(active.theme === 'dark' ? 'rgba(255, 255, 255,' : 'rgba(16, 21, 30,') &&
        blurred.tintAlpha.every((alpha, i) => alpha < 0.2 && alpha < active.tintAlpha[i]) &&
        blurred.tint !== active.tint && blurred.accent !== active.accent,
      `${label}失焦时减淡玻璃底色，保留当前主题的文字明暗`
    )
    await setWindowFocus(true)
    check(JSON.stringify(await appearance()) === JSON.stringify(active), `${label}激活后恢复原主题与强调色`)
  }

  const appMenu = native.menu?.find((item) => item.label === '浮笺')
  const fileMenu = native.menu?.find((item) => item.label === '文件')
  const settingsItem = appMenu?.items.find((item) => item.label?.startsWith('设置'))
  const newTaskItem = fileMenu?.items.find((item) => item.label === '新建任务')

  check(Boolean(settingsItem), '应用菜单包含「设置与归档」')
  check(settingsItem?.accelerator === 'Command+,', '设置快捷键为 Command+,')
  check(Boolean(newTaskItem), '文件菜单包含「新建任务」')
  check(newTaskItem?.accelerator === 'Command+N', '新建任务快捷键为 Command+N')

  await app.evaluate(({ Menu }) => {
    const menu = Menu.getApplicationMenu()
    const file = menu?.items.find((item) => item.label === '文件')
    file?.submenu?.items.find((item) => item.label === '新建任务')?.click()
  })
  await page.locator('.composer').waitFor({ state: 'visible', timeout: 5000 })
  check(true, '菜单「新建任务」可以打开输入面板')
  await page.keyboard.press('Escape')
  await page.locator('.composer').waitFor({ state: 'hidden', timeout: 5000 })

  await app.evaluate(({ Menu }) => {
    const menu = Menu.getApplicationMenu()
    const appMenu = menu?.items.find((item) => item.label === '浮笺')
    appMenu?.submenu?.items.find((item) => item.label?.startsWith('设置'))?.click()
  })
  await page.locator('.settings-view').waitFor({ state: 'visible', timeout: 5000 })
  check(true, '菜单「设置与归档」可以打开设置页')
  const menuIcon = page.getByRole('switch', { name: '在菜单栏显示图标' })
  const savedIconPreference = () =>
    JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')).showMenuBarIcon
  check(await menuIcon.isChecked(), '旧设置默认显示菜单栏图标')
  await menuIcon.click()
  await page.locator('.setting-row__hint').waitFor()
  check(!await menuIcon.isChecked() && savedIconPreference() === false, '隐藏图标后保存偏好并提示如何重新打开窗口')
  const canReopen = await app.evaluate(({ app, BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]
    window.close()
    return !window.isDestroyed() && !window.isVisible() && !app.dock.isVisible()
  })
  check(canReopen, '隐藏图标后关闭窗口保留实例，Dock 继续隐藏')
  await menuIcon.click()
  await page.locator('.setting-row__hint').waitFor({ state: 'hidden' })
  check(await menuIcon.isChecked() && savedIconPreference() === true, '恢复菜单栏图标后保存偏好')
  check(
    (await page.evaluate(() => document.documentElement.dataset.platform)) === 'darwin',
    '渲染层识别 macOS 平台样式'
  )
  check(
    (await page.evaluate(() => document.documentElement.dataset.material)) === 'vibrancy',
    '渲染层使用玻璃/半透明材质'
  )
  check(
    await page.locator('.app--vibrancy').evaluate((element) =>
      getComputedStyle(element).borderRadius === '0px' &&
      getComputedStyle(element, '::after').content === 'none'
    ),
    'macOS 玻璃窗口的圆角和外缘由原生窗口绘制'
  )

  const task = page.locator('.task', { hasText: 'macOS 原生行为检查' })
  const toast = page.locator('.toast').filter({
    has: page.getByRole('button', { name: '撤销', exact: true })
  })
  const undoToast = page.locator('.toast').filter({
    has: page.getByText('已撤销归档', { exact: true })
  })
  const matchesWindowSurface = (element) => {
    const app = document.querySelector('.app')
    const surface = getComputedStyle(app)
    const toast = getComputedStyle(element)
    return (
      toast.backgroundColor === surface.backgroundColor &&
      toast.backgroundImage === surface.backgroundImage &&
      toast.backgroundImage !== 'none' &&
      getComputedStyle(element, '::before').backgroundImage === getComputedStyle(app, '::before').backgroundImage &&
      toast.color === surface.color &&
      toast.backdropFilter.startsWith('blur(') && !toast.backdropFilter.includes('saturate')
    )
  }
  for (const label of ['深色', '浅色']) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await page.getByRole('button', { name: '返回任务列表' }).click()
    await task.waitFor()
    await page.waitForFunction((theme) =>
      document.documentElement.dataset.theme === theme && !document.documentElement.getAnimations().length,
      label === '深色' ? 'dark' : 'light')
    await checkFocusCycle(label)
    await task.click({ button: 'right', timeout: 5000 })
    await page.getByRole('menuitem', { name: /归档/ }).click()
    check(
      await toast.evaluate(matchesWindowSurface),
      `归档提醒与${label}主界面共用底色、渐变、高光和文字颜色`
    )
    await toast.getByRole('button', { name: '撤销', exact: true }).click()
    check(
      await undoToast.evaluate(matchesWindowSurface),
      `撤销归档提醒与${label}主界面共用同一套材质`
    )
    await task.waitFor({ state: 'visible', timeout: 5000 })
    await page.getByRole('button', { name: '设置与归档' }).click()
  }

  await page.getByRole('button', { name: '返回任务列表' }).click()
  await task.locator('.task__summary').click()
  await task.locator('.task__note').waitFor()
  const normalAppearance = await task.evaluate(async (element) => {
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished))
    return {
      surface: getComputedStyle(element).backgroundColor,
      note: getComputedStyle(element.querySelector('.task__note')).color
    }
  })
  const compact = page.locator('.app--compact-focus')
  const getSize = () => app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].getContentSize()
  )
  const isPinned = () => app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].isAlwaysOnTop()
  )
  const pin = page.getByRole('button', { name: '窗口置顶', exact: true })
  const unpin = page.getByRole('button', { name: '取消窗口置顶', exact: true })
  const enterFocus = async (target = task) => {
    await target.click({ button: 'right', timeout: 5000 })
    await page.getByRole('menuitem', { name: '进入专注模式' }).click()
    await compact.waitFor({ state: 'visible', timeout: 5000 })
  }
  await enterFocus()
  await page.waitForFunction(() => innerWidth === 272 && innerHeight === 180)
  const focusAppearance = await compact.locator('.compact-focus__card').evaluate((element) => ({
    surface: getComputedStyle(element).backgroundColor,
    note: getComputedStyle(element.querySelector('.task__note')).color
  }))
  check(
    focusAppearance.surface === normalAppearance.surface && focusAppearance.note === normalAppearance.note,
    '专注卡片和备注沿用完整视图的底色和次级文字颜色'
  )
  check(
    await compact.locator('.task').count() === 1 &&
      await page.locator('.topbar, .main-switch, .task__meta').count() === 0,
    '极简专注只显示当前任务并隐藏完整界面的入口和元数据'
  )
  await unpin.waitFor()
  check(await isPinned(), '进入专注时自动开启窗口置顶')
  await checkFocusCycle('置顶专注窗口')
  check(await isPinned(), '切换窗口焦点后仍然置顶')
  const pinPreference = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')).alwaysOnTop
  check(pinPreference === false, '自动置顶只在当前专注期间生效')
  await unpin.click()
  await pin.waitFor()
  check(!(await isPinned()), '专注期间可手动取消置顶')
  await pin.click()
  await unpin.waitFor()
  check(
    await isPinned(),
    '极简专注中的置顶按钮更新了原生窗口状态'
  )

  const details = compact.locator('.compact-focus__details')
  const title = compact.getByRole('heading', { name: 'macOS 原生行为检查' })
  const titleY = (await title.boundingBox()).y
  await details.hover()
  await page.mouse.wheel(0, 300)
  await page.waitForFunction(() => document.querySelector('.compact-focus__details').scrollTop > 0)
  check(
    (await getSize()).join('×') === '272×180' && (await title.boundingBox()).y === titleY,
    '滚动长详情时窗口尺寸和任务标题位置保持不变'
  )

  const grip = page.getByRole('button', { name: '调整专注窗口大小' })
  const gripBounds = await grip.boundingBox()
  const x = gripBounds.x + gripBounds.width / 2
  const y = gripBounds.y + gripBounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 42, y - 30, { steps: 6 })
  await page.mouse.up()
  await page.waitForFunction(() => innerWidth === 230 && innerHeight === 150)
  check((await getSize()).join('×') === '230×150', '拖拽右下角可同时缩小原生窗口的长和宽')
  await grip.press('ArrowRight')
  await page.waitForFunction(() => innerWidth === 242 && innerHeight === 150)
  await grip.press('ArrowDown')
  await page.waitForFunction(() => innerWidth === 242 && innerHeight === 162)
  check(
    await page.getByRole('button', { name: '归档', exact: true }).isVisible(),
    '缩放后归档按钮仍可见'
  )
  await app.evaluate(({ Menu }) => {
    const menu = Menu.getApplicationMenu()
    const appMenu = menu?.items.find((item) => item.label === '浮笺')
    appMenu?.submenu?.items.find((item) => item.label?.startsWith('设置'))?.click()
  })
  await page.keyboard.press('Meta+n')
  await page.waitForTimeout(100)
  check(await compact.isVisible() && await page.locator('.composer, .settings-view').count() === 0,
    '专注期间新建与设置快捷操作不会切回完整界面')

  await page.getByRole('button', { name: '退出专注模式' }).click()
  await page.waitForFunction(() => innerWidth === 408)
  check(await page.locator('.topbar').isVisible(), '退出专注恢复完整界面和窗口宽度')
  await pin.waitFor()
  check(!(await isPinned()), '退出专注时自动关闭窗口置顶')
  await pin.click()
  await unpin.waitFor()
  await enterFocus()
  await page.waitForFunction(() => innerWidth === 242 && innerHeight === 162)
  const savedSize = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')).focusWindowSize
  check(savedSize?.width === 242 && savedSize?.height === 162, '重新进入专注时使用上次保存的尺寸')
  await page.evaluate(() => window.fujian.resizeWindowManually('focus', { width: 1, height: 1 }, false))
  await page.waitForFunction(() => innerWidth === 216 && innerHeight === 124)
  const [smallGrip, smallArchive, smallDetails, smallFooter] = await Promise.all([
    grip.boundingBox(),
    compact.getByRole('button', { name: '归档', exact: true }).boundingBox(),
    details.boundingBox(),
    compact.locator('.compact-focus__actions').boundingBox()
  ])
  check(
    smallGrip.x + smallGrip.width <= 216 - 16 &&
      smallGrip.y + smallGrip.height <= 124 - 10 &&
      smallArchive.x + smallArchive.width < smallGrip.x,
    '最小尺寸下调整手柄仍避开圆角并与归档按钮分开'
  )
  check(
    smallFooter.y - (smallDetails.y + smallDetails.height) >= 8,
    '最小尺寸下备注和分隔线之间仍保留留白'
  )
  check(
    await details.evaluate((element) => {
      const note = element.querySelector('.task__note')
      const lineHeight = parseFloat(getComputedStyle(note).lineHeight)
      const firstLineTop = note.getBoundingClientRect().top + element.scrollTop
      return element.getBoundingClientRect().bottom - firstLineTop >= lineHeight
    }),
    '最小尺寸下备注区至少能显示一整行文字'
  )
  await page.keyboard.press('Escape')
  await compact.waitFor({ state: 'hidden', timeout: 5000 })
  await pin.waitFor()
  check(!(await isPinned()), '之前手动置顶的窗口也会在结束专注时取消置顶')
  await enterFocus()
  await unpin.waitFor()
  await compact.getByRole('button', { name: '归档', exact: true }).click()
  await compact.waitFor({ state: 'hidden', timeout: 5000 })
  await pin.waitFor()
  check(!(await isPinned()), '归档结束专注时自动关闭窗口置顶')

  const normalGrip = page.getByRole('button', { name: '调整窗口大小', exact: true })
  await page.waitForFunction(() =>
    innerWidth === 408 && Math.abs(innerHeight - document.querySelector('.app').getBoundingClientRect().height) <= 1
  )
  await app.evaluate(({ BrowserWindow, screen }) => {
    const { x, y } = screen.getPrimaryDisplay().workArea
    BrowserWindow.getAllWindows()[0].setPosition(x + 50, y + 40)
  })
  const [normalWidth, normalHeight] = await getSize()
  const manualSize = [normalWidth + 48, normalHeight + 72]
  const normalBounds = await normalGrip.boundingBox()
  const normalX = normalBounds.x + normalBounds.width / 2
  const normalY = normalBounds.y + normalBounds.height / 2
  await page.mouse.move(normalX, normalY)
  await page.mouse.down()
  await page.mouse.move(normalX + 48, normalY + 72, { steps: 6 })
  await page.mouse.up()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, manualSize)
  const savedSettings = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8'))
  check(
    savedSettings.windowSizes?.tasks?.width === manualSize[0] &&
      savedSettings.windowSizes?.tasks?.height === manualSize[1] &&
      savedSettings.focusWindowSize?.width === 242 && savedSettings.focusWindowSize?.height === 162,
    '待办窗口可拖动缩放并独立保存尺寸'
  )
  check(
    await page.locator('.app--manual-size').evaluate((element) => element.getBoundingClientRect().height >= innerHeight),
    '放大后窗口底色铺满可用区域'
  )

  await page.getByRole('tab', { name: '随记' }).click()
  await page.waitForFunction(() =>
    innerWidth === 408 && Math.abs(innerHeight - document.querySelector('.app').getBoundingClientRect().height) <= 1
  )
  const notesAutoSize = await getSize()
  await page.getByRole('button', { name: '设置与归档' }).click()
  await page.locator('.settings-view').waitFor()
  check((await getSize()).join('×') === notesAutoSize.join('×'), '设置页沿用随记最近的自动尺寸')
  await page.getByRole('button', { name: '返回任务列表' }).click()
  await normalGrip.press('ArrowRight')
  await page.waitForFunction(() => innerWidth === 420)
  const notesSize = await getSize()
  const gripAppearance = () => normalGrip.evaluate((element) => {
    const { color, backgroundColor } = getComputedStyle(element)
    const bounds = element.getBoundingClientRect()
    return {
      color,
      backgroundColor,
      gripOpacity: parseFloat(getComputedStyle(element.querySelector('svg')).opacity),
      hovered: element.matches(':hover'),
      right: innerWidth - bounds.right,
      bottom: innerHeight - bounds.bottom
    }
  })
  await page.mouse.move(30, 30)
  const idleGrip = await gripAppearance()
  await normalGrip.hover()
  await normalGrip.locator('svg').evaluate(async (icon) => {
    await Promise.allSettled(icon.getAnimations().map((animation) => animation.finished))
  })
  const hoveredGrip = await gripAppearance()
  check(
    hoveredGrip.hovered && hoveredGrip.gripOpacity > idleGrip.gripOpacity &&
      hoveredGrip.color === idleGrip.color &&
      hoveredGrip.backgroundColor === idleGrip.backgroundColor,
    '缩放手柄悬停时仅突出圆弧，保持透明背景'
  )
  check(
    hoveredGrip.right === 0 && hoveredGrip.bottom === 0,
    '普通窗口的缩放热区延伸到右边和底边'
  )
  await page.getByRole('tab', { name: '待办' }).click()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, manualSize)
  check(
    JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')).windowSizes?.notes?.width === notesSize[0],
    '随记与待办各自保存尺寸，切回待办时恢复原尺寸'
  )

  await page.getByRole('button', { name: '设置与归档' }).click()
  await page.locator('.settings-view').waitFor()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, notesSize)
  await normalGrip.press('ArrowDown')
  await page.waitForFunction((height) => innerHeight === height + 12, notesSize[1])
  notesSize[1] += 12
  const gripBeforeScroll = await normalGrip.boundingBox()
  check(
    await normalGrip.evaluate((grip) => {
      const y = innerHeight - 12
      return document.elementFromPoint(innerWidth - 12, y) === grip &&
        document.elementFromPoint(innerWidth - 19, y) !== grip
    }),
    '设置页的缩放热区只占右边距，不遮挡开关'
  )
  await page.mouse.move(notesSize[0] / 2, notesSize[1] / 2)
  await page.mouse.wheel(0, 450)
  await page.waitForFunction(() => document.scrollingElement.scrollTop > 0)
  const gripAfterScroll = await normalGrip.boundingBox()
  check(
    (await getSize()).join('×') === notesSize.join('×') && gripBeforeScroll.y === gripAfterScroll.y,
    '窗口较小时设置可滚动，右下角手柄保持可见'
  )
  await page.getByRole('button', { name: '返回任务列表' }).click()
  await page.getByRole('tab', { name: '随记' }).click()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, notesSize)
  check((await getSize()).join('×') === notesSize.join('×'), '设置页调整的尺寸会同步到随记')
  await page.getByRole('tab', { name: '待办' }).click()
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, manualSize)
  await enterFocus(page.locator('.task', { hasText: '另一条普通任务' }))
  await page.waitForFunction(() => innerWidth === 242 && innerHeight === 162)
  await page.keyboard.press('Escape')
  await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, manualSize)
  check(await normalGrip.isVisible(), '从专注返回时恢复普通窗口的自定义尺寸')

  await normalGrip.dblclick()
  await page.waitForFunction(() => innerWidth === 408 && !document.querySelector('.app--manual-size'))
  const resetSettings = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8'))
  check(
    !resetSettings.windowSizes?.tasks && resetSettings.windowSizes?.notes?.width === notesSize[0],
    '双击手柄只重置当前页面的自定义尺寸'
  )

  check(pageErrors.length === 0, `渲染进程无错误${pageErrors.length ? `: ${pageErrors.join(' | ')}` : ''}`)

  console.log(`\nRESULT passed=${passed} failed=${failed}`)
  if (failed) console.log('Failures:', failures)
} catch (error) {
  failed += 1
  console.error('TEST CRASH:', error)
} finally {
  try {
    await app?.close()
  } catch (error) {
    console.error('cleanup:', error)
  }
}

process.exit(failed ? 1 : 0)
