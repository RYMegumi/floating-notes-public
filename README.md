<p align="center">
  <img src="resources/app-icon-256.png" width="88" alt="浮笺应用图标">
</p>

<h1 align="center">浮笺 · Fujian</h1>

<p align="center">
  把待办和随记放在桌面一角，专注时只留手头这一件事。<br>
  Keep tasks and notes on your desktop. Focus on one thing at a time.
</p>

<p align="center">
  <a href="#中文">中文</a> · <a href="#english">English</a> ·
  <a href="https://github.com/RYMegumi/floating-notes-public/releases/latest">下载 / Download</a> ·
  <a href="https://fujian.fyi">官网 / Website</a> ·
  <a href="https://fujian.fyi/privacy.html">隐私 / Privacy</a>
</p>

## 中文

浮笺是一款适用于 Windows 和 macOS 的无边框桌面便签。无需登录就能在本机记录任务和想法。窗口可以置顶，外观和语言默认跟随系统，也可以手动切换。

**[下载安装包](https://github.com/RYMegumi/floating-notes-public/releases/latest)**　Windows 10 / 11（x64）选择 `.exe`，Apple 芯片 Mac 选择 `.dmg`。Windows 首次启动未签名的安装包时，可能会显示 SmartScreen 提示。

> 下图展示 `main` 分支的 macOS 界面。右下角的圆弧缩放手柄和菜单栏图标开关尚未包含在 v1.4.0 安装包中。

| 待办 | 随记 |
| :---: | :---: |
| <img src="docs/readme/tasks-light.png" width="370" alt="按重要和紧急程度排序的摄影展待办清单"> | <img src="docs/readme/notes-light.png" width="370" alt="带有旧车站和光线关键词的摄影展随记"> |

- **管理待办**　标记重要或紧急，点击标题展开备注。完成后归档，需要时可在设置里恢复。
- **记录想法**　随记可以手动添加关键词。配置自己的 DeepSeek API Key 后，也可以让 DeepSeek 根据随记标题和正文生成关键词。密钥通过系统安全存储加密后保存在本机。
- **跨设备同步**　用邮箱验证码登录，同一账号下的设备可以同步待办和随记。

### 专注与窗口

| 专注计时 | macOS 窗口设置 |
| :---: | :---: |
| <img src="docs/readme/focus.png" width="370" alt="专注窗口显示单个任务、累计用时和右下角缩放圆弧"> | <img src="docs/readme/window.png" width="370" alt="关闭在菜单栏显示图标后，设置页提示可通过聚焦搜索重新打开"> |

- **专注一件事**　右键点击待办，选择「进入专注模式」。窗口会自动置顶，只显示当前任务和计时器。按 Esc 退出，归档后可查看累计用时。
- **调整大小**　拖动窗口右下角的圆弧。待办、随记和专注分别记住尺寸，设置与随记共用尺寸。在普通窗口双击圆弧即可恢复默认宽度和自动高度。
- **隐藏菜单栏图标**　在 Mac 上打开「设置 → 窗口」，关闭「在菜单栏显示图标」。选择立即生效，重启后保留。按 ⌘W 关闭窗口后，浮笺仍在后台运行。按 ⌘空格搜索「浮笺」即可重新打开。

<details>
<summary><strong>开发、测试与打包</strong></summary>

在仓库根目录安装依赖并启动开发环境。

```bash
npm ci
npm run dev
```

使用官方账号服务请下载 [GitHub Releases](https://github.com/RYMegumi/floating-notes-public/releases/latest) 的安装包。源码不含 Supabase 配置。自行部署同步服务时，运行 `cp .env.example .env.local`，填入自己的 `SUPABASE_URL` 和 `SUPABASE_PUBLISHABLE_KEY`，然后重新启动或构建。请勿提交 `.env.local`。

```bash
npm run build              # 类型检查和构建，先于下列界面测试运行
npm run test:ui            # 待办与窗口交互
npm run test:layout        # 紧凑布局和窗口尺寸
npm run test:mac           # macOS 窗口、菜单栏和专注模式
npm run test:notes         # 随记
npm run test:i18n          # 语言切换
node --test tests/account-sync.mjs
npm run build:win          # Windows 安装包
npm run build:win:portable # Windows 便携版（旧格式）
npm run build:mac:dir      # macOS .app
```

推送 `main` 会触发构建检查。发布时先更新版本号，再推送与版本匹配的 `v*` 标签。GitHub Actions 会构建 Windows 安装包和 macOS DMG，并创建发布草稿。也可以手动运行 `Build installers` 下载构建产物。请在仓库的 Actions secrets 中配置上述两个 Supabase 变量，供打包工作流使用。

主进程和界面代码分别位于 `src/main` 和 `src/renderer`。`src/preload` 负责进程通信，`src/shared` 存放共用类型、排序逻辑和语言字典。官网源码位于 `site`。

[跨平台开发](docs/CROSS_PLATFORM.md) · [macOS 说明](docs/MACOS.md) · [安全边界](docs/SECURITY.md) · [数据库配置](supabase/SETUP.md)

</details>

## English

Fujian is a frameless desktop app for Windows and macOS. Save tasks and notes locally without signing in. Pin the window above other apps, follow the system theme and language, or choose your own settings.

**[Download Fujian](https://github.com/RYMegumi/floating-notes-public/releases/latest)**　Choose the `.exe` installer for Windows 10 or 11 (x64) or the `.dmg` for Apple silicon Macs. Windows may display a SmartScreen prompt when you first run the unsigned installer.

> These screenshots show the macOS app on `main`. The curved resize handle and menu bar icon switch are not included in the v1.4.0 installers.

| Tasks | Notes |
| :---: | :---: |
| <img src="docs/readme/tasks-light-en.png" width="370" alt="Photo exhibition tasks sorted by importance and urgency"> | <img src="docs/readme/notes-light-en.png" width="370" alt="An exhibition note with Station and Light keywords"> |

- **Organize tasks.** Mark items as important or urgent, click a title to see details, and archive completed tasks. Restore them from Settings at any time.
- **Capture ideas.** Add keywords by hand or supply your own DeepSeek API key to generate them from the note title and text. Fujian encrypts the key locally using the system’s secure storage.
- **Sync across devices.** Sign in with an email verification code to sync tasks and notes between devices using the same account.

### Focus and window controls

| Focus timer | macOS window settings |
| :---: | :---: |
| <img src="docs/readme/focus-en.png" width="370" alt="A single task with a focus timer and a curved resize handle"> | <img src="docs/readme/window-en.png" width="370" alt="Menu bar icon switched off, with instructions for reopening Fujian via Spotlight"> |

- **Focus on one task.** Right-click a task and choose **Enter focus mode**. A pinned window shows the task and its timer. Press Esc to leave. The archive shows the total focus time for each completed task.
- **Resize the window.** Drag the curved handle in the lower-right corner. Tasks, Notes, and Focus each remember their size. Settings shares its size with Notes. Outside Focus, double-click the handle to restore the default width and automatic height.
- **Hide the menu bar icon.** On macOS, turn off **Settings → Window → Show icon in menu bar**. The change takes effect immediately and persists across restarts. Closing the window with ⌘W keeps Fujian running. Press ⌘Space and search for **浮笺** in Spotlight to reopen it.

<details>
<summary><strong>Development, tests and packaging</strong></summary>

Install dependencies and start the app from the repository root.

```bash
npm ci
npm run dev
```

For the official sync service, use the [GitHub Releases](https://github.com/RYMegumi/floating-notes-public/releases/latest) installers. To use your own Supabase project, run `cp .env.example .env.local`, fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, then restart or rebuild. Keep `.env.local` out of version control.

```bash
npm run build              # Type-check and build before running UI tests
npm run test:ui            # Tasks and window controls
npm run test:layout        # Compact layout and resizing
npm run test:mac           # macOS windows, menu bar and Focus
npm run test:notes         # Notes
npm run test:i18n          # Language switching
node --test tests/account-sync.mjs
npm run build:win          # Windows installer
npm run build:win:portable # Legacy Windows portable build
npm run build:mac:dir      # macOS .app
```

Pushes to `main` trigger build checks. To prepare a release, bump the version and push a matching `v*` tag. GitHub Actions builds the Windows installer and macOS DMG, then creates a draft release. Run `Build installers` manually for artifacts only. The installer workflow requires both Supabase variables as repository Actions secrets.

The main process lives in `src/main` and the React UI in `src/renderer`. The IPC bridge is in `src/preload`. Shared types, sorting logic and translations live in `src/shared`. The website is in `site`.

[Cross-platform development](docs/CROSS_PLATFORM.md) · [macOS](docs/MACOS.md) · [Security](docs/SECURITY.md) · [Database setup](supabase/SETUP.md)

</details>

## License

[MIT](LICENSE)
