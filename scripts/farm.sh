#!/usr/bin/env bash
# 在虚拟机的项目目录中运行。只管理当前目录下、由本脚本启动的进程。
set -euo pipefail
cd "$(dirname "$0")"
root="$PWD"
umask 077
mkdir -p logs
services=(farm-service alert-service user-service monitor-service device-service gateway)
java=java
if [[ -x runtime/bin/java ]]; then java="$root/runtime/bin/java"; fi
# 离线课堂环境下避免解析虚拟机主机名超时。仅影响本项目的 JVM。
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
    for name in gateway device-service monitor-service user-service alert-service farm-service; do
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
    local service=${name%-service}
    local key=DB_${service^^}
    local -a settings=("NACOS_ENABLED=true")
    if [[ "$name" != gateway ]]; then
        settings+=("DB_URL=jdbc:mysql://127.0.0.1:3307/qinghe_$service?serverTimezone=Asia/Shanghai&characterEncoding=UTF-8&connectTimeout=4000")
        settings+=("DB_USER=qinghe_$service" "DB_PASSWORD=${!key}")
    fi
    if [[ "$service" == user ]]; then
        settings+=("ADMIN_PASSWORD=$(cat admin-password.txt)")
    fi
    if ! running "$name"; then
        nohup env "${settings[@]}" "$java" -XX:ActiveProcessorCount=2 -XX:TieredStopAtLevel=1 -Xms32m -Xmx192m -Djdk.net.hosts.file="$root/logs/hosts" -jar "$root/$name.jar" >"logs/$name.log" 2>&1 </dev/null &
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
        for name in "${services[@]}"; do
            if running "$name"; then
                printf '%-20s ' "$name"
                ps -p "$(cat "logs/$name.pid")" -o pid= -o etime= -o comm=
            else
                echo "$name 未运行"
            fi
        done
        echo "Nacos / QINGHE_GROUP:"
        curl -fsS --max-time 3 "http://127.0.0.1:8848/nacos/v1/ns/service/list?pageNo=1&pageSize=20&groupName=QINGHE_GROUP" || true
        echo
        exit ;;
    deploy)
        for name in "${services[@]}"; do
            [[ -s "incoming/$name.jar" ]] || { echo "缺少 $name.jar" >&2; exit 1; }
        done

        ;;
    start) ;;
    *) echo 'bash farm.sh start|stop|status|deploy'; exit 1 ;;
esac

[[ -f db.env ]] || { echo '缺少 db.env，请先按 README 配置 MySQL 与 Nacos'; exit 1; }
source ./db.env
if [[ ! -s admin-password.txt ]]; then openssl rand -hex 8 > admin-password.txt; fi
for i in {1..60}; do
    if curl -fsS --max-time 2 http://127.0.0.1:8848/nacos/v1/console/server/state >/dev/null 2>&1 &&
        (echo >/dev/tcp/127.0.0.1/3307) 2>/dev/null; then break; fi
    if [[ "$i" == 60 ]]; then echo "请检查虚拟机内 MySQL 和 Nacos 容器"; exit 1; fi
    sleep 2
done
if [[ "${1:-start}" == deploy ]]; then
    stop_all
    for name in "${services[@]}"; do mv "incoming/$name.jar" ./; done
fi
"$java" -version
start_one farm-service 8081/api/fields
start_one alert-service 8083/api/alerts
start_one user-service 8085/internal/ready
start_one monitor-service 8082/api/readings/latest
start_one device-service 8084/api/devices
start_one gateway 8080/ready
echo "服务已就绪，虚拟机 $(hostname)  $(hostname -I | awk '{print $1}')"
