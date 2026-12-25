import { useState } from 'react'
import { Droplet, Fan, Lightbulb } from 'lucide-react'
import { request } from './api'
import { useList } from './useList'

export const devices = {
  PUMP: { name: '灌溉水泵', icon: Droplet },
  FAN: { name: '通风风扇', icon: Fan },
  LIGHT: { name: '补光灯', icon: Lightbulb },
}

function DeviceLogs({ fieldId, updated }) {
  const [kind, setKind] = useState('')
  const { rows, loading, error } = useList('/devices/logs?fieldId=' + fieldId, updated)
  const filtered = rows.filter(row => !kind || row.kind === kind)
  return <section className="panel manage logs">
    <div className="panelHead">
      <h2>操作记录</h2>
      <select aria-label="设备筛选" value={kind} onChange={e => setKind(e.target.value)}>
        <option value="">全部设备</option>
        {Object.entries(devices).map(([key, item]) => <option value={key} key={key}>{item.name}</option>)}
      </select>
    </div>
    <div className="tableScroll">
      <table>
        <thead><tr>{['操作时间','设备名称','操作','操作人','模拟反馈'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{filtered.map(log => <tr key={log.id}>
          <td>{new Date(log.operatedAt).toLocaleString('zh-CN', { hour12: false })}</td>
          <td>{devices[log.kind].name}</td><td>{log.running ? '开启' : '关闭'}</td>
          <td>{log.operator}</td><td>{log.feedback}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {!filtered.length && <div className="empty">{error || (loading ? '读取中…' : '该地块暂无对应的设备操作记录')}</div>}
  </section>
}

export default function Devices({ fields, fieldId, select, updated, latest, alerts, canWork, saved, open }) {
  const [busy, setBusy] = useState(null)
  const [message, setMessage] = useState('')
  const { rows, error, loading } = useList('/devices', updated)
  const items = rows.filter(d => d.fieldId === fieldId)
  const reading = latest.get(fieldId)
  const pending = alerts.filter(a => a.fieldId === fieldId && !a.resolvedAt)
  async function toggle(item) {
    setBusy(item.id)
    setMessage('')
    try {
      const result = await request('/devices/' + item.id + '/state', 'PUT', { running: !item.running })
      saved(result.feedback)
    } catch (err) {
      setMessage(err.message)
    } finally { setBusy(null) }
  }
  if (!fieldId) return <div className="panel empty">请先添加地块</div>
  return <div className="dashboard devicePage">
    <section className="panel machinery">
      <div className="panelHead">
        <select aria-label="控制地块" value={fieldId} onChange={e => {
          select(Number(e.target.value)); setMessage('')
        }}>
          {fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <div className="readouts">
          <span>空气温度 <b>{reading ? reading.temperature + ' °C' : '—'}</b></span>
          <span>空气湿度 <b>{reading ? reading.humidity + '%' : '—'}</b></span>
          <span>土壤湿度 <b>{reading ? reading.soil + '%' : '—'}</b></span>
        </div>
      </div>
      {(message || error) && <p className="error" role="alert">{message || error}</p>}
      <div className="machines">
        {Object.entries(devices).map(([kind, { name, icon: Icon }]) => {
          const item = items.find(d => d.kind === kind)
          if (!item) return null
          return <div className="machine" key={kind}>
            <div className={'deviceIcon ' + kind}><Icon/></div>
            <div><h2>{name}</h2>
              <span className="state"><i className={item.running ? 'dot' : 'dot gray'}/>{item.running ? '运行中' : '已关闭'}</span>
            </div>
            {canWork && <button className={item.running ? 'primary' : ''} disabled={busy !== null}
              onClick={() => toggle(item)}>{busy === item.id ? '执行中' : item.running ? '关闭' : '开启'}</button>}
          </div>
        })}
        {!items.length && !error && <div className="empty">{loading ? '读取中…' : '当前地块尚未添加设备'}</div>}
      </div>
      {canWork && pending.map(alert => <div className="followUp" key={alert.id}>
        <span><i className="dot amber"/>{alert.metric === 'soil' ? '土壤湿度过低' : '空气温度过高'} · 待处理</span>
        <button className="link" onClick={() => open({ type: 'resolve', alert })}>填写处理记录</button>
      </div>)}
    </section>
    <DeviceLogs fieldId={fieldId} updated={updated}/>
  </div>
}
