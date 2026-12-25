import { useState } from 'react'
import { ChevronRight, CircleCheck, Sprout, Thermometer } from 'lucide-react'
import { areaText, metrics, dateTime, time } from './api'
import Trend from './Trend'

function FarmSummary({ fields, count }) {
  const area = fields.reduce((sum, field) => sum + field.area, 0)
  return <section className="farm">
    <h2>青禾种植基地</h2>
    <dl>
      <div><dt>种植地块</dt><dd>{fields.length} <small>块</small></dd></div>
      <div><dt>种植面积</dt><dd>{areaText(area)} <small>亩</small></dd></div>
      <div><dt>待处理预警</dt><dd>{count} <small>条</small></dd></div>
    </dl>
  </section>
}

function AlertList({ pending, open, canWork }) {
  return <section className="panel alerts">
    <div className="panelHead">
      <h2>待处理预警 <span className="count">{pending.length}</span></h2>
      <a className="link" href="#alerts">查看全部<ChevronRight/></a>
    </div>
    {pending.slice(0, 2).map(alert => {
      const Icon = alert.metric === 'soil' ? Sprout : Thermometer
      return <div className="warning" key={alert.id}>
        <div className={'symbol ' + alert.metric}><Icon/></div>
        <div className="warningText">
          <strong>{metrics[alert.metric].name}</strong>
          <div title={alert.fieldName}>{alert.fieldName} · {alert.measured}{metrics[alert.metric].unit}</div>
        </div>
        <time title={dateTime(alert.createdAt)}>{time(alert.createdAt)}</time>
        {canWork && <button onClick={() => open({ type: 'resolve', alert })}>处理</button>}
      </div>
    })}
    {!pending.length && <div className="empty"><CircleCheck/>暂无待处理预警</div>}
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
              <td>{f.name}</td><td>{f.crop}</td><td>{areaText(f.area)} 亩</td>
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

export default function Overview({ fields, pending, latest, updated, fieldId, select, open, canWork }) {
  const [hours, setHours] = useState(24)
  return <div className="dashboard">
    <FarmSummary fields={fields} count={pending.length}/>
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
      <AlertList pending={pending} open={open} canWork={canWork}/>
    </div>
    <FieldStatus fields={fields} latest={latest} pending={pending}/>
  </div>
}
