# 浮笺 · Fujian

一个无边框的桌面待办便签，支持 Windows 和 macOS。  
A frameless desktop to-do note for Windows and macOS.

[中文](#中文) · [English](#english) · [官网](https://fujian.fyi) · [下载](https://github.com/RYMegumi/floating-notes-public/releases/latest)

## 中文

一个安静、始终在手边的桌面待办便签。

[官网](https://fujian.fyi) · [下载](https://github.com/RYMegumi/floating-notes-public/releases/latest) · [隐私说明](https://fujian.fyi/privacy.html)

| 待办 | 随记 |
| --- | --- |
| <img src="docs/readme/tasks-light.png" width="464" alt="浮笺待办列表"> | <img src="docs/readme/notes-light.png" width="464" alt="浮笺随记列表"> |

### 功能

- **待办**：只显示标题，点击展开备注；支持重要/紧急排序、归档、恢复和专注模式。
- **专注计时**：专注时显示累计用时；归档后在设置页显示该任务的完成用时。
- **随记**：记录临时想法，支持关键词、编辑和归档。
- **AI 关键词**：通过 DeepSeek 提取随记关键词，API Key 使用系统安全存储保存在本机。
- **中文 / English**：界面默认跟随系统语言，也可以在设置中手动切换。
- **登录与同步**：邮箱验证码登录；同一账号可以在不同设备同步任务和随记。

> 登录和同步请使用 **GitHub Releases 中下载的官方安装包**。源码仓库不包含 Supabase 配置；从源码自行构建时，需要按 `.env.example` 配置自己的 `.env.local`。

### 下载

前往 [Releases](https://github.com/RYMegumi/floating-notes-public/releases/latest)：

- **Windows 10 / 11**：安装版 `.exe`，按提示完成安装。
- **macOS**：`.dmg`，当前为 Apple Silicon 版本。

Windows 首次运行可能出现 SmartScreen 提示，这是未签名应用的正常提示。

### 开发

```bash
npm ci
npm run dev
```

环境变量：

```bash
cp .env.example .env.local
```

填入：

```text
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
```

`.env.local` 不提交到仓库。

常用命令：

```bash
npm run build          # typecheck + 构建
npm run test:ui        # 待办 UI 测试
npm run test:notes     # 随记 UI 测试
npm run test:i18n      # 英文界面测试
npm run build:win      # Windows 安装包
npm run build:win:portable # 便携版（旧格式）
npm run build:mac:dir  # macOS .app
```

发布不需要每次手动双平台打包：平时推送 `main` 不产生 Release；准备发布时更新版本并打 `v*` tag，GitHub Actions 会构建 Windows 安装包和 macOS DMG，并生成一个 draft Release。也可以在 Actions 里手动运行 `Build installers`，只下载构建产物，不发布。

> CI 构建需要在仓库 Actions secrets 中配置 `SUPABASE_URL` 和 `SUPABASE_PUBLISHABLE_KEY`；本地构建需要 `.env.local`。否则安装包会显示“账号服务未配置”。

### 目录

```text
src/main      主进程、窗口、同步、DeepSeek
src/preload   IPC 桥
src/renderer  React 界面
src/shared    共用类型、排序与语言字典
site          Cloudflare Pages 官网
supabase      数据库迁移与配置说明
docs          平台、安全与预览文档
```

更多文档：

- [跨平台开发](docs/CROSS_PLATFORM.md)
- [macOS](docs/MACOS.md)
- [安全边界](docs/SECURITY.md)

## English

A quiet desktop to-do note that stays within reach.

[Website](https://fujian.fyi) · [Download](https://github.com/RYMegumi/floating-notes-public/releases/latest) · [Privacy](https://fujian.fyi/privacy.html)

| Tasks | Notes |
| --- | --- |
| <img src="docs/readme/tasks-light-en.png" width="464" alt="Fujian task list"> | <img src="docs/readme/notes-light-en.png" width="464" alt="Fujian notes list"> |

### Features

- **Tasks**: Titles only, click to open details; priority sorting, archive, restore, and focus mode.
- **Focus timer**: Shows accumulated focus time while focusing, and records the total time in the archive.
- **Notes**: Capture quick thoughts, edit keywords, and archive when done.
- **AI keywords**: Extract keywords from notes with DeepSeek. The API key is encrypted with the system secure storage and stays on this device.
- **Chinese / English**: The UI follows the system language by default, with a manual switch in Settings.
- **Sign-in and sync**: Sign in with an email code; tasks and notes sync across devices on the same account.

> Use the **official installer from GitHub Releases** for sign-in and sync. The source repository does not include Supabase configuration; local builds need `.env.local` based on `.env.example`.

### Download

Go to [Releases](https://github.com/RYMegumi/floating-notes-public/releases/latest):

- **Windows 10 / 11**: `.exe` installer.
- **macOS**: `.dmg`, currently Apple Silicon.

Windows may show a SmartScreen warning on first launch because the app is unsigned.

### Development

```bash
npm ci
npm run dev
```

Environment:

```bash
cp .env.example .env.local
```

Set:

```text
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
```

`.env.local` is not committed.

Common commands:

```bash
npm run build              # typecheck + build
npm run test:ui            # task UI tests
npm run test:notes         # notes UI tests
npm run test:i18n          # English UI tests
npm run build:win          # Windows installer
npm run build:win:portable # legacy portable build
npm run build:mac:dir      # macOS .app
```

You do not need to package both platforms locally. Pushing `main` does not create a release. When you are ready to ship, bump the version and push a `v*` tag; GitHub Actions builds the Windows installer and macOS DMG and creates a draft Release. You can also run `Build installers` manually in Actions to download artifacts without publishing.

> CI builds require `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in repository Actions secrets. Local builds require `.env.local`. Without them, the installer will report that the account service is not configured.

### Structure

```text
src/main      main process, window, sync, DeepSeek
src/preload   IPC bridge
src/renderer  React interface
src/shared    shared types, sorting, and translations
site          Cloudflare Pages website
supabase      database migrations and setup notes
docs          platform, security, and preview docs
```

More docs:

- [Cross-platform development](docs/CROSS_PLATFORM.md)
- [macOS](docs/MACOS.md)
- [Security boundaries](docs/SECURITY.md)

## License

MIT
