# 六人分工与代码入口

这是一份分工建议。每位成员可以认领一个模块，亲自运行并解释对应代码，再按实际贡献整理课程报告。

| 成员 | 模块 | 建议负责的内容 | 答辩时展示 |
| --- | --- | --- | --- |
| 1 | 用户与权限 | 注册、密码存储、会话、授权和停用 | 注册观察员，提升为操作员，验证按钮及接口权限 |
| 2 | 地块和农事 | 地块增改归档、作物、阈值、种植记录 | 创建地块和移栽记录，说明快照为何保留原作物 |
| 3 | 监测 | 定时采样、手动上报、趋势查询、失败补发 | 上报低湿度，比较近 6 小时和 24 小时曲线 |
| 4 | 预警 | 阈值判断、同类预警合并、处理与查询 | 连续上报两次异常，说明为什么只有一条待办 |
| 5 | 设备 | 添加设备、状态切换、模拟复测、操作日志 | 开泵、关泵、查看湿度变化，筛选操作记录 |
| 6 | 网关、前端集成与部署 | Nacos、路由、React 页面整合、构建、Docker 与 VMware | 展示服务清单、浏览器入口及网络请求 |

## 1. 用户与权限

- [AccountController](../user-service/src/main/java/cn/qinghe/user/AccountController.java) 管理用户与八小时会话。注册角色固定为观察员，停用会撤销现有会话。
- [AccessFilter](../gateway/src/main/java/cn/qinghe/gateway/AccessFilter.java) 在网关查询用户身份，检查角色和请求方法，覆盖外部传入的操作人。
- [Login.jsx](../frontend/src/Login.jsx) 与 [Records.jsx](../frontend/src/Records.jsx) 提供登录、注册和成员管理。
- [Layout.jsx](../frontend/src/Layout.jsx) 根据角色显示侧栏入口。可以对比管理员与观察员的菜单，再说明网关如何检查实际请求。
- 自测时分别尝试匿名查询、观察员上报、操作员控制设备和管理员授权。

## 2. 地块与种植记录

- [FieldController](../farm-service/src/main/java/cn/qinghe/farm/FieldController.java) 处理表单校验、名称冲突、逻辑归档和设备状态检查。
- [PlantingController](../farm-service/src/main/java/cn/qinghe/farm/PlantingController.java) 保存记录当日的地块名称、作物、作业类型和操作人。
- 对照 [地块表结构](../farm-service/src/main/resources/schema.sql) 讲解活动名称唯一约束和归档后保留历史的原因。

## 3. 环境监测

- [SensorSimulator](../monitor-service/src/main/java/cn/qinghe/monitor/SensorSimulator.java) 模拟昼夜变化并定时采样。
- [MonitoringService](../monitor-service/src/main/java/cn/qinghe/monitor/MonitoringService.java) 保存读数，调用预警服务，失败后重试。
- [Trend.jsx](../frontend/src/Trend.jsx) 通过地块和时间范围查询数据，渲染温湿度折线图。

## 4. 智能预警

- [AlertService](../alert-service/src/main/java/cn/qinghe/alert/AlertService.java) 用采样编号防止重试、重复上报造成的错误。
- [预警表结构](../alert-service/src/main/resources/schema.sql) 中的唯一约束保证同一地块、同一指标最多一条待办。
- [AlertController](../alert-service/src/main/java/cn/qinghe/alert/AlertController.java) 负责处理记录。课堂上可对比处理前后的触发读数、实时值和操作人。

## 5. 设备控制

- [DeviceController](../device-service/src/main/java/cn/qinghe/device/DeviceController.java) 锁定设备行，校验开关状态，更新设备和操作日志。
- [MonitorController](../monitor-service/src/main/java/cn/qinghe/monitor/MonitorController.java) 的 adjust 接口模拟一次灌溉或通风复测。
- [Devices.jsx](../frontend/src/Devices.jsx) 支持切换地块、操作设备、查看复测和填写预警处理结果。

## 6. 网关、界面与部署

- [路由配置](../gateway/src/main/resources/application.yml) 将请求交给 Nacos 发现的业务实例。
- [入口组件](../frontend/src/main.jsx) 负责登录态、页面切换、刷新和弹窗。[页面布局](../frontend/src/Layout.jsx) 提供侧栏和手机菜单，[农场总览](../frontend/src/Overview.jsx) 汇总地块、设备和预警数据。
- [Windows 启动脚本](../scripts/farm.ps1) 负责构建上传与 SSH 转发，[Linux 启动脚本](../scripts/farm.sh) 负责运行和停止六个服务。
- [容器编排](../containers/compose.yaml) 为全新环境准备 MySQL 与 Nacos。讲解时分别展示宿主机、虚拟机进程和容器的职责。
