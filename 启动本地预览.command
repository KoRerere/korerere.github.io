#!/bin/zsh
set -e
cd -- "${0:A:h}"
export NEXT_TELEMETRY_DISABLED=1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -f node_modules/next/dist/bin/next ]]; then
  print '请先安装项目依赖：pnpm install --frozen-lockfile'
  exit 1
fi

if ! curl -fsS --max-time 2 http://127.0.0.1:8766/components -o /dev/null 2>/dev/null; then
  print '本地预览地址 http://127.0.0.1:8766/components'
  exec node ./node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 8766
fi

print '本地预览已运行 http://127.0.0.1:8766/components'
