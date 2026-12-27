# OmniAI Studio（Electron + React 可打包桌面端应用）

适用于 Windows / macOS 的多 AI 网页直登工作台，基于 **Electron 33 + React 18 + Vite 5 + Tailwind CSS** 构建。

## 一键生成可安装桌面端应用（`.exe` / `.dmg`）

### 方式 A：本机双击一键打包（最简单）
确保已安装 [Node.js 18+ LTS](https://nodejs.org/)：
- **Windows**：双击 `一键打包-Windows.bat`，完成后会自动打开 `release/` 目录，内含 `.exe` 安装向导与免安装便携版。
- **macOS**：终端执行 `chmod +x 一键打包-macOS.command` 后双击运行（或执行 `npm install && npm run dist:mac`），即可在 `release/` 中得到 `.dmg` 安装包。

### 方式 B：GitHub 云端免费自动构建（无需本地环境）
将本目录推送到任意 GitHub 仓库，在仓库的 **Actions → Build Desktop Installers** 中点击 **Run workflow**，数分钟后即可直接下载 Windows `.exe` 与 macOS `.dmg` 安装包。

## 本地开发调试

```bash
cd omniai-studio
npm install
npm run dev
```

## 已集成的核心能力

1. **多账号 Session 隔离分区**：每个 AI 账号独立 `persist:<provider>_accountN` 分区，支持动态新增与清理。
2. **按 AI / 账号独立网络代理**：支持直连、系统代理、HTTP / SOCKS5 独立端口，自动持久化。
3. **单屏 / 分屏 WebView + 反风控 UA 净化**：自动剥离 `Electron` UA 标识降低登录风控，支持外部浏览器登录兜底与双屏同步填充 Prompt。
4. **系统托盘常驻 + `Alt+Space` 全局悬浮窗**：点击关闭默认隐藏至托盘不中断会话，随时按快捷键呼出迷你输入框。
5. **MCP 本地插件宿主 + Skill 权限白名单**：内置只读本地目录 MCP 服务，主进程强制校验 Skill 工具白名单后注入目标 AI。
