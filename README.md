# 鹈鹕农场 · 智慧农业微服务系统

为六人课程小组设计的温室管理项目。管理员维护地块和设备，操作员登记种植作业、上报环境读数、处理预警，观察员查看数据。水泵和风扇启动时会模拟一次复测，便于现场展示从异常发现到处理留痕的完整过程。

[三分钟答辩演示](docs/demo.md) · [六人分工与代码入口](docs/team.md) · [接口与数据表](docs/api.md)

## 在已部署的电脑上演示

| 操作 | Windows 项目根目录 |
| --- | --- |
| 启动虚拟机、六个 Java 服务和浏览器 | 双击 `start.cmd` |
| 查看 VMware、Linux、进程号和 Nacos 服务清单 | 双击 `status.cmd` |
| 停止应用和 SSH 转发，保留数据库、容器和虚拟机 | 双击 `stop.cmd` |
| 修改源码后构建、跑测试、上传并重启 | 在 PowerShell 运行 `.\start.cmd -Rebuild` |

系统入口为 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。管理员用户名为 `admin`，初始随机密码在本地 `admin-password.local.txt`。若使用旧页面，请刷新后再登录。新成员可通过注册页创建观察员账号，随后由管理员在用户管理中授予操作权限。不同账号可以使用两个独立浏览器窗口或无痕窗口演示。

## 部署架构

```mermaid
flowchart LR
    UI["Windows 浏览器"] -->|SSH 本地端口转发| G
    subgraph VM["VMware · CentOS 7"]
        G["Gateway 8080 · 网页和鉴权"]
        G --> U["用户 8085"]
        G --> F["地块与农事 8081"]
        G --> M["监测 8082"]
        G --> A["预警 8083"]
        G --> D["设备 8084"]
        D -->|复测| M
        D -->|验证地块| F
        F -->|归档前查询运行状态| D
        M -->|读取阈值| F
        M -->|检查读数| A
        subgraph Docker["Docker 中间件"]
            N["Nacos 8848 / 9848"]
            DB[("MySQL 3307 · 五个独立库")]
        end
        G -. 服务发现 .-> N
        U --> DB
        F --> DB
        M --> DB
        A --> DB
        D --> DB
    end
```

- **运行位置**。六个 Spring Boot JAR 都在虚拟机内运行，MySQL 和 Nacos 由 Docker 提供。Windows 浏览器通过 SSH 访问虚拟机回环地址。前端打包进网关，演示时无需额外启动 Vite。
- **服务通信**。六个进程在 Nacos 的 `QINGHE_GROUP` 注册。网关使用 `lb://qinghe-服务名` 选择实例。业务服务使用 OpenFeign 按服务名调用，内部接口不对浏览器开放。
- **数据存储**。MySQL 为每个业务服务分配单独的库和账号。地块、监测、预警使用 MyBatis-Plus，用户、设备和种植记录使用 Spring JDBC。H2 用于隔离测试。
- **界面**。React、Vite、ECharts 提供农场总览、地块管理、种植记录、预警记录、设备控制和用户管理。小屏幕采用分行显示或可横向滚动的表格。

| 服务和注册名 | 端口 | 主要职责 | 数据库 |
| --- | --- | --- | --- |
| gateway · qinghe-gateway | 8080 | 静态网页、鉴权、角色检查、路由 | 无 |
| farm-service · qinghe-farm | 8081 | 地块、作物、面积、预警阈值、种植作业 | qinghe_farm |
| monitor-service · qinghe-monitor | 8082 | 采样、历史曲线、设备复测、预警补发 | qinghe_monitor |
| alert-service · qinghe-alert | 8083 | 判定、去重、处理备注和处理人 | qinghe_alert |
| device-service · qinghe-device | 8084 | 水泵、风扇、补光灯及操作记录 | qinghe_device |
| user-service · qinghe-user | 8085 | 注册、登录、会话、角色和账号状态 | qinghe_user |

## 从源码部署到另一台虚拟机

已配置的课程电脑可跳过本节。若使用全新的 Linux 虚拟机，建议分配 4 核、8 GB 内存，开启 SSH，安装 Java 17、Bash、curl、openssl、procps、Docker 和 Docker Compose。虚拟机里预留 8080 至 8085、3307、8848、9848 端口。

### 1. 准备新虚拟机的 Docker 中间件

将仓库的 `containers` 整个文件夹复制到虚拟机用户的 `~/smart-agriculture/` 下。以能运行 Docker 的用户执行以下命令。

```bash
cd ~/smart-agriculture
bash containers/start.sh
```

这个脚本适合空环境。它会生成随机密码并启动独立的 MySQL 8.0.39 与 Nacos 2.2.3 单机容器。数据库初始化脚本只会在空数据卷中执行。保管好 `db.env`、`containers/.env` 和数据卷。若课程环境已提供相同端口的中间件，请勿重复启动容器，可在现有 MySQL 实例中单独配置五个库、同名用户及 `db.env` 的 `DB_FARM`、`DB_MONITOR`、`DB_ALERT`、`DB_DEVICE`、`DB_USER` 密码。不要把已有课程库的密码写入源码。

### 2. 配置 Windows 和 SSH

本机需要 JDK 17 或 21、Node.js 22.12 或以上版本、Git 和 OpenSSH 客户端。首次构建使用 Maven Wrapper 下载依赖，需要联网。先通过 SSH 核对主机指纹，确认密钥登录和 SCP 可用。

```powershell
git clone https://github.com/muhy0103/smart-agriculture.git
Set-Location smart-agriculture
Copy-Item vm.example.psd1 vm.local.psd1
notepad.exe vm.local.psd1
```

填写虚拟机用户名、地址、SSH 密钥路径以及本机转发端口。自动开机需要填写 VMware Workstation 的 `.vmx` 完整路径。若留空，先手动启动虚拟机。请勿提交本地配置、密码或私钥。

### 3. 构建和部署

```powershell
.\start.cmd -Rebuild
```

脚本执行前端构建和 Maven 测试，再将 JAR 与启动脚本上传到虚拟机的 `~/smart-agriculture/`。运行时优先使用 `~/smart-agriculture/runtime/bin/java`，也可使用系统 Java。首次成功启动后，Windows 端会从虚拟机复制管理员初始密码到本机。后续启动可复用已部署版本。

### 测试与排查

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\mvnw.cmd clean package
```

本地测试使用 H2 内存库和模拟客户端，无需连接虚拟机。正常演示请使用启动脚本，它会注入 MySQL 连接、Nacos 配置和初始管理员密码。需要手工查看运行情况时，在虚拟机执行以下命令。

```bash
cd ~/smart-agriculture
bash farm.sh status
curl -fsS http://127.0.0.1:8080/ready
tail -n 30 logs/monitor-service.log
```

若启动失败，先核对虚拟机网络、SSH 密钥和两个中间件的运行状态，再查看虚拟机的 `logs/` 和 Windows 的 `.run/tunnel.log`。本机 8080 被占用时，可改 `vm.local.psd1` 的 `LocalPort`。更新代码后需重新构建。重启用户服务后请重新登录。

## 课程范围

这是单虚拟机的模拟系统。传感器每五分钟模拟采集，网页每三十秒刷新。前四个地块会补充近一天的演示曲线。温度高于上限、土壤湿度低于下限时报警，空气湿度仅展示。水泵、风扇的效果是一次模拟复测，补光灯只记录开关。系统没有接入硬件或真实农田。会话在内存中保留八小时，停用账号会撤销会话。请保留本地 SSH 访问方式，不要把课程服务直接暴露到公网。
