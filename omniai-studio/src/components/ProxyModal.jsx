import React, { useState, useEffect } from 'react';
import { Shield, X, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ProxyModal({
  isOpen,
  onClose,
  provider,
  account,
  currentProxy,
  onSaveProxy,
}) {
  const [mode, setMode] = useState('system');
  const [rule, setRule] = useState('');
  const [bypass, setBypass] = useState('localhost,127.0.0.1,<local>');
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && currentProxy) {
      setMode(currentProxy.mode || 'system');
      setRule(currentProxy.rule || '');
      setBypass(currentProxy.bypass || 'localhost,127.0.0.1,<local>');
      setStatus(null);
    }
  }, [isOpen, currentProxy]);

  if (!isOpen || !provider || !account) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const result = await onSaveProxy(account.partition, {
        mode,
        rule: rule.trim(),
        bypass: bypass.trim(),
      });
      setStatus({
        ok: true,
        message: `已生效（解析结果：${result?.resolved || mode}）`,
      });
    } catch (err) {
      setStatus({ ok: false, message: err.message || '代理保存失败' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                独立网络代理设置
              </h3>
              <p className="text-xs text-slate-400">
                {provider.name} · {account.label} ({account.partition})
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              代理模式（仅作用于当前账号分区，不影响其他 AI）
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'system', label: '跟随系统' },
                { id: 'direct', label: '直连 (Direct)' },
                { id: 'http', label: 'HTTP 代理' },
                { id: 'socks5', label: 'SOCKS5 代理' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setMode(opt.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border transition ${
                    mode === opt.id
                      ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(mode === 'http' || mode === 'socks5') && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                代理服务器地址
              </label>
              <input
                type="text"
                value={rule}
                onChange={(e) => setRule(e.target.value)}
                placeholder={mode === 'socks5' ? '127.0.0.1:10808' : '127.0.0.1:7890'}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                required
              />
              <p className="mt-1 text-[11px] text-slate-400">
                可填入不同本地端口（如 Clash / Sing-box 多入站端口）实现分 AI 分地区路由。
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              绕过规则 (Bypass)
            </label>
            <input
              type="text"
              value={bypass}
              onChange={(e) => setBypass(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {status && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                status.ok
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.message}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              关闭
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {saving ? '应用中...' : '保存并立即生效'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
