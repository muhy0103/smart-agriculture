import { useState } from 'react'
import { Search } from 'lucide-react'
import { areaText, dateTime, metrics } from './api'

export function SearchBox({ query, onChange, placeholder }) {
  return <label className="search">
    <Search size={18}/>
    <input type="search" aria-label={placeholder} value={query} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>
  </label>
}

export function Fields({ fields, open, admin }) {
  const [query, setQuery] = useState('')
  const rows = fields.filter(f => (f.name + f.crop).includes(query.trim()))
  return <section className="panel manage records">
    <div className="panelHead">
      <h2>种植地块 <span className="count">{rows.length}</span></h2>
      <SearchBox query={query} onChange={setQuery} placeholder="搜索地块或作物"/>
    </div>
    <div className="tableScroll">
      <table>
        <thead><tr>{['地块名称','作物','种植面积','温度上限','土壤湿度下限',...(admin ? ['操作'] : [])].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(field => <tr key={field.id}>
            <td>{field.name}</td><td data-label="作物">{field.crop}</td><td data-label="种植面积">{areaText(field.area)} 亩</td>
            <td data-label="温度上限">{field.maxTemp} °C</td><td data-label="土壤湿度下限">{field.minSoil}%</td>
            {admin && <td className="full"><div className="cellActions">
              <button className="link" onClick={() => open({ type: 'edit', field })}>编辑</button>
              <button className="link danger" onClick={() => open({ type: 'archive', field })}>归档</button>
            </div></td>}
          </tr>)}
        </tbody>
      </table>
    </div>
    {!rows.length && <div className="empty">{query ? '没有匹配的地块' : '点击“新增地块”开始管理'}</div>}
  </section>
}

export function Alerts({ alerts, open, canWork }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('全部')
  const rows = alerts.filter(a =>
    (filter === '全部' || (a.resolvedAt ? '已处理' : '待处理') === filter) &&
    (a.fieldName + metrics[a.metric].name + (a.note || '')).includes(query.trim()))
  return <section className="panel manage records">
    <div className="panelHead">
      <div className="switch">
        {['全部','待处理','已处理'].map(f =>
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      <SearchBox query={query} onChange={setQuery} placeholder="搜索地块、预警或备注"/>
    </div>
    <div className="tableScroll">
      <table>
        <thead><tr>{['地块名称','预警类型','触发读数','预警阈值','预警时间','状态','处理记录'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(alert => {
            const metric = metrics[alert.metric]
            return <tr key={alert.id}>
              <td>{alert.fieldName}</td><td data-label="预警类型">{metric.name}</td><td data-label="触发读数">{alert.measured}{metric.unit}</td>
              <td data-label="预警阈值">{metric.limit} {alert.thresholdValue}{metric.unit}</td>
              <td data-label="预警时间">{dateTime(alert.createdAt)}</td>
              <td data-label="状态"><span className="state"><i className={alert.resolvedAt ? 'dot' : 'dot amber'}/>{alert.resolvedAt ? '已处理' : '待处理'}</span></td>
              <td className="full" data-label="处理记录">{alert.resolvedAt
                ? <div className="note">{alert.note}<small>{alert.resolvedBy && alert.resolvedBy + ' · '}{dateTime(alert.resolvedAt)}</small></div>
                : canWork ? <button className="link" onClick={() => open({ type: 'resolve', alert })}>处理</button> : '—'}</td>
            </tr>
          })}
        </tbody>
      </table>
    </div>
    {!rows.length && <div className="empty">暂无符合条件的预警</div>}
  </section>
}
