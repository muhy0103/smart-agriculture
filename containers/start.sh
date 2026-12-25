#!/usr/bin/env bash
# 只用于全新 Linux 环境。已有课程中间件的电脑请直接运行 start.cmd。
set -euo pipefail
cd "$(dirname "$0")"
umask 077
if [[ ! -f ../db.env && ! -f .env ]]; then
    echo "MYSQL_ROOT_PASSWORD=$(openssl rand -hex 24)" > .env
    for service in FARM MONITOR ALERT DEVICE USER; do
        echo "DB_$service=$(openssl rand -hex 20)" >> ../db.env
    done
fi
if [[ ! -s ../db.env || ! -s .env ]]; then
    echo '检测到已有配置或配置缺失。请检查 db.env 和 containers/.env，不能直接重建密码。'
    exit 1
fi
if docker compose version >/dev/null 2>&1; then
    docker compose up -d
else
    docker-compose up -d
fi
