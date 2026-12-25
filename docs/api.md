# 接口与数据表

统一入口为 `http://127.0.0.1:8080`。写入请求使用 `application/json`。时间戳采用 Unix 毫秒，网页根据浏览器本地时间显示。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/ready` | 网关是否准备好接收请求 |
| GET | `/api/fields` | 未归档地块列表 |
| GET | `/api/fields/{id}` | 地块详情和阈值 |
| POST | `/api/fields` | 新增地块，成功返回 201 |
| PUT | `/api/fields/{id}` | 修改地块，使用完整表单 |
| DELETE | `/api/fields/{id}` | 逻辑归档，成功返回 204 |
| GET | `/api/readings/latest` | 每个有采样的地块最后一条记录，页面按活动地块显示 |
| GET | `/api/readings?fieldId=1&hours=24` | 按时间升序读取最近 1 至 168 小时的趋势 |
| POST | `/api/readings` | 模拟一次上报，成功返回 201 |
| GET | `/api/alerts` | 按触发时间倒序获取预警，前端可筛选状态和搜索 |
| PATCH | `/api/alerts/{id}/resolve` | 写入处理备注和处理时间，成功返回 204 |

### 地块表单

```json
{"name":"5号育苗棚","crop":"辣椒","area":3.5,"minSoil":35,"maxTemp":32}
```

面积单位为亩，必须大于零，最多两位小数。温度上限为 0 至 60 的整数，土壤湿度下限为 0 至 100 的整数。活动地块名称唯一。

### 模拟上报

```json
{"fieldId":2,"temperature":25,"humidity":70,"soil":20}
```

空气温度范围为 −40 到 80 °C，两项湿度范围均为 0 到 100%。地块编号应取自地块列表。

### 预警处理

```json
{"note":"已完成滴灌，复测土壤湿度为 45%"}
```

备注需填写 1 至 200 个字符。常见错误包括参数不合法（400）、地块不存在或已归档（404）、名称冲突或重复处理（409）、监测服务无法调用地块服务（503）。

## 数据表

| 数据库 | 表名 | 主要字段与用途 |
| --- | --- | --- |
| farm | farm_field | id、name、crop、area、min_soil、max_temp、archived。活动名称使用唯一约束 |
| monitor | reading | id、field_id、temperature、humidity、soil、recorded_at。地块和时间组成联合索引 |
| monitor | alert | field_id、field_name、metric、measured、threshold_value、created_at、resolved_at、note。未处理时 open_slot 为 1，处理后为空 |

两个库以地块编号建立业务关联，各服务独立维护自己的表。预警保留触发时的地块名和阈值快照。建表和初始化脚本在各服务的 `src/main/resources/schema.sql`。
