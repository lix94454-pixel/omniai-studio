const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('omniAPI', {
  isElectron: true,
  getInitState: () => ipcRenderer.invoke('app:get-init-state'),
  setProxy: (partition, proxyConfig) =>
    ipcRenderer.invoke('session:set-proxy', { partition, proxyConfig }),
  clearPartition: (partition) =>
    ipcRenderer.invoke('session:clear-partition', { partition }),
  openExternal: (url) => ipcRenderer.invoke('auth:open-external', { url }),
  toggleFloating: () => ipcRenderer.invoke('floating:toggle'),
  hideFloating: () => ipcRenderer.invoke('floating:hide'),
  readClipboard: () => ipcRenderer.invoke('clipboard:read-text'),
  dispatchPromptFromFloating: (payload) =>
    ipcRenderer.invoke('floating:dispatch-prompt', payload),

  // MCP 插件宿主
  mcpListPlugins: () => ipcRenderer.invoke('mcp:list-plugins'),
  mcpSavePlugin: (plugin) => ipcRenderer.invoke('mcp:save-plugin', plugin),
  mcpStartPlugin: (pluginId) => ipcRenderer.invoke('mcp:start-plugin', { pluginId }),
  mcpStopPlugin: (pluginId) => ipcRenderer.invoke('mcp:stop-plugin', { pluginId }),
  mcpCallTool: (payload) => ipcRenderer.invoke('mcp:call-tool', payload),

  // Skill 绑定与执行
  skillsList: () => ipcRenderer.invoke('skills:list'),
  skillsSave: (skill) => ipcRenderer.invoke('skills:save', skill),
  skillsRun: (payload) => ipcRenderer.invoke('skills:run', payload),

  onFloatingOpened: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('floating:opened', handler);
    return () => ipcRenderer.removeListener('floating:opened', handler);
  },

  onMainReceiveFloatingPrompt: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('main:receive-floating-prompt', handler);
    return () => ipcRenderer.removeListener('main:receive-floating-prompt', handler);
  },
});
