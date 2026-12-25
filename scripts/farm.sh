#!/usr/bin/env bash
# 在虚拟机的项目目录中运行。只管理当前目录下、由本脚本启动的进程。
set -euo pipefail
cd "$(dirname "$0")"
root="$PWD"
mkdir -p logs data
java=java
if [[ -x runtime/bin/java ]]; then java="$root/runtime/bin/java"; fi
# 离线课堂环境下避免解析虚拟机主机名超时。仅影响这三个 JVM。
printf '127.0.0.1 localhost %s\n' "$(hostname)" > logs/hosts

running() {
    local name="$1" pid
    [[ -s "logs/$name.pid" ]] || return 1
    pid=$(cat "logs/$name.pid")
    [[ "$pid" =~ ^[0-9]+$ ]] && [[ -r "/proc/$pid/cmdline" ]] &&
        grep -Fqx "$root/$name.jar" < <(tr '\0' '\n' < "/proc/$pid/cmdline")
}

stop_all() {
    local name
    for name in gateway monitor-service farm-service; do
        if running "$name"; then
            kill -TERM "$(cat "logs/$name.pid")"
            for i in {1..40}; do
                if ! running "$name"; then break; fi
                sleep 0.5
            done
            if running "$name"; then echo "停止超时 $name" >&2; return 1; fi
            echo "已停止 $name"
        fi
        rm -f "logs/$name.pid"
    done
}

start_one() {
    local name=$1 url=$2
    if ! running "$name"; then
        nohup "$java" -Xms32m -Xmx256m -Djdk.net.hosts.file="$root/logs/hosts" -jar "$root/$name.jar" >"logs/$name.log" 2>&1 </dev/null &
        echo $! > "logs/$name.pid"
    fi
    for i in {1..90}; do
        if running "$name" && curl -fs --max-time 3 "http://127.0.0.1:$url" >/dev/null; then
            echo "$name   PID $(cat "logs/$name.pid")   $url"
            return 0
        fi
        if ! kill -0 "$(cat "logs/$name.pid")" 2>/dev/null; then break; fi
        sleep 0.6
    done
    tail -n 35 "logs/$name.log" >&2
    return 1
}

case "${1:-start}" in
    stop) stop_all; exit ;;
    status)
        echo "VM: $(hostname)  IP: $(hostname -I | awk '{print $1}')"
        cat /etc/redhat-release 2>/dev/null || uname -sr
        systemd-detect-virt || true
        for name in farm-service monitor-service gateway; do
            if running "$name"; then
                ps -p "$(cat "logs/$name.pid")" -o pid,etime,args
            else
                echo "$name 未运行"
            fi
        done
        exit ;;
    deploy)
        for name in farm-service monitor-service gateway; do
            [[ -s "incoming/$name.jar" ]] || { echo "缺少 $name.jar" >&2; exit 1; }
        done
        stop_all
        mv incoming/{farm-service,monitor-service,gateway}.jar ./
        ;;
    start) ;;
    *) echo 'bash farm.sh start|stop|status|deploy'; exit 1 ;;
esac

"$java" -version
start_one farm-service 8081/api/fields
start_one monitor-service 8082/api/readings/latest
start_one gateway 8080/ready
curl -fs --max-time 5 http://127.0.0.1:8080/api/fields >/dev/null
curl -fs --max-time 5 http://127.0.0.1:8080/api/alerts >/dev/null
echo "服务已就绪，虚拟机 $(hostname)  $(hostname -I | awk '{print $1}')"
