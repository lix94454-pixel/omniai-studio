export const INITIAL_PROVIDERS = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com',
    accent: 'emerald',
    badge: 'Plus / Team',
    keepAlive: true,
    accounts: [
      { id: 'account1', label: '个人主号', partition: 'persist:chatgpt_account1' },
      { id: 'account2', label: '工作备用号', partition: 'persist:chatgpt_account2' },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    url: 'https://gemini.google.com',
    accent: 'blue',
    badge: 'Advanced',
    keepAlive: true,
    accounts: [
      { id: 'account1', label: '主账号', partition: 'persist:gemini_account1' },
      { id: 'account2', label: '开发测试号', partition: 'persist:gemini_account2' },
    ],
  },
  {
    id: 'claude',
    name: 'Claude',
    url: 'https://claude.ai',
    accent: 'amber',
    badge: 'Pro',
    keepAlive: false,
    accounts: [
      { id: 'account1', label: '主账号', partition: 'persist:claude_account1' },
    ],
  },
  {
    id: 'muse',
    name: 'Muse',
    url: 'https://muse.ai',
    accent: 'fuchsia',
    badge: 'Creator',
    keepAlive: false,
    accounts: [
      { id: 'account1', label: '创作号', partition: 'persist:muse_account1' },
    ],
  },
];

export const PROXY_MODE_LABELS = {
  system: '跟随系统',
  direct: '直连 (Direct)',
  http: 'HTTP 代理',
  socks5: 'SOCKS5 代理',
};
