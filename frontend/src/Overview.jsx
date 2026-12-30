import { useState } from 'react'
import { Bell, ChevronRight, CircleCheck, Droplet, Layers, Server, SquareDashed, Thermometer, Warehouse } from 'lucide-react'
import { areaText, metrics, dateTime, time } from './api'
import Trend from './Trend'
import { useList } from './useList'

function FarmSummary({ fields, count, updated }) {
  const { rows: devices, loading, error } = useList('/devices', updated)
  const ids = new Set(fields.map(f => f.id))
  const area = fields.reduce((sum, field) => sum + field.area, 0)
  const summaries = [
    ['种植地块', fields.length, '块', Layers, 'fields'],
    ['种植面积', areaText(area), '亩', SquareDashed, 'area'],
    ['设备总数', devices.filter(d => ids.has(d.fieldId)).length, '台', Server, 'devices'],
    ['待处理预警', count, '条', Bell, 'alerts'],
  ]
  return <dl className="farm">
    {summaries.map(([name, value, unit, Icon, type]) =>
      <div className={'panel metric ' + type} key={type}>
        <dt>{name}<span className="metricIcon" aria-hidden="true"><Icon/></span></dt>
        <dd>{type === 'devices' && (error || loading)
          ? <small title={error}>{error ? '暂不可用' : '读取中…'}</small>
          : <>{value} <small>{unit}</small></>}</dd>
      </div>)}
  </dl>
}

function AlertList({ pending, alerts, open, canWork }) {
  const recent = (pending.length ? pending : alerts).slice(0, 3)
  return <section className="panel alerts">
    <div className="panelHead">
      <h2>{pending.length ? '待处理预警' : '近期预警'}
        {pending.length > 0 && <span className="count">{pending.length}</span>}
      </h2>
      <a className="link" href="#alerts">查看全部<ChevronRight/></a>
    </div>
    {recent.map(alert => {
      const Icon = alert.metric === 'soil' ? Droplet : Thermometer
      const date = new Date(alert.createdAt)
      return <div className="warning" key={alert.id}>
        <div className={'symbol ' + alert.metric}><Icon/></div>
        <div className="warningText">
          <strong>{metrics[alert.metric].name}</strong>
          <div>
            <span title={alert.fieldName}>{alert.fieldName}</span>
            {alert.resolvedAt
              ? <time title={dateTime(alert.createdAt)}>{date.getMonth() + 1}/{date.getDate()} {time(alert.createdAt)}</time>
              : <span>{alert.measured}{metrics[alert.metric].unit}</span>}
          </div>
        </div>
        {alert.resolvedAt ? <span className="resolved" title={alert.note}>已处理</span>
          : canWork ? <button onClick={() => open({ type: 'resolve', alert })}>处理</button>
          : <span className="unresolved">待处理</span>}
      </div>
    })}
    {!recent.length && <div className="empty"><CircleCheck/>暂无预警记录</div>}
  </section>
}

function FieldStatus({ fields, latest, pending }) {
  const waiting = new Set(pending.map(a => a.fieldId))
  return <section className="panel status">
    <div className="panelHead">
      <h2>地块实况</h2>
      <a href="#fields" className="link">管理地块<ChevronRight/></a>
    </div>
    <div className="tableScroll">
      <table>
        <thead><tr>{['地块名称','作物','面积','空气温度','空气湿度','土壤湿度','状态'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {fields.map(f => {
            const r = latest.get(f.id)
            const pending = waiting.has(f.id)
            const abnormal = r && (r.temperature > f.maxTemp || r.soil < f.minSoil)
            return <tr key={f.id} title={r ? '上报时间 ' + dateTime(r.recordedAt) : undefined}>
              <td><span className="fieldName"><Warehouse/>{f.name}</span></td><td>{f.crop}</td><td>{areaText(f.area)} 亩</td>
              <td data-label="空气温度">{r ? r.temperature.toFixed(1) + ' °C' : '—'}</td>
              <td data-label="空气湿度">{r ? r.humidity + '%' : '—'}</td>
              <td data-label="土壤湿度">{r ? r.soil + '%' : '—'}</td>
              <td><span className="state">
                <i className={'dot' + (pending || abnormal ? ' amber' : !r ? ' gray' : '')}/>
                {pending ? '预警 (待处理)' : !r ? '待采集' : abnormal ? '读数异常' : '正常'}
              </span></td>
            </tr>
          })}
        </tbody>
      </table>
    </div>
    {!fields.length && <div className="empty">暂无地块，请先在地块管理中添加</div>}
  </section>
}

export default function Overview({ fields, pending, alerts, latest, updated, fieldId, select, open, canWork }) {
  const [hours, setHours] = useState(24)
  return <div className="dashboard">
    <FarmSummary fields={fields} count={pending.length} updated={updated}/>
    <div className="columns">
      <section className="panel trend">
        <div className="panelHead">
          <h2>环境趋势</h2>
          <div className="filters">
            <select aria-label="趋势地块" value={fieldId || ''} disabled={!fieldId} onChange={e => select(Number(e.target.value))}>
              {!fields.length && <option value="">暂无地块</option>}
              {fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <select aria-label="时间范围" value={hours} onChange={e => setHours(Number(e.target.value))}>
              {[6,12,24,72,168].map(n => <option key={n} value={n}>近{n <= 24 ? n + '小时' : n / 24 + '天'}</option>)}
            </select>
          </div>
        </div>
        <Trend key={fieldId + '-' + hours} fieldId={fieldId} hours={hours} updated={updated}/>
      </section>
      <AlertList alerts={alerts} pending={pending} open={open} canWork={canWork}/>
    </div>
    <FieldStatus fields={fields} latest={latest} pending={pending}/>
  </div>
}
