#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "==================================================="
echo "  OmniAI Studio - macOS 安装包 (.dmg) 一键构建"
echo "==================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 18+ LTS：https://nodejs.org/"
  exit 1
fi

echo "[1/2] 正在安装项目依赖..."
npm install

echo "[2/2] 正在构建 macOS .dmg 安装包..."
npm run dist:mac

echo ""
echo "[完成] 安装包已生成在 release 目录中！"
open release
