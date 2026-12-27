import React from 'react';
import {
  Columns2,
  Square,
  Sparkles,
  Lock,
  Unlock,
  Command,
  Users,
  Plug,
} from 'lucide-react';

export default function Sidebar({
  providers,
  leftSelection,
  rightSelection,
  splitMode,
  activeShortcut,
  runningPluginCount,
  onToggleSplit,
  onSelectMainProvider,
  onToggleKeepAlive,
  onToggleFloating,
  onOpenMcpDrawer,
}) {
  return (
    <aside className="w-60 shrink-0 bg-slate-900/95 border-r border-slate-800 flex flex-col">
      <div className="px-4 py-4 border-b border-slate-800 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-white leading-tight">OmniAI Studio</h1>
          <p className="text-[11px] text-slate-400">多 AI 网页直登工作台</p>
        </div>
      </div>

      {/* 视图模式与快捷工具 */}
      <div className="p-3 border-b border-slate-800 space-y-2">
        <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => onToggleSplit(false)}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition ${
              !splitMode
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            单屏模式
          </button>
          <button
            onClick={() => onToggleSplit(true)}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition ${
              splitMode
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            分屏对比
          </button>
        </div>

        <button
          onClick={onToggleFloating}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-200 transition"
        >
          <span className="flex items-center gap-1.5">
            <Command className="w-3.5 h-3.5 text-indigo-400" />
            呼出全局悬浮窗
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-slate-950 text-[10px] text-slate-400 border border-slate-700">
            {activeShortcut}
          </kbd>
        </button>

        <button
          onClick={onOpenMcpDrawer}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs text-indigo-200 transition"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <Plug className="w-3.5 h-3.5 text-indigo-400" />
            MCP 插件 & Skill
          </span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-950/80 text-[10px] text-emerald-300">
            {runningPluginCount} 运行
          </span>
        </button>
      </div>

      {/* AI 容器列表 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        <div className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          AI 网页容器
        </div>

        {providers.map((provider) => {
          const isLeft = leftSelection.providerId === provider.id;
          const isRight = splitMode && rightSelection.providerId === provider.id;
          return (
            <div
              key={provider.id}
              onClick={() => onSelectMainProvider(provider.id)}
              className={`group flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer border transition ${
                isLeft || isRight
                  ? 'bg-indigo-600/15 border-indigo-500/40 text-white'
                  : 'bg-slate-900 border-transparent hover:bg-slate-800/70 text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold truncate">
                    {provider.name}
                  </span>
                  {isLeft && (
                    <span className="px-1.5 py-0.2 rounded bg-indigo-500/30 text-[10px] text-indigo-200">
                      {splitMode ? '左屏' : '当前'}
                    </span>
                  )}
                  {isRight && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-500/25 text-[10px] text-emerald-200">
                      右屏
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {provider.accounts.length} 账号
                  </span>
                  <span>·</span>
                  <span>{provider.badge}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleKeepAlive(provider.id);
                }}
                title={provider.keepAlive ? '已开启防休眠保活' : '点击开启防休眠保活'}
                className={`p-1.5 rounded-lg transition ${
                  provider.keepAlive
                    ? 'text-emerald-400 bg-emerald-500/10'
                    : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                }`}
              >
                {provider.keepAlive ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
        每个账号独立绑定 <code className="text-slate-300">persist:</code> 分区，Cookie 与代理规则完全隔离。
      </div>
    </aside>
  );
}
