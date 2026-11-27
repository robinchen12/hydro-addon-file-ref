#!/bin/bash
# file-ref 插件：在 Hydro 服务器上一键安装
#
# 用法（在服务器上，root 身份）：
#   1) 把整个 file-ref 目录放到服务器上，例如 /root/file-ref
#   2) cd /root/file-ref && bash install.sh
#   （也可以直接 bash install.sh /path/to/file-ref）
#
# 做的事：拷到 /root/.hydro/addons/file-ref → 写进 /root/.hydro/addon.json → 重启 hydrooj → 打印自检日志
# 卸载：bash install.sh --uninstall

set -u
export PATH=/root/.nix-profile/bin:$PATH

SELF_DIR=$(cd "$(dirname "$0")" && pwd)
SRC=${1:-$SELF_DIR}
RT=/root/.hydro/addons/file-ref
ADDON=/root/.hydro/addon.json
ENTRY=/root/.hydro/addons/file-ref

if [ "${1:-}" = "--uninstall" ]; then
  echo '=== 卸载 file-ref ==='
  python3 - "$ADDON" "$ENTRY" <<'PY'
import json, sys
p, entry = sys.argv[1], sys.argv[2]
try:
    data = json.load(open(p, encoding='utf-8'))
except Exception as e:
    print('  读不了 addon.json：%s' % e); raise SystemExit(0)
if entry in data:
    data.remove(entry)
    json.dump(data, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('  已从 addon.json 移除，现在共 %d 项' % len(data))
else:
    print('  addon.json 里本来就没有')
PY
  rm -rf "$RT"
  echo '  已删除插件目录'
  pm2 restart hydrooj >/dev/null 2>&1 || true
  echo '  已重启。训练章节说明将恢复成 Hydro 原生行为（file:// 不再被解析）'
  exit 0
fi

if [ ! -f "$SRC/index.ts" ] || [ ! -f "$SRC/package.json" ]; then
  echo "找不到插件源文件（$SRC/index.ts）。"
  echo "请把整个 file-ref 目录一起传上来，再运行：bash install.sh /path/to/file-ref"
  exit 1
fi

echo '=== 1) 拷贝到 addons ==='
mkdir -p "$RT"
cp "$SRC/index.ts" "$RT/index.ts"
cp "$SRC/package.json" "$RT/package.json"
grep -m1 '"version"' "$RT/package.json" | sed 's/^/  版本 /'

echo
echo '=== 2) 注册到 addon.json ==='
python3 - "$ADDON" "$ENTRY" <<'PY'
import json, sys
p, entry = sys.argv[1], sys.argv[2]
data = json.load(open(p, encoding='utf-8'))
if entry in data:
    print('  已经在 addon.json 里，跳过')
else:
    data.append(entry)
    json.dump(data, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('  已加入，现在共 %d 项' % len(data))
PY

echo
echo '=== 3) 重启 hydrooj ==='
pm2 restart hydrooj >/dev/null 2>&1 || true
for i in $(seq 1 40); do
  curl -s -o /dev/null -m 3 http://127.0.0.1:8888/ 2>/dev/null && { echo '  ready'; break; }
  sleep 3
done

echo
echo '=== 4) 确认插件加载 ==='
pm2 logs hydrooj --lines 200 --nostream 2>/dev/null | grep -a 'file-ref' | tail -3 | sed 's/^/  /'
echo
echo '装好了。以后在训练「章节说明」里直接写：'
echo '  @[video](file://文件名.mp4)     ← 视频'
echo '  ![](file://文件名.png)          ← 图片'
echo '其中 file://文件名 就是在「训练 → 文件」列表里点文件、弹窗里「复制链接」复制出来的那个。'
