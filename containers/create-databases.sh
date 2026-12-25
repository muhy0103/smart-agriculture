#!/usr/bin/env bash
# 由 MySQL 官方镜像在空数据卷首次启动时调用。
(
    set -eu
    for service in farm monitor alert device user; do
        key="DB_${service^^}"
        password=${!key}
        [[ "$password" =~ ^[0-9a-f]{40}$ ]] || exit 1
        MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket -uroot <<SQL
CREATE DATABASE qinghe_$service CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'qinghe_$service'@'%' IDENTIFIED BY '$password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX ON \`qinghe\\_$service\`.* TO 'qinghe_$service'@'%';
SQL
    done
)
