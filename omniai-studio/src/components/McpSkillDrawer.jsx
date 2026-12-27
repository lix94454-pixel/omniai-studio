import React, { useState } from 'react';
import {
  Plug,
  Wand2,
  Play,
  Square,
  ShieldCheck,
  X,
  CheckCircle2,
  AlertCircle,
  Send,
} from 'lucide-react';

export default function McpSkillDrawer({
  isOpen,
  onClose,
  isElectron,
  plugins,
  pluginStatuses,
  skills,
  onStartPlugin,
  onStopPlugin,
  onSavePlugin,
  onSaveSkill,
  onRunSkillToWebView,
}) {
  const [activeTab, setActiveTab] = useState('skills');
  const [selectedSkillId, setSelectedSkillId] = useState(skills[0]?.id || '');
  const [toolArgPath, setToolArgPath] = useState('package.json');
  const [userInput, setUserInput] = useState('重点检查脚本配置与安全边界');
  const [selectedToolName, setSelectedToolName] = useState('read_text_file');
  const [running, setRunning] = useState(false);
  const [runFeedback, setRunFeedback] = useState(null);

  if (!isOpen) return null;

  const activeSkill =
    skills.find((s) => s.id === selectedSkillId) || skills[0] || null;

  const handleToggleToolPermission = async (skill, pluginId, toolName) => {
    const currentBindings = skill.boundPlugins || [];
    const existing = currentBindings.find((b) => b.pluginId === pluginId);

    let nextBindings;
    if (!existing) {
      nextBindings = [
        ...currentBindings,
        { pluginId, allowedTools: [toolName], requiredPermissions: ['fs:read'] },
      ];
    } else {
      const hasTool = existing.allowedTools.includes(toolName);
      const nextTools = hasTool
        ? existing.allowedTools.filter((t) => t !== toolName)
        : [...existing.allowedTools, toolName];
      nextBindings = currentBindings.map((b) =>
        b.pluginId === pluginId ? { ...b, allowedTools: nextTools } : b
      );
    }

    await onSaveSkill({ ...skill, boundPlugins: nextBindings });
  };

  const handleExecuteSkill = async (e) => {
    e.preventDefault();
    if (!activeSkill) return;
    setRunning(true);
    setRunFeedback(null);

    try {
      const firstBinding = activeSkill.boundPlugins?.[0];
      const toolCalls = firstBinding
        ? [
            {
              pluginId: firstBinding.pluginId,
              toolName: selectedToolName,
              args:
                selectedToolName === 'list_directory'
                  ? { dirPath: toolArgPath || '.' }
                  : { filePath: toolArgPath || 'package.json' },
            },
          ]
        : [];

      const res = await onRunSkillToWebView({
        skillId: activeSkill.id,
        toolCalls,
        userInput,
      });

      setRunFeedback({
        ok: true,
        message: `权限校验通过并已注入到 ${res.defaultProviderId.toUpperCase()} 输入框（调用工具：${selectedToolName}）`,
        preview: res.renderedPrompt?.slice(0, 260),
      });
    } catch (err) {
      setRunFeedback({
        ok: false,
        message: err.message || '执行 Skill 失败',
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl h-full bg-slate-900 border-l border-slate-800 flex flex-col shadow-2xl">
        {/* 顶栏 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                MCP 本地插件宿主 & Skill 权限绑定
              </h2>
              <p className="text-xs text-slate-400">
                标准 JSON-RPC 2.0 stdio 宿主进程 · 最小权限白名单校验
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab 切换 */}
        <div className="flex gap-2 px-5 pt-3 border-b border-slate-800">
          <button
            onClick={() => setActiveTab('skills')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              activeTab === 'skills'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            Skill 绑定与一键调用 ({skills.length})
          </button>
          <button
            onClick={() => setActiveTab('plugins')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition ${
              activeTab === 'plugins'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Plug className="w-3.5 h-3.5" />
            MCP 插件宿主进程 ({plugins.length})
          </button>
        </div>

        {/* 内容区 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!isElectron && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              当前为浏览器预览模式，需通过 <code>npm run dev</code> 在 Electron 中运行才能启动真实本地 MCP 子进程。
            </div>
          )}

          {activeTab === 'plugins' && (
            <div className="space-y-4">
              {plugins.map((plugin) => {
                const st = pluginStatuses[plugin.id] || {
                  running: false,
                  status: 'stopped',
                  tools: [],
                };
                return (
                  <div
                    key={plugin.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white">
                            {plugin.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                              st.running
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {st.running ? `运行中 (PID ${st.pid})` : '未启动'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {plugin.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={plugin.enabled}
                            onChange={(e) =>
                              onSavePlugin({ ...plugin, enabled: e.target.checked })
                            }
                            className="rounded border-slate-600 bg-slate-800 text-indigo-500"
                          />
                          启用
                        </label>

                        {st.running ? (
                          <button
                            onClick={() => onStopPlugin(plugin.id)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-medium"
                          >
                            <Square className="w-3 h-3" />
                            停止
                          </button>
                        ) : (
                          <button
                            onClick={() => onStartPlugin(plugin.id)}
                            disabled={!plugin.enabled}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-medium"
                          >
                            <Play className="w-3 h-3" />
                            启动宿主
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 text-[11px] font-mono text-slate-300 space-y-1">
                      <div>
                        <span className="text-slate-500">命令：</span>
                        {plugin.command} {(plugin.args || []).join(' ')}
                      </div>
                      <div>
                        <span className="text-slate-500">授予权限：</span>
                        {(plugin.permissions || []).join(', ') || '无'}
                      </div>
                    </div>

                    {st.tools?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                          已发现 MCP 工具（tools/list）：
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {st.tools.map((t) => (
                            <div
                              key={t.name}
                              className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2"
                            >
                              <div className="text-xs font-mono text-indigo-300">
                                {t.name}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {t.description}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'skills' && activeSkill && (
            <div className="space-y-4">
              {/* 选择 Skill */}
              <div className="flex flex-wrap gap-2">
                {skills.map((sk) => (
                  <button
                    key={sk.id}
                    onClick={() => {
                      setSelectedSkillId(sk.id);
                      setRunFeedback(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                      sk.id === activeSkill.id
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sk.name}
                  </button>
                ))}
              </div>

              {/* 权限绑定面板 */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  插件工具授权白名单（取消勾选后调用将被主进程拦截）
                </div>
                <p className="text-xs text-slate-400">{activeSkill.description}</p>

                {plugins.map((plugin) => {
                  const binding = (activeSkill.boundPlugins || []).find(
                    (b) => b.pluginId === plugin.id
                  );
                  const tools = plugin.availableTools || ['list_directory', 'read_text_file'];

                  return (
                    <div
                      key={plugin.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2"
                    >
                      <div className="text-xs font-medium text-slate-200">
                        {plugin.name}
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {tools.map((toolName) => {
                          const checked = Boolean(
                            binding?.allowedTools?.includes(toolName)
                          );
                          return (
                            <label
                              key={toolName}
                              className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  handleToggleToolPermission(
                                    activeSkill,
                                    plugin.id,
                                    toolName
                                  )
                                }
                                className="rounded border-slate-600 bg-slate-800 text-indigo-500"
                              />
                              <code className="text-indigo-300">{toolName}</code>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 测试执行并注入 AI WebView */}
              <form
                onSubmit={handleExecuteSkill}
                className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-white">
                  执行 Skill（校验权限 → 调用本地 MCP → 注入目标 AI 输入框）
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      本次调用的 MCP 工具
                    </label>
                    <select
                      value={selectedToolName}
                      onChange={(e) => setSelectedToolName(e.target.value)}
                      className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="read_text_file">read_text_file（读取单文件）</option>
                      <option value="list_directory">list_directory（列出目录）</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      相对路径参数
                    </label>
                    <input
                      type="text"
                      value={toolArgPath}
                      onChange={(e) => setToolArgPath(e.target.value)}
                      placeholder={selectedToolName === 'list_directory' ? '.' : 'package.json'}
                      className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    用户补充要求（填入模板 {'{{userInput}}'}）
                  </label>
                  <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {runFeedback && (
                  <div
                    className={`rounded-xl px-3 py-2.5 text-xs space-y-1.5 border ${
                      runFeedback.ok
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-medium">
                      {runFeedback.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{runFeedback.message}</span>
                    </div>
                    {runFeedback.preview && (
                      <pre className="text-[11px] text-slate-300 bg-slate-950/80 p-2 rounded-lg overflow-x-auto whitespace-pre-wrap">
                        {runFeedback.preview}...
                      </pre>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={running}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {running ? '执行中...' : '运行 Skill 并填入 AI'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
