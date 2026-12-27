#!/usr/bin/env node
/**
 * OmniAI Studio 内置示例 MCP Server（只读本地目录）
 * 协议：JSON-RPC 2.0 over stdio（换行分隔 JSON）
 * 用法：node local-fs-readonly.js --root <允许访问的根目录>
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');

function parseAllowedRoot() {
  const idx = process.argv.indexOf('--root');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  return process.cwd();
}

const ALLOWED_ROOT = parseAllowedRoot();

function resolveSafePath(relativePath = '.') {
  const target = path.resolve(ALLOWED_ROOT, relativePath || '.');
  const rel = path.relative(ALLOWED_ROOT, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`路径越界，仅允许访问根目录内文件: ${ALLOWED_ROOT}`);
  }
  return target;
}

const TOOLS = [
  {
    name: 'list_directory',
    description: '列出允许根目录内指定子目录的文件与文件夹（只读）',
    inputSchema: {
      type: 'object',
      properties: {
        dirPath: {
          type: 'string',
          description: '相对根目录的子路径，默认为 "."',
        },
      },
    },
  },
  {
    name: 'read_text_file',
    description: '读取允许根目录内的文本文件内容（最多 16KB，只读）',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: {
          type: 'string',
          description: '相对根目录的文件路径',
        },
      },
      required: ['filePath'],
    },
  },
];

function sendMessage(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleRequest(req) {
  const { id, method, params } = req;

  if (method === 'initialize') {
    return sendMessage({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: {
          name: 'omniai-local-fs-readonly',
          version: '0.1.0',
        },
      },
    });
  }

  if (method === 'notifications/initialized') {
    return;
  }

  if (method === 'tools/list') {
    return sendMessage({
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    });
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === 'list_directory') {
        const targetDir = resolveSafePath(args.dirPath || '.');
        const entries = fs.readdirSync(targetDir, { withFileTypes: true }).map((d) => ({
          name: d.name,
          type: d.isDirectory() ? 'dir' : 'file',
        }));
        return sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({ root: ALLOWED_ROOT, entries }, null, 2),
              },
            ],
          },
        });
      }

      if (toolName === 'read_text_file') {
        if (!args.filePath) {
          throw new Error('缺少必填参数 filePath');
        }
        const targetFile = resolveSafePath(args.filePath);
        const stat = fs.statSync(targetFile);
        if (!stat.isFile()) {
          throw new Error('目标路径不是文件');
        }
        const raw = fs.readFileSync(targetFile, 'utf-8').slice(0, 16384);
        return sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: raw }],
          },
        });
      }

      throw new Error(`未知工具: ${toolName}`);
    } catch (err) {
      return sendMessage({
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err.message },
      });
    }
  }

  if (id !== undefined) {
    sendMessage({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `不支持的方法: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    handleRequest(parsed);
  } catch (err) {
    sendMessage({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: `JSON 解析失败: ${err.message}` },
    });
  }
});
