import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, ClipboardPaste, X } from 'lucide-react';
import { INITIAL_PROVIDERS } from '../config/providers';

export default function FloatingWindow() {
  const [prompt, setPrompt] = useState('');
  const [providerId, setProviderId] = useState(INITIAL_PROVIDERS[0].id);
  const [accountId, setAccountId] = useState(INITIAL_PROVIDERS[0].accounts[0].id);
  const [autoSubmit, setAutoSubmit] = useState(true);
  const [clipboardPreview, setClipboardPreview] = useState('');
  const inputRef = useRef(null);

  const selectedProvider =
    INITIAL_PROVIDERS.find((p) => p.id === providerId) || INITIAL_PROVIDERS[0];

  useEffect(() => {
    setAccountId(selectedProvider.accounts[0].id);
  }, [providerId]);

  useEffect(() => {
    inputRef.current?.focus();

    const cleanup = window.omniAPI?.onFloatingOpened?.(({ clipboardText }) => {
      setClipboardPreview(clipboardText || '');
      setTimeout(() => inputRef.current?.focus(), 60);
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        window.omniAPI?.hideFloating();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cleanup?.();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handlePasteClipboard = async () => {
    const text = (await window.omniAPI?.readClipboard?.()) || clipboardPreview;
    if (text) {
      setPrompt((prev) => (prev ? `${prev}

${text}` : text));
      inputRef.current?.focus();
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) return;
    await window.omniAPI?.dispatchPromptFromFloating({
      providerId,
      accountId,
      text: cleaned,
      autoSubmit,
    });
    setPrompt('');
  };

  return (
    <div className="h-screen w-screen p-2 bg-transparent select-none">
      <div className="h-full w-full rounded-2xl border border-indigo-500/40 bg-slate-900/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden">
        {/* 可拖拽顶栏 */}
        <div className="drag-region flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold text-white">
              OmniAI 快速悬浮窗
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
              ESC 关闭
            </span>
          </div>

          <div className="no-drag flex items-center gap-2">
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none"
            >
              {INITIAL_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-200 focus:outline-none"
            >
              {selectedProvider.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => window.omniAPI?.hideFloating()}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 输入区 */}
        <form onSubmit={handleSend} className="no-drag flex-1 flex flex-col p-3 gap-2">
          <textarea
            ref={inputRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                handleSend();
              }
            }}
            placeholder="输入问题，或点击左下角带入剪贴板划词内容（Ctrl/Cmd + Enter 发送）..."
            className="flex-1 w-full resize-none rounded-xl bg-slate-950/90 border border-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-indigo-400" />
                带入剪贴板
              </button>

              <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSubmit}
                  onChange={(e) => setAutoSubmit(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-indigo-500"
                />
                注入后自动发送
              </label>
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
            >
              <Send className="w-3.5 h-3.5" />
              发送到主窗口
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
