const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const CONFIG_FILENAME = 'omniai-config.json';

function getConfigPath() {
  return path.join(app.getPath('userData'), CONFIG_FILENAME);
}

const DEFAULT_PLUGINS = [
  {
    id: 'local-fs-readonly',
    name: '本地目录只读 (内置 MCP)',
    description: '安全读取指定项目目录下的文件列表与文本内容，内置防路径越界保护。',
    command: 'node',
    args: ['${APP_DIR}/electron/mcp-servers/local-fs-readonly.js', '--root', '${APP_DIR}'],
    enabled: true,
    permissions: ['fs:read'],
    availableTools: ['list_directory', 'read_text_file'],
  },
];

const DEFAULT_SKILLS = [
  {
    id: 'code-review-skill',
    name: '代码审查 Skill',
    description: '自动挂载本地目录只读 MCP 插件，读取指定源码后交给 AI 进行代码审查。',
    defaultProviderId: 'chatgpt',
    promptTemplate:
      '你是一位资深桌面端与前端架构师。请基于以下通过本地 MCP 插件读取的项目上下文进行代码审查，重点指出潜在 Bug、安全边界与可维护性建议：\n\n{{context}}\n\n补充要求：{{userInput}}',
    boundPlugins: [
      {
        pluginId: 'local-fs-readonly',
        allowedTools: ['list_directory', 'read_text_file'],
        requiredPermissions: ['fs:read'],
      },
    ],
  },
  {
    id: 'project-overview-skill',
    name: '项目结构速览 Skill',
    description: '仅授权调用 list_directory（不可读取文件内容），快速生成项目架构说明。',
    defaultProviderId: 'gemini',
    promptTemplate:
      '请根据以下目录结构梳理项目模块职责，并给出下一步扩展建议：\n\n{{context}}\n\n关注重点：{{userInput}}',
    boundPlugins: [
      {
        pluginId: 'local-fs-readonly',
        allowedTools: ['list_directory'],
        requiredPermissions: ['fs:read'],
      },
    ],
  },
];

const DEFAULT_CONFIG = {
  proxies: {
    'persist:chatgpt_account1': { mode: 'system', rule: '' },
    'persist:gemini_account1': { mode: 'system', rule: '' },
    'persist:claude_account1': { mode: 'system', rule: '' },
    'persist:muse_account1': { mode: 'direct', rule: '' },
  },
  shortcut: 'Alt+Space',
  plugins: DEFAULT_PLUGINS,
  skills: DEFAULT_SKILLS,
};

function loadConfig() {
  try {
    const file = getConfigPath();
    if (!fs.existsSync(file)) {
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    }
    const raw = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      proxies: {
        ...DEFAULT_CONFIG.proxies,
        ...(parsed.proxies || {}),
      },
      plugins: Array.isArray(parsed.plugins) && parsed.plugins.length > 0
        ? parsed.plugins
        : JSON.parse(JSON.stringify(DEFAULT_PLUGINS)),
      skills: Array.isArray(parsed.skills) && parsed.skills.length > 0
        ? parsed.skills
        : JSON.parse(JSON.stringify(DEFAULT_SKILLS)),
    };
  } catch (err) {
    console.error('[OmniAI Store] 读取配置失败，使用默认配置:', err);
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }
}

function saveConfig(nextConfig) {
  try {
    const file = getConfigPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(nextConfig, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('[OmniAI Store] 保存配置失败:', err);
    return false;
  }
}

module.exports = {
  loadConfig,
  saveConfig,
  getConfigPath,
  DEFAULT_PLUGINS,
  DEFAULT_SKILLS,
};
