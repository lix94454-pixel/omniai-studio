const { ipcRenderer } = require('electron');

/**
 * 注入到每个 AI <webview> 容器中的轻量适配器脚本。
 * 支持接收主窗口广播的 Prompt，并按站点适配器选择器填充到输入框中。
 */
function findFirstMatching(selectors = []) {
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el) return el;
    } catch (_) {
      // 忽略无效选择器
    }
  }
  return null;
}

function fillPromptIntoElement(el, text) {
  el.focus();
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value'
    )?.set;
    if (nativeSetter) {
      nativeSetter.call(el, text);
    } else {
      el.value = text;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  if (el.isContentEditable) {
    // 兼容 ProseMirror / RichTextarea / ChatGPT contenteditable
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, text);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
    return true;
  }
  return false;
}

ipcRenderer.on('omni:inject-prompt', (_event, { text, autoSubmit = false, adapter }) => {
  const inputSelectors = adapter?.inputSelectors || [
    '#prompt-textarea',
    'rich-textarea div[contenteditable="true"]',
    'div[contenteditable="true"].ProseMirror',
    'textarea',
    'div[contenteditable="true"]',
  ];
  const submitSelectors = adapter?.submitSelectors || [
    'button[data-testid="send-button"]',
    'button[aria-label="Send message"]',
    'button[aria-label="Send Message"]',
    'button[type="submit"]',
  ];

  const inputEl = findFirstMatching(inputSelectors);
  if (!inputEl) {
    ipcRenderer.sendToHost('omni:inject-result', {
      ok: false,
      reason: '未找到页面输入框，可能尚未登录或站点改版',
    });
    return;
  }

  const filled = fillPromptIntoElement(inputEl, text);
  if (filled && autoSubmit) {
    setTimeout(() => {
      const btn = findFirstMatching(submitSelectors);
      if (btn && !btn.disabled) {
        btn.click();
      }
    }, 200);
  }

  ipcRenderer.sendToHost('omni:inject-result', { ok: filled });
});
