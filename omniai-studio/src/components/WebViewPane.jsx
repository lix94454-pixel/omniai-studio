import React, { useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  ExternalLink,
  Shield,
  Plus,
  Trash2,
  Loader2,
  Globe,
} from 'lucide-react';
import { PROXY_MODE_LABELS } from '../config/providers';

export default function WebViewPane({
  paneLabel,
  provider,
  account,
  providers,
  proxyConfig,
  webviewPreloadUrl,
  isElectron,
  onSelectProvider,
  onSelectAccount,
  onAddAccount,
  onOpenProxyModal,
  onClearPartition,
  registerWebViewRef,
}) {
  const webviewRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentUrl, setCurrentUrl] = useState(provider.url);

  useEffect(() => {
    setCurrentUrl(provider.url);
  }, [provider.id, account.partition, provider.url]);

  useEffect(() => {
    const el = webviewRef.current;
    if (!el || !isElectron) return;

    registerWebViewRef?.(account.partition, el);

    const handleStart = () => setIsLoading(true);
    const handleStop = () => setIsLoading(false);
    const handleNav = (e) => {
      if (e.url) setCurrentUrl(e.url);
    };

    el.addEventListener('did-start-loading', handleStart);
    el.addEventListener('did-stop-loading', handleStop);
    el.addEventListener('did-navigate', handleNav);
    el.addEventListener('did-navigate-in-page', handleNav);

    return () => {
      el.removeEventListener('did-start-loading', handleStart);
      el.removeEventListener('did-stop-loading', handleStop);
      el.removeEventListener('did-navigate', handleNav);
      el.removeEventListener('did-navigate-in-page', handleNav);
    };
  }, [account.partition, isElectron, registerWebViewRef]);

  const handleReload = () => {
    if (webviewRef.current && isElectron) {
      webviewRef.current.reload();
    }
  };

  const proxyBadgeText = proxyConfig
    ? proxyConfig.mode === 'http' || proxyConfig.mode === 'socks5'
      ? `${proxyConfig.mode.toUpperCase()} ${proxyConfig.rule}`
      : PROXY_MODE_LABELS[proxyConfig.mode] || '跟随系统'
    : '跟随系统';

  return (
    <div className="flex flex-col h-full min-w-0 bg-slate-950 border border-slate-800/90 rounded-2xl overflow-hidden">
      {/* 顶部控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900/90 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          {paneLabel && (
            <span className="px-1.5 py-0.5 rounded-md bg-slate-800 text-[10px] font-semibold text-slate-400">
              {paneLabel}
            </span>
          )}

          {/* 切换 AI 平台 */}
          <select
            value={provider.id}
            onChange={(e) => onSelectProvider(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs font-medium text-white focus:outline-none focus:border-indigo-500"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* 切换同平台多账号 Session 分区 */}
          <select
            value={account.id}
            onChange={(e) => onSelectAccount(e.target.value)}
            className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            {provider.accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => onAddAccount(provider.id)}
            title="为当前 AI 新增独立账号分区"
            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 右侧工具：独立代理、刷新、外部浏览器兜底、清理分区 */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onOpenProxyModal(provider, account)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] font-medium text-indigo-300"
            title="配置当前账号分区的独立网络代理"
          >
            <Shield className="w-3 h-3" />
            <span className="max-w-[130px] truncate">{proxyBadgeText}</span>
          </button>

          <button
            onClick={handleReload}
            title="刷新当前页面"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            onClick={() => window.omniAPI?.openExternal(currentUrl)}
            title="使用外部浏览器打开（Google 等风控登录兜底）"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => onClearPartition(account.partition)}
            title="清除当前账号分区的 Cookie 与缓存"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 分区信息条 */}
      <div className="flex items-center justify-between px-3 py-1 bg-slate-950 border-b border-slate-800/70 text-[11px] text-slate-500">
        <span className="truncate">
          分区隔离：<code className="text-slate-300">{account.partition}</code>
        </span>
        <span className="truncate max-w-[45%]">{currentUrl}</span>
      </div>

      {/* WebView 主体 */}
      <div className="relative flex-1 bg-slate-950">
        {isElectron ? (
          <webview
            key={account.partition}
            ref={webviewRef}
            src={provider.url}
            partition={account.partition}
            preload={webviewPreloadUrl || undefined}
            allowpopups="true"
            className="w-full h-full"
            style={{ display: 'inline-flex', width: '100%', height: '100%' }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center text-slate-400">
            <Globe className="w-10 h-10 mb-3 text-slate-600" />
            <p className="text-sm font-medium text-slate-200">
              当前处于普通浏览器预览模式
            </p>
            <p className="mt-1 text-xs max-w-sm">
              请运行 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300">npm run dev</code> 在 Electron 桌面端中启动，以启用真实的
              <code className="mx-1 text-slate-200">&lt;webview partition="{account.partition}"&gt;</code>、独立代理和 Alt+Space 全局悬浮窗。
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
