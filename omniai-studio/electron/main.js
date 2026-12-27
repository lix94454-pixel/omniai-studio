const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const {
  app,
  BrowserWindow,
  ipcMain,
  session,
  globalShortcut,
  shell,
  clipboard,
  screen,
  Tray,
  Menu,
  nativeImage,
} = require('electron');
const { loadConfig, saveConfig } = require('./store');
const { McpHostManager } = require('./mcp-host');
const { SkillRunner } = require('./skill-runner');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';

let mainWindow = null;
let floatingWindow = null;
let tray = null;
let isQuitting = false;
let appConfig = null;
let activeShortcut = 'Alt+Space';

const mcpHost = new McpHostManager({ baseDir: path.join(__dirname, '..') });
const skillRunner = new SkillRunner({ mcpHost });

/**
 * 剥离默认 UA 中的 Electron / 应用名标识，避免 Google、OpenAI 等登录页风控拦截
 */
function sanitizeUserAgent(rawUa) {
  return (rawUa || '')
    .replace(/\s*Electron\/\S+/gi, '')
    .replace(/\s*omniai-studio\/\S+/gi, '')
    .trim();
}

function configurePartitionSession(partition) {
  const ses = session.fromPartition(partition);
  const cleanUa = sanitizeUserAgent(ses.getUserAgent());
  if (cleanUa) {
    ses.setUserAgent(cleanUa);
  }
  return ses;
}

function getAppUrl(hashRoute = '') {
  if (isDev) {
    return `${DEV_URL}${hashRoute ? `#${hashRoute}` : ''}`;
  }
  const indexHtml = path.join(__dirname, '..', 'dist', 'index.html');
  return `${pathToFileURL(indexHtml).href}${hashRoute ? `#${hashRoute}` : ''}`;
}

async function applyProxyToPartition(partition, proxyConfig) {
  if (!partition || !proxyConfig) {
    throw new Error('缺少 partition 或 proxyConfig');
  }
  const ses = configurePartitionSession(partition);
  const mode = proxyConfig.mode || 'system';
  const bypass = proxyConfig.bypass || 'localhost,127.0.0.1,<local>';

  if (mode === 'direct') {
    await ses.setProxy({ mode: 'direct' });
  } else if (mode === 'system') {
    await ses.setProxy({ mode: 'system' });
  } else {
    const rawRule = (proxyConfig.rule || '').trim();
    if (!rawRule) {
      throw new Error('自定义代理模式必须填写代理地址（例如 127.0.0.1:7890）');
    }
    const hasScheme = /^[a-zA-Z0-9]+:\/\//.test(rawRule);
    const proxyRules = hasScheme ? rawRule : `${mode}://${rawRule}`;
    await ses.setProxy({
      mode: 'fixed_servers',
      proxyRules,
      proxyBypassRules: bypass,
    });
  }

  const resolved = await ses.resolveProxy('https://chatgpt.com');
  return { ok: true, partition, mode, resolved };
}

function createTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, 'tray-icon.png');
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 })
    : nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip('OmniAI Studio — 多 AI 网页直登工作台');

  const menu = Menu.buildFromTemplate([
    {
      label: '打开 OmniAI Studio 主窗口',
      click: () => {
        if (!mainWindow) createMainWindow();
        mainWindow.show();
        mainWindow.focus();
      },
    },
    {
      label: `呼出全局悬浮窗 (${activeShortcut})`,
      click: () => toggleFloatingWindow(),
    },
    { type: 'separator' },
    {
      label: '完全退出',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (!mainWindow) createMainWindow();
    mainWindow.show();
    mainWindow.focus();
  });
}

function createMainWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'OmniAI Studio',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#020617',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.loadURL(getAppUrl());

  // 点击关闭时默认最小化到系统托盘，保持后台 AI 页面与保活会话不中断
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createFloatingWindow() {
  floatingWindow = new BrowserWindow({
    width: 660,
    height: 230,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  floatingWindow.loadURL(getAppUrl('/floating'));
  floatingWindow.on('blur', () => {
    if (floatingWindow && floatingWindow.isVisible()) {
      floatingWindow.hide();
    }
  });
  floatingWindow.on('closed', () => {
    floatingWindow = null;
  });
}

function toggleFloatingWindow() {
  if (!floatingWindow) {
    createFloatingWindow();
  }
  if (floatingWindow.isVisible()) {
    floatingWindow.hide();
    return false;
  }

  const cursorPoint = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursorPoint);
  const { x, y, width, height } = display.workArea;
  const [winW, winH] = floatingWindow.getSize();
  const posX = Math.round(x + (width - winW) / 2);
  const posY = Math.round(y + Math.max(80, (height - winH) * 0.22));

  floatingWindow.setPosition(posX, posY, false);
  floatingWindow.show();
  floatingWindow.focus();
  floatingWindow.webContents.send('floating:opened', {
    clipboardText: clipboard.readText().slice(0, 1500),
  });
  return true;
}

function registerGlobalHotkeys() {
  globalShortcut.unregisterAll();
  const candidates = [appConfig.shortcut || 'Alt+Space', 'CommandOrControl+Shift+Space'];

  for (const acc of candidates) {
    try {
      const ok = globalShortcut.register(acc, () => {
        toggleFloatingWindow();
      });
      if (ok) {
        activeShortcut = acc;
        console.log(`[OmniAI] 全局悬浮窗快捷键已注册: ${acc}`);
        return;
      }
    } catch (err) {
      console.warn(`[OmniAI] 注册快捷键 ${acc} 失败:`, err.message);
    }
  }
}

function registerIpcHandlers() {
  ipcMain.handle('app:get-init-state', () => {
    const webviewPreloadUrl = pathToFileURL(path.join(__dirname, 'webview-preload.js')).href;
    let adapters = {};
    try {
      const adapterPath = path.join(__dirname, '..', 'adapters', 'site-adapters.json');
      adapters = JSON.parse(fs.readFileSync(adapterPath, 'utf-8'));
    } catch (err) {
      console.warn('[OmniAI] 读取站点适配器失败:', err.message);
    }
    return {
      webviewPreloadUrl,
      proxies: appConfig.proxies || {},
      activeShortcut,
      adapters,
      plugins: appConfig.plugins || [],
      pluginStatuses: mcpHost.getAllStatuses(appConfig.plugins || []),
      skills: appConfig.skills || [],
      platform: process.platform,
    };
  });

  ipcMain.handle('session:set-proxy', async (_event, { partition, proxyConfig }) => {
    const result = await applyProxyToPartition(partition, proxyConfig);
    appConfig.proxies[partition] = proxyConfig;
    saveConfig(appConfig);
    return result;
  });

  ipcMain.handle('session:clear-partition', async (_event, { partition }) => {
    const ses = configurePartitionSession(partition);
    await ses.clearStorageData();
    await ses.clearCache();
    return { ok: true, partition };
  });

  ipcMain.handle('auth:open-external', async (_event, { url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return { ok: true };
    }
    return { ok: false, error: '无效的 URL' };
  });

  ipcMain.handle('floating:toggle', () => ({ visible: toggleFloatingWindow() }));
  ipcMain.handle('floating:hide', () => {
    if (floatingWindow && floatingWindow.isVisible()) {
      floatingWindow.hide();
    }
    return { ok: true };
  });
  ipcMain.handle('clipboard:read-text', () => clipboard.readText());
  ipcMain.handle('floating:dispatch-prompt', (_event, payload) => {
    if (floatingWindow && floatingWindow.isVisible()) {
      floatingWindow.hide();
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('main:receive-floating-prompt', payload);
      return { ok: true };
    }
    return { ok: false, error: '主窗口未就绪' };
  });

  ipcMain.handle('mcp:list-plugins', () => ({
    plugins: appConfig.plugins || [],
    statuses: mcpHost.getAllStatuses(appConfig.plugins || []),
  }));

  ipcMain.handle('mcp:save-plugin', async (_event, plugin) => {
    const idx = (appConfig.plugins || []).findIndex((p) => p.id === plugin.id);
    if (idx >= 0) {
      appConfig.plugins[idx] = plugin;
      await mcpHost.stopServer(plugin.id);
    } else {
      appConfig.plugins.push(plugin);
    }
    saveConfig(appConfig);
    return {
      ok: true,
      plugins: appConfig.plugins,
      statuses: mcpHost.getAllStatuses(appConfig.plugins),
    };
  });

  ipcMain.handle('mcp:start-plugin', async (_event, { pluginId }) => {
    const plugin = (appConfig.plugins || []).find((p) => p.id === pluginId);
    if (!plugin) throw new Error(`未找到插件: ${pluginId}`);
    const status = await mcpHost.startServer(plugin);
    return { ok: true, status };
  });

  ipcMain.handle('mcp:stop-plugin', async (_event, { pluginId }) => {
    const status = await mcpHost.stopServer(pluginId);
    return { ok: true, status };
  });

  ipcMain.handle('mcp:call-tool', async (_event, { pluginId, toolName, args }) => {
    const plugin = (appConfig.plugins || []).find((p) => p.id === pluginId);
    if (!plugin) throw new Error(`未找到插件: ${pluginId}`);
    if (!plugin.enabled) throw new Error(`插件「${plugin.name}」已禁用`);
    const result = await mcpHost.callTool(plugin, toolName, args || {});
    return { ok: true, result };
  });

  ipcMain.handle('skills:list', () => appConfig.skills || []);
  ipcMain.handle('skills:save', (_event, skill) => {
    const idx = (appConfig.skills || []).findIndex((s) => s.id === skill.id);
    if (idx >= 0) {
      appConfig.skills[idx] = skill;
    } else {
      appConfig.skills.push(skill);
    }
    saveConfig(appConfig);
    return { ok: true, skills: appConfig.skills };
  });

  ipcMain.handle('skills:run', async (_event, { skillId, toolCalls, userInput }) => {
    const skill = (appConfig.skills || []).find((s) => s.id === skillId);
    if (!skill) throw new Error(`未找到 Skill: ${skillId}`);
    return skillRunner.executeSkill({
      skill,
      plugins: appConfig.plugins || [],
      toolCalls: toolCalls || [],
      userInput: userInput || '',
    });
  });
}

// 为所有新建的 webview 净化 User-Agent 并放行 OAuth 登录弹窗
app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() === 'webview') {
    const cleanUa = sanitizeUserAgent(contents.getUserAgent());
    if (cleanUa) {
      contents.setUserAgent(cleanUa);
    }
    contents.setWindowOpenHandler(({ url }) => {
      if (/accounts\.google\.com|auth0\.com|openai\.com|anthropic\.com|claude\.ai/i.test(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
          },
        };
      }
      return { action: 'allow' };
    });
  }
});

app.whenReady().then(async () => {
  app.userAgentFallback = sanitizeUserAgent(app.userAgentFallback);
  appConfig = loadConfig();

  for (const [partition, proxyConfig] of Object.entries(appConfig.proxies || {})) {
    try {
      await applyProxyToPartition(partition, proxyConfig);
    } catch (err) {
      console.warn(`[OmniAI] 恢复分区 ${partition} 代理失败:`, err.message);
    }
  }

  registerIpcHandlers();
  createMainWindow();
  createFloatingWindow();
  registerGlobalHotkeys();
  createTray();

  app.on('activate', () => {
    if (!mainWindow) {
      createMainWindow();
    } else {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', async () => {
  globalShortcut.unregisterAll();
  await mcpHost.stopAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
