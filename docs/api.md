# 接口与数据表

网关入口为 `http://127.0.0.1:8080`。写请求使用 `application/json`。除登录、注册和就绪检查外，API 请求均携带 `Authorization: Bearer <登录返回的 token>`。会话有效期八小时，用户服务重启后需重新登录。时间戳为 Unix 毫秒，作业日期使用 `YYYY-MM-DD`。

## 对外接口

| 方法 | 地址 | 权限与用途 |
| --- | --- | --- |
| GET | `/ready` | 网关就绪检查 |
| POST | `/api/auth/register` | 注册观察员，提交 username、displayName、password |
| POST | `/api/auth/login` | 提交 username、password，返回 token 与 user |
| GET / POST | `/api/auth/me` / `/api/auth/logout` | 当前用户 / 注销 |
| GET / PUT | `/api/users` / `/api/users/{id}` | 管理员查看成员或修改 role、enabled |
| GET | `/api/fields`、`/api/fields/{id}` | 查询活动地块及详情 |
| POST | `/api/fields` | 管理员新增地块 |
| PUT / DELETE | `/api/fields/{id}` | 管理员修改或归档，运行中的设备需要先关闭 |
| GET / POST | `/api/plantings` | 查询种植记录，操作员及以上可新增 |
| GET | `/api/readings/latest` | 各地块最后一次采样 |
| GET | `/api/readings?fieldId=2&hours=24` | 近 1 至 168 小时的升序采样 |
| POST | `/api/readings` | 操作员及以上上报读数，返回 checkedAlert 表示检查是否完成 |
| GET | `/api/alerts` | 按时间倒序返回预警和处理记录 |
| PATCH | `/api/alerts/{id}/resolve` | 操作员及以上填写 note，成功返回 204 |
| GET / POST | `/api/devices` | 查询设备，管理员可添加设备 |
| PUT | `/api/devices/{id}/state` | 操作员及以上提交 running 布尔值 |
| GET | `/api/devices/logs?fieldId=2` | 对应地块最近 100 条设备操作记录 |

## 请求体示例

下表每行是一个独立的 JSON 请求体。示例中的编号应根据接口查询结果替换。

| 场景 | JSON |
| --- | --- |
| 创建地块 | `{"name":"育苗棚","crop":"辣椒","area":3.5,"minSoil":35,"maxTemp":33}` |
| 种植记录 | `{"fieldId":2,"workDate":"2026-12-20","stage":"巡检","note":"检查滴灌管道"}` |
| 模拟采样 | `{"fieldId":2,"temperature":25,"humidity":70,"soil":20}` |
| 处理预警 | `{"note":"已灌溉，复测土壤湿度 43%"}` |
| 添加水泵 | `{"fieldId":2,"kind":"PUMP"}` |
| 开启设备 | `{"running":true}` |
| 授予操作权限 | `{"role":"OPERATOR","enabled":true}` |

用户名为 3 至 32 位字母、数字或下划线，密码为 8 至 64 位可见 ASCII 字符，不含空格。注册时不能指定管理员身份。作业类型支持播种、移栽、施肥、灌溉、巡检、采收，日期不能晚于当天。每块地可分别配置一台水泵（PUMP）、风扇（FAN）、补光灯（LIGHT）。

面积单位为亩，最多两位小数。温度上限为 0 至 60 的整数，土壤湿度下限为 0 至 100 的整数。采样温度范围为 −40 至 80 °C，两项湿度均为 0 至 100%。常见错误有输入不合法（400）、未登录（401）、无权操作（403）、未找到地块（404）、重复提交或状态冲突（409）、依赖服务不可用（503）。

## 内部调用

| 发起方 | 目标和接口 | 用途 |
| --- | --- | --- |
| 网关 | 用户服务 `GET /api/auth/me` | 校验会话与角色 |
| 监测、设备 | 地块服务 `GET /api/fields/{id}` | 查询地块和阈值 |
| 地块 | 设备服务 `GET /internal/devices/running?fieldId=2` | 归档前检查设备状态 |
| 监测 | 预警服务 `POST /internal/check` | 根据本次读数与阈值快照检查异常 |
| 设备 | 监测服务 `POST /internal/adjust` | 模拟开泵或通风后的一次复测 |

网关不公开 `/internal` 路径。服务均绑定在同一台虚拟机的回环地址，只适用于受信任的课堂环境。

## 数据所有权

| MySQL 库 | 数据表 | 数据含义 |
| --- | --- | --- |
| qinghe_user | farm_user | 用户名、显示名称、BCrypt 密码散列、角色与启用状态 |
| qinghe_farm | farm_field、planting | 地块、当前作物、阈值及农事记录快照 |
| qinghe_monitor | reading | 环境采样、采集时阈值及待补发标记 |
| qinghe_alert | alert、processed_reading | 异常快照、处理结果及已检查的采样编号 |
| qinghe_device | device、device_log | 地块内唯一设备类型、开关状态与操作日志 |

建表脚本位于各业务服务的 `src/main/resources/schema.sql`。业务服务不跨库读写。设备控制与传感器复测之间没有分布式事务，超时后应先刷新核对读数和设备状态。
