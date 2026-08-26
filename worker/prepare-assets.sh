#!/bin/sh
# 把游戏页面拷进 worker 的静态资源目录，好让 worker 除了联机也直接把网页发出来。
#
# 为什么要这一步：仓库里只有一份 index.html（在上一层），不复制一份进 git；
# 部署前跑一下这个脚本，wrangler 就会把 public/ 里的东西一起传上去。
#   sh prepare-assets.sh && npx wrangler deploy
set -e
here=$(dirname "$0")
mkdir -p "$here/public"
cp "$here/../index.html" "$here/public/index.html"
if [ -d "$here/../assets" ]; then
  mkdir -p "$here/public/assets"
  cp "$here"/../assets/* "$here/public/assets/" 2>/dev/null || true
fi
echo "public/ 准备好了："
ls -la "$here/public" "$here/public/assets" 2>/dev/null || true
