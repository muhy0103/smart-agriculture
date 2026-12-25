# 青禾农场 · 智慧农业微服务系统

面向课程答辩的温室管理项目。管理员可以管理地块、查看环境曲线、模拟传感器上报，并为超温或缺水预警填写处理记录。项目使用模拟数据，不需要传感器硬件。

## 运行架构

三个 Spring Boot 进程都运行在同一台 **VMware Linux 虚拟机**，前端编译后随网关发布。Windows 负责构建、启动脚本和浏览器访问，演示时无需单独运行 Node 开发服务器。

```mermaid
flowchart LR
    UI["Windows 浏览器<br/>127.0.0.1:8080"]
    subgraph VM["VMware · CentOS 7"]
        G["Spring Cloud Gateway<br/>8080 · 网页与路由"]
        F["地块服务<br/>8081"]
        M["监测预警服务<br/>8082"]
        F --> A[("farm.mv.db")]
        M --> B[("monitor.mv.db")]
        G -->|/api/fields| F
        G -->|/api/readings 和 /api/alerts| M
        M -->|HTTP 查询地块阈值| F
    end
    UI -->|SSH 本地端口转发| G
```

| 模块 | 职责 | 主要技术 |
| --- | --- | --- |
| `frontend` | 农场总览、趋势图、地块表单、预警处理 | React、Vite、ECharts |
| `gateway` | 提供网页，按路径将 API 请求转发给业务服务 | Spring Cloud Gateway Web MVC |
| `farm-service` | 管理地块、作物、面积和预警阈值 | Spring Boot、MyBatis-Plus、H2 |
| `monitor-service` | 定时采样、手动上报、预警判定与处理 | Spring Boot、RestClient、MyBatis-Plus、H2 |

## 日常演示

已配置过虚拟机和部署文件的电脑可以直接使用三个入口。

| 操作 | Windows 入口 |
| --- | --- |
| 启动虚拟机和项目，打开 [农场总览](http://127.0.0.1:8080/) | 双击 `start.cmd` |
| 查看虚拟化类型、系统版本和三个 Java 进程 | 双击 `status.cmd` |
| 停止三个服务和本地 SSH 转发，保留虚拟机及数据 | 双击 `stop.cmd` |
| 改过源码，重新构建、测试、上传并启动 | 在项目目录运行 `.\start.cmd -Rebuild` |

浏览器地址里的 127.0.0.1 是 SSH 转发入口。网关、业务服务和两个数据库文件都在虚拟机内。打开 [答辩演示与问题准备](docs/demo.md) 可按三分钟流程操作。

## 在另一台电脑上首次部署

1. Windows 安装 JDK 17 或 21、Node.js 22.12 以上版本、Git、OpenSSH 客户端。项目包含 Maven Wrapper，首次构建需联网。
2. 准备能通过 SSH 登录的 Linux 虚拟机，安装 Java 17 或以上版本、Bash、curl 和 procps。可以使用普通用户。虚拟机内需空出 8080、8081、8082，Windows 只需空出本地转发端口。已在 VMware Workstation 和 CentOS 7 x86_64 上验证。
3. 在 Windows 用自己的 SSH 密钥登录一次，核对主机指纹并确认免密登录可用。可用 `ssh -i 密钥文件路径 用户名@虚拟机IP "java -version"` 验证。虚拟机无法安装系统 Java 时，也可以把 Linux JRE 17 解压到 `~/smart-agriculture/runtime/`，脚本优先使用该目录的 `bin/java`。
4. 在项目根目录执行以下命令。

```powershell
Copy-Item vm.example.psd1 vm.local.psd1
notepad.exe vm.local.psd1
```

填写 `User`、`Address`、`Identity` 和 `LocalPort`。需要自动开机时，把 `Vmx` 设为本机的 .vmx 文件完整路径。若留空，请先手动启动 Linux 虚拟机。配置文件只保留在本机，勿提交私钥或密码。

5. 保存后执行 `.\start.cmd -Rebuild`。脚本运行 npm 构建和 Maven 测试，再通过 SCP 上传三个 JAR，依次启动地块服务、监测服务和网关。启动成功后浏览器自动打开。之后直接双击 `start.cmd` 即可复用虚拟机内已部署的版本。

### 手动部署或排查

在源码根目录构建。Linux/macOS 可将 `.\mvnw.cmd` 换成 `./mvnw`。

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\mvnw.cmd clean package
```

把三个模块 `target` 中的 `farm-service.jar`、`monitor-service.jar`、`gateway.jar` 和 `scripts/farm.sh` 放入虚拟机的 `~/smart-agriculture` 目录。在虚拟机中运行以下命令。

```bash
cd ~/smart-agriculture
bash farm.sh start
bash farm.sh status
curl -fsS http://127.0.0.1:8080/api/fields
```

在 Windows 另开终端运行 `ssh -N -L 127.0.0.1:8080:127.0.0.1:8080 用户名@虚拟机IP` 即可访问。手动停止用 `bash farm.sh stop`。服务只监听虚拟机回环地址，不需要向局域网开放业务端口。

- 登录失败时，检查 `vm.local.psd1` 中的 IP、用户名、密钥路径和 VMware NAT 网络。主机指纹变化时先核实虚拟机身份。
- 页面打不开时，先看 `status.cmd`，再检查 Windows 的 `.run/tunnel.log` 和虚拟机的 `~/smart-agriculture/logs/`。若本机 8080 已被占用，可改 `LocalPort`，虚拟机端口保持不变。
- 运行数据存放在虚拟机 `~/smart-agriculture/data/`。重启或重新部署会保留原数据。备份时先停止服务，再复制两个 .mv.db 文件。

## 业务规则与测试

首次部署初始化四个地块和模拟曲线。系统每五分钟模拟采集一次，页面每三十秒刷新，也可以手动上报。重启时会为四个示例地块补充最近一天内缺失的模拟采样。阈值用于课程演示，实际种植应另行校准。

- 温度高于上限、土壤湿度低于下限时分别报警，等于阈值时不报警。空气湿度仅用于展示。
- 相同地块、相同指标的未处理预警最多一条。所有采样仍保留。处理只写入备注和时间，复测需要再次上报。
- 归档后不再采集，已产生的预警仍按触发时的地块名称、读数和阈值展示。

运行 `.\mvnw.cmd test` 可执行后端测试，测试使用内存数据库，与虚拟机演示数据隔离。接口和表结构见 [接口说明](docs/api.md)。

本项目适合单机课程演示，采用静态路由和本地文件存储，没有用户权限系统、真实硬件接入或多节点高可用配置。请保留本地访问方式。
