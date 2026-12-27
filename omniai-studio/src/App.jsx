import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { INITIAL_PROVIDERS } from './config/providers';
import Sidebar from './components/Sidebar';
import WebViewPane from './components/WebViewPane';
import ProxyModal from './components/ProxyModal';
import FloatingWindow from './components/FloatingWindow';
import McpSkillDrawer from './components/McpSkillDrawer';

const PREVIEW_PLUGINS = [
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

const PREVIEW_SKILLS = [
  {
    id: 'code-review-skill',
    name: '代码审查 Skill',
    description: '自动挂载本地目录只读 MCP 插件，读取指定源码后交给 AI 进行代码审查。',
    defaultProviderId: 'chatgpt',
    boundPlugins: [
      {
        pluginId: 'local-fs-readonly',
        allowedTools: ['list_directory', 'read_text_file'],
        requiredPermissions: ['fs:read'],
      },
    ],
  },
];

export default function App() {
  const isFloatingRoute = window.location.hash.startsWith('#/floating');
  if (isFloatingRoute) {
    return <FloatingWindow />;
  }
  return <MainWorkbench />;
}

function MainWorkbench() {
  const isElectron = Boolean(window.omniAPI?.isElectron);
  const [providers, setProviders] = useState(INITIAL_PROVIDERS);
  const [splitMode, setSplitMode] = useState(true);
  const [leftSelection, setLeftSelection] = useState({
    providerId: 'chatgpt',
    accountId: 'account1',
  });
  const [rightSelection, setRightSelection] = useState({
    providerId: 'gemini',
    accountId: 'account1',
  });

  const [proxies, setProxies] = useState({});
  const [webviewPreloadUrl, setWebviewPreloadUrl] = useState('');
  const [activeShortcut, setActiveShortcut] = useState('Alt+Space');
  const [adapters, setAdapters] = useState({});
  const [plugins, setPlugins] = useState(PREVIEW_PLUGINS);
  const [pluginStatuses, setPluginStatuses] = useState({});
  const [skills, setSkills] = useState(PREVIEW_SKILLS);
  const [mcpDrawerOpen, setMcpDrawerOpen] = useState(false);

  const [proxyModalTarget, setProxyModalTarget] = useState(null);
  const [broadcastPrompt, setBroadcastPrompt] = useState('');
  const [toast, setToast] = useState('');

  const webviewMapRef = useRef(new Map());

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }, []);

  const registerWebViewRef = useCallback((partition, el) => {
    if (el) {
      webviewMapRef.current.set(partition, el);
    }
  }, []);

  const findProviderAndAccount = useCallback(
    (providerId, accountId) => {
      const provider =
        providers.find((p) => p.id === providerId) || providers[0];
      const account =
        provider.accounts.find((a) => a.id === accountId) ||
        provider.accounts[0];
      return { provider, account };
    },
    [providers]
  );

  useEffect(() => {
    if (!isElectron) return;
    window.omniAPI.getInitState().then((state) => {
      setWebviewPreloadUrl(state.webviewPreloadUrl || '');
      setProxies(state.proxies || {});
      setActiveShortcut(state.activeShortcut || 'Alt+Space');
      setAdapters(state.adapters?.adapters || {});
      if (state.plugins) setPlugins(state.plugins);
      if (state.pluginStatuses) setPluginStatuses(state.pluginStatuses);
      if (state.skills) setSkills(state.skills);
    });
  }, [isElectron]);

  useEffect(() => {
    if (!isElectron) return;
    const cleanup = window.omniAPI.onMainReceiveFloatingPrompt(
      ({ providerId, accountId, text, autoSubmit }) => {
        setLeftSelection({ providerId, accountId });
        const { provider, account } = findProviderAndAccount(
          providerId,
          accountId
        );
        setTimeout(() => {
          const wv = webviewMapRef.current.get(account.partition);
          if (wv) {
            wv.send('omni:inject-prompt', {
              text,
              autoSubmit,
              adapter: adapters[provider.id],
            });
            showToast(`已从悬浮窗注入到 ${provider.name} (${account.label})`);
          } else {
            showToast(`已切换到 ${provider.name}，等待页面加载完成后可重试注入`);
          }
        }, 250);
      }
    );
    return cleanup;
  }, [isElectron, adapters, findProviderAndAccount, showToast]);

  const handleAddAccount = (providerId) => {
    setProviders((prev) =>
      prev.map((p) => {
        if (p.id !== providerId) return p;
        const nextIndex = p.accounts.length + 1;
        const newAcc = {
          id: `account${nextIndex}`,
          label: `备用账号 ${nextIndex}`,
          partition: `persist:${p.id}_account${nextIndex}`,
        };
        showToast(`已为 ${p.name} 创建独立分区 ${newAcc.partition}`);
        return { ...p, accounts: [...p.accounts, newAcc] };
      })
    );
  };

  const handleSaveProxy = async (partition, proxyConfig) => {
    if (!isElectron) {
      setProxies((prev) => ({ ...prev, [partition]: proxyConfig }));
      return { ok: true, resolved: '浏览器预览模式' };
    }
    const res = await window.omniAPI.setProxy(partition, proxyConfig);
    setProxies((prev) => ({ ...prev, [partition]: proxyConfig }));
    showToast(`分区 ${partition} 代理已更新`);
    return res;
  };

  const handleClearPartition = async (partition) => {
    if (!window.confirm(`确定清空分区 ${partition} 的登录态与缓存吗？`)) return;
    if (isElectron) {
      await window.omniAPI.clearPartition(partition);
      const wv = webviewMapRef.current.get(partition);
      wv?.reload();
    }
    showToast(`已清空分区 ${partition}`);
  };

  const handleToggleKeepAlive = (providerId) => {
    setProviders((prev) =>
      prev.map((p) =>
        p.id === providerId ? { ...p, keepAlive: !p.keepAlive } : p
      )
    );
  };

  // === MCP & Skill 操作 ===
  const handleStartPlugin = async (pluginId) => {
    if (!isElectron) return showToast('请在 Electron 桌面端启动 MCP 插件');
    const res = await window.omniAPI.mcpStartPlugin(pluginId);
    setPluginStatuses((prev) => ({ ...prev, [pluginId]: res.status }));
    showToast(`MCP 插件 ${pluginId} 已启动`);
  };

  const handleStopPlugin = async (pluginId) => {
    if (!isElectron) return;
    const res = await window.omniAPI.mcpStopPlugin(pluginId);
    setPluginStatuses((prev) => ({ ...prev, [pluginId]: res.status }));
    showToast(`MCP 插件 ${pluginId} 已停止`);
  };

  const handleSavePlugin = async (plugin) => {
    if (!isElectron) {
      setPlugins((prev) => prev.map((p) => (p.id === plugin.id ? plugin : p)));
      return;
    }
    const res = await window.omniAPI.mcpSavePlugin(plugin);
    setPlugins(res.plugins);
    setPluginStatuses(res.statuses);
  };

  const handleSaveSkill = async (skill) => {
    if (!isElectron) {
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? skill : s)));
      return;
    }
    const res = await window.omniAPI.skillsSave(skill);
    setSkills(res.skills);
  };

  const handleRunSkillToWebView = async ({ skillId, toolCalls, userInput }) => {
    if (!isElectron) {
      throw new Error('请在 Electron 桌面端运行以调用真实本地 MCP 宿主进程');
    }
    const res = await window.omniAPI.skillsRun({ skillId, toolCalls, userInput });
    const targetProviderId = res.defaultProviderId || leftSelection.providerId;
    const { provider, account } = findProviderAndAccount(targetProviderId, 'account1');
    setLeftSelection({ providerId: provider.id, accountId: account.id });

    setTimeout(() => {
      const wv = webviewMapRef.current.get(account.partition);
      if (wv) {
        wv.send('omni:inject-prompt', {
          text: res.renderedPrompt,
          autoSubmit: false,
          adapter: adapters[provider.id],
        });
      }
    }, 200);

    showToast(`Skill「${res.skillName}」已执行并填入 ${provider.name}`);
    return res;
  };

  const handleBroadcastSubmit = (e) => {
    e.preventDefault();
    const text = broadcastPrompt.trim();
    if (!text) return;

    const targets = [
      findProviderAndAccount(leftSelection.providerId, leftSelection.accountId),
    ];
    if (splitMode) {
      targets.push(
        findProviderAndAccount(rightSelection.providerId, rightSelection.accountId)
      );
    }

    let injected = 0;
    targets.forEach(({ provider, account }) => {
      const wv = webviewMapRef.current.get(account.partition);
      if (wv && isElectron) {
        wv.send('omni:inject-prompt', {
          text,
          autoSubmit: false,
          adapter: adapters[provider.id],
        });
        injected += 1;
      }
    });

    if (injected > 0) {
      showToast(`已将 Prompt 同步填充至 ${injected} 个分屏容器`);
    } else {
      showToast('请在 Electron 桌面端中运行以体验跨分屏自动填充');
    }
    setBroadcastPrompt('');
  };

  const left = findProviderAndAccount(
    leftSelection.providerId,
    leftSelection.accountId
  );
  const right = findProviderAndAccount(
    rightSelection.providerId,
    rightSelection.accountId
  );

  const runningPluginCount = Object.values(pluginStatuses).filter(
    (s) => s?.running
  ).length;

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      <Sidebar
        providers={providers}
        leftSelection={leftSelection}
        rightSelection={rightSelection}
        splitMode={splitMode}
        activeShortcut={activeShortcut}
        runningPluginCount={runningPluginCount}
        onToggleSplit={setSplitMode}
        onSelectMainProvider={(providerId) => {
          const p = providers.find((item) => item.id === providerId);
          setLeftSelection({
            providerId,
            accountId: p?.accounts[0]?.id || 'account1',
          });
        }}
        onToggleKeepAlive={handleToggleKeepAlive}
        onToggleFloating={() => window.omniAPI?.toggleFloating()}
        onOpenMcpDrawer={() => setMcpDrawerOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 p-3 gap-3">
        <div
          className={`flex-1 min-h-0 grid gap-3 ${
            splitMode ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <WebViewPane
            paneLabel={splitMode ? '左屏' : '主屏'}
            provider={left.provider}
            account={left.account}
            providers={providers}
            proxyConfig={proxies[left.account.partition]}
            webviewPreloadUrl={webviewPreloadUrl}
            isElectron={isElectron}
            onSelectProvider={(providerId) => {
              const p = providers.find((item) => item.id === providerId);
              setLeftSelection({
                providerId,
                accountId: p?.accounts[0]?.id || 'account1',
              });
            }}
            onSelectAccount={(accountId) =>
              setLeftSelection((prev) => ({ ...prev, accountId }))
            }
            onAddAccount={handleAddAccount}
            onOpenProxyModal={(provider, account) =>
              setProxyModalTarget({ provider, account })
            }
            onClearPartition={handleClearPartition}
            registerWebViewRef={registerWebViewRef}
          />

          {splitMode && (
            <WebViewPane
              paneLabel="右屏"
              provider={right.provider}
              account={right.account}
              providers={providers}
              proxyConfig={proxies[right.account.partition]}
              webviewPreloadUrl={webviewPreloadUrl}
              isElectron={isElectron}
              onSelectProvider={(providerId) => {
                const p = providers.find((item) => item.id === providerId);
                setRightSelection({
                  providerId,
                  accountId: p?.accounts[0]?.id || 'account1',
                });
              }}
              onSelectAccount={(accountId) =>
                setRightSelection((prev) => ({ ...prev, accountId }))
              }
              onAddAccount={handleAddAccount}
              onOpenProxyModal={(provider, account) =>
                setProxyModalTarget({ provider, account })
              }
              onClearPartition={handleClearPartition}
              registerWebViewRef={registerWebViewRef}
            />
          )}
        </div>

        <form
          onSubmit={handleBroadcastSubmit}
          className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800"
        >
          <input
            type="text"
            value={broadcastPrompt}
            onChange={(e) => setBroadcastPrompt(e.target.value)}
            placeholder={
              splitMode
                ? `同时向 ${left.provider.name} 和 ${right.provider.name} 填充同一条 Prompt 进行对比...`
                : `向 ${left.provider.name} 快速填充 Prompt...`
            }
            className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
          >
            <Send className="w-3.5 h-3.5" />
            {splitMode ? '同步填入双屏' : '快速填入'}
          </button>
        </form>
      </main>

      <ProxyModal
        isOpen={Boolean(proxyModalTarget)}
        onClose={() => setProxyModalTarget(null)}
        provider={proxyModalTarget?.provider}
        account={proxyModalTarget?.account}
        currentProxy={
          proxyModalTarget ? proxies[proxyModalTarget.account.partition] : null
        }
        onSaveProxy={handleSaveProxy}
      />

      <McpSkillDrawer
        isOpen={mcpDrawerOpen}
        onClose={() => setMcpDrawerOpen(false)}
        isElectron={isElectron}
        plugins={plugins}
        pluginStatuses={pluginStatuses}
        skills={skills}
        onStartPlugin={handleStartPlugin}
        onStopPlugin={handleStopPlugin}
        onSavePlugin={handleSavePlugin}
        onSaveSkill={handleSaveSkill}
        onRunSkillToWebView={handleRunSkillToWebView}
      />

      {toast && (
        <div className="fixed bottom-16 right-5 z-50 px-4 py-2 rounded-xl bg-slate-800 border border-indigo-500/40 text-xs text-indigo-200 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
