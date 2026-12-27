const { spawn } = require('child_process');
const path = require('path');
const readline = require('readline');

/**
 * MCP 本地插件宿主进程管理器
 * 负责拉起本地 MCP Server 子进程、执行 initialize 握手、发现工具列表与调用工具。
 */
class McpHostManager {
  constructor({ baseDir }) {
    this.baseDir = baseDir || path.join(__dirname, '..');
    this.sessions = new Map(); // pluginId -> { proc, pending, nextId, tools, status, lastError }
  }

  resolveArg(arg) {
    if (typeof arg !== 'string') return String(arg);
    return arg
      .replace(/\$\{APP_DIR\}/g, this.baseDir)
      .replace(/\$\{CWD\}/g, process.cwd());
  }

  getStatus(pluginId) {
    const session = this.sessions.get(pluginId);
    if (!session) {
      return { running: false, status: 'stopped', tools: [], lastError: null };
    }
    return {
      running: session.status === 'running',
      status: session.status,
      tools: session.tools || [],
      lastError: session.lastError || null,
      pid: session.proc?.pid || null,
    };
  }

  getAllStatuses(plugins = []) {
    const map = {};
    for (const p of plugins) {
      map[p.id] = this.getStatus(p.id);
    }
    return map;
  }

  async startServer(plugin) {
    if (!plugin || !plugin.id) {
      throw new Error('无效的插件配置');
    }

    const existing = this.sessions.get(plugin.id);
    if (existing && existing.status === 'running') {
      return this.getStatus(plugin.id);
    }

    const command = plugin.command === 'node' ? process.execPath : plugin.command;
    const args = (plugin.args || []).map((a) => this.resolveArg(a));

    const proc = spawn(command, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ...(plugin.env || {}),
        ELECTRON_RUN_AS_NODE: command === process.execPath ? '1' : undefined,
      },
      windowsHide: true,
    });

    const session = {
      pluginId: plugin.id,
      proc,
      nextId: 1,
      pending: new Map(),
      tools: [],
      status: 'starting',
      lastError: null,
    };
    this.sessions.set(plugin.id, session);

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed);
        if (msg.id !== undefined && session.pending.has(msg.id)) {
          const { resolve, reject, timer } = session.pending.get(msg.id);
          clearTimeout(timer);
          session.pending.delete(msg.id);
          if (msg.error) {
            reject(new Error(msg.error.message || 'MCP 工具返回错误'));
          } else {
            resolve(msg.result);
          }
        }
      } catch (err) {
        session.lastError = `解析 MCP 输出失败: ${err.message}`;
      }
    });

    proc.stderr.on('data', (chunk) => {
      session.lastError = chunk.toString('utf-8').trim().slice(0, 300);
    });

    proc.on('exit', (code) => {
      session.status = 'stopped';
      for (const [, pending] of session.pending) {
        clearTimeout(pending.timer);
        pending.reject(new Error(`MCP 进程已退出 (code=${code})`));
      }
      session.pending.clear();
    });

    proc.on('error', (err) => {
      session.status = 'error';
      session.lastError = err.message;
    });

    // 1. JSON-RPC initialize 握手
    await this._sendRequest(session, 'initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'OmniAI Studio', version: '0.2.0' },
    });

    // 2. 发送 initialized 通知
    this._sendNotification(session, 'notifications/initialized', {});

    // 3. 拉取可用工具清单
    const listResult = await this._sendRequest(session, 'tools/list', {});
    session.tools = listResult?.tools || [];
    session.status = 'running';
    return this.getStatus(plugin.id);
  }

  async stopServer(pluginId) {
    const session = this.sessions.get(pluginId);
    if (!session) return { running: false, status: 'stopped', tools: [] };
    try {
      session.proc.kill();
    } catch (_) {
      // 忽略已退出进程
    }
    this.sessions.delete(pluginId);
    return { running: false, status: 'stopped', tools: [] };
  }

  async stopAll() {
    const ids = Array.from(this.sessions.keys());
    for (const id of ids) {
      await this.stopServer(id);
    }
  }

  async listTools(plugin) {
    const session = this.sessions.get(plugin.id);
    if (!session || session.status !== 'running') {
      await this.startServer(plugin);
    }
    const active = this.sessions.get(plugin.id);
    const res = await this._sendRequest(active, 'tools/list', {});
    active.tools = res?.tools || [];
    return active.tools;
  }

  async callTool(plugin, toolName, args = {}) {
    const session = this.sessions.get(plugin.id);
    if (!session || session.status !== 'running') {
      await this.startServer(plugin);
    }
    const active = this.sessions.get(plugin.id);
    return this._sendRequest(active, 'tools/call', {
      name: toolName,
      arguments: args,
    });
  }

  _sendNotification(session, method, params) {
    const payload = JSON.stringify({ jsonrpc: '2.0', method, params });
    session.proc.stdin.write(`${payload}\n`);
  }

  _sendRequest(session, method, params, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const id = session.nextId++;
      const timer = setTimeout(() => {
        session.pending.delete(id);
        reject(new Error(`MCP 请求超时: ${method}`));
      }, timeoutMs);

      session.pending.set(id, { resolve, reject, timer });
      const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
      session.proc.stdin.write(`${payload}\n`);
    });
  }
}

module.exports = { McpHostManager };
