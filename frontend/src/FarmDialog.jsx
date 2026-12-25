import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { request, metrics, dateTime } from './api'
import { useList } from './useList'
import { devices } from './Devices'
import { stages } from './Records'

const titles = { add: '新增地块', edit: '编辑地块', archive: '归档地块', report: '模拟上报', resolve: '处理预警', plant: '新增种植记录', device: '添加设备' }
const submitText = { add: '保存地块', edit: '保存修改', archive: '确认归档', report: '确认上报', resolve: '确认处理', plant: '保存记录', device: '确认添加' }

function NumberInput({ label, name, value, min = 0, max = 100, step = 1 }) {
  return <label>{label}
    <input type="number" name={name} min={min} max={max} step={step} required defaultValue={value}/>
  </label>
}

function FieldForm({ field }) {
  return <>
    <label>地块名称<input name="name" required maxLength={24} placeholder="例如 5号育苗棚" defaultValue={field?.name}/></label>
    <div className="formRow">
      <label>种植作物<input name="crop" required maxLength={20} placeholder="例如 番茄" defaultValue={field?.crop}/></label>
      <NumberInput name="area" label="种植面积 (亩)" min={0.01} max={999999.99} step={0.01} value={field?.area}/>
    </div>
    <div className="formRow">
      <NumberInput name="maxTemp" label="温度上限 (°C)" max={60} value={field?.maxTemp ?? 35}/>
      <NumberInput name="minSoil" label="土壤湿度下限 (%)" value={field?.minSoil ?? 30}/>
    </div>
    <p className="hint">新阈值从下一次上报起生效。温度高于上限或土壤湿度低于下限时产生预警。</p>
  </>
}

function ReportForm({ fields, latest, selected }) {
  const [id, setId] = useState(selected)
  const field = fields.find(f => f.id === id)
  const reading = latest.get(id)
  return <>
    <label>上报地块
      <select name="fieldId" value={id} onChange={e => setId(Number(e.target.value))} required>
        {fields.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
      </select>
    </label>
    {field && <p className="hint">温度上限 {field.maxTemp} °C，土壤湿度下限 {field.minSoil}%。上报后自动检查预警。</p>}
    <div className="formRow three" key={id}>
      <NumberInput name="temperature" label="空气温度 (°C)" min={-40} max={80} step={0.1} value={reading?.temperature ?? 25}/>
      <NumberInput name="humidity" label="空气湿度 (%)" step={0.1} value={reading?.humidity ?? 70}/>
      <NumberInput name="soil" label="土壤湿度 (%)" step={0.1} value={reading?.soil ?? 45}/>
    </div>
  </>
}

function ExtraForm({ type, fields, selected }) {
  const [id, setId] = useState(selected)
  const { rows, loading, error } = useList(type === 'device' ? '/devices' : null)
  const available = Object.entries(devices).filter(([kind]) =>
    !rows.some(item => item.fieldId === id && item.kind === kind))
  const now = new Date()
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  return <>
    <label>所属地块<select required name="fieldId" value={id} onChange={e => setId(Number(e.target.value))}>
      {fields.map(f => <option key={f.id} value={f.id}>{f.name} · {f.crop}</option>)}
    </select></label>
    {type === 'device' ? <>
      <label>设备类型<select name="kind" key={id} required defaultValue="">
        <option value="" disabled>{loading ? '正在读取…' : available.length ? '请选择设备' : '该地块已配齐全部设备'}</option>
        {available.map(([key, d]) => <option key={key} value={key}>{d.name}</option>)}
      </select></label>
      <p className="hint">{error || '每块地可各添加一台水泵、风扇和补光灯。设备仅用于模拟控制。'}</p>
    </> : <>
      <div className="formRow">
        <label>作业类型<select name="stage">{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>
        <label>作业日期<input name="workDate" type="date" max={today} defaultValue={today} required/></label>
      </div>
      <label>作业备注<textarea name="note" rows={4} maxLength={200} required placeholder="记录本次作业的具体内容"/></label>
    </>}
  </>
}

function ResolveForm({ alert, latest, fields, control }) {
  const metric = metrics[alert.metric]
  const reading = latest.get(alert.fieldId)
  const active = fields.some(f => f.id === alert.fieldId)
  return <>
    <div className="detail">
      <strong>{alert.fieldName} · {metric.name}</strong>
      <div>触发读数 {alert.measured}{metric.unit}，{metric.limit} {alert.thresholdValue}{metric.unit}</div>
      <div>{dateTime(alert.createdAt)}</div>
      {active && reading && <div>最新读数 {reading[alert.metric]}{metric.unit}</div>}
      {active && location.hash !== '#devices' && <button type="button" className="link"
        onClick={() => control(alert.fieldId)}>前往设备控制</button>}
    </div>
    <label>处理备注
      <textarea name="note" required maxLength={200} rows={4}
        placeholder={alert.metric === 'soil' ? '例如 已完成滴灌，稍后复测土壤湿度' : '例如 已开启通风，稍后复测温度'}/>
    </label>
    <p className="hint">处理记录不会改变传感器读数。</p>
  </>
}

export default function FarmDialog({ type, field, alert, fields, latest, selected, close, saved, control }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (saving) return
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    for (const key of Object.keys(values)) {
      if (!values[key].trim()) {
        setError('请填写完整内容，不能只输入空格')
        return
      }
      values[key] = form.elements.namedItem(key).type === 'number' || key === 'fieldId'
        ? Number(values[key]) : values[key].trim()
    }
    setSaving(true)
    setError('')
    try {
      if (type === 'plant' || type === 'device') {
        await request(type === 'plant' ? '/plantings' : '/devices', 'POST', values)
        saved(type === 'plant' ? '已保存种植记录' : '已添加设备', values.fieldId)
      } else if (type === 'report') {
        const reading = await request('/readings', 'POST', values)
        saved(reading.checkedAlert ? '上报成功，已检查预警' : '已保存读数，等待预警检查', values.fieldId)
      } else if (type === 'resolve') {
        await request('/alerts/' + alert.id + '/resolve', 'PATCH', values)
        saved('预警已处理')
      } else if (type === 'archive') {
        await request('/fields/' + field.id, 'DELETE')
        saved('地块已归档')
      } else {
        await request(field ? '/fields/' + field.id : '/fields', field ? 'PUT' : 'POST', values)
        saved('地块已保存')
      }
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return <dialog ref={dialog} aria-labelledby="dialogTitle" onCancel={e => saving ? e.preventDefault() : close()}>
    <form onSubmit={submit}>
      <div className="panelHead">
        <h2 id="dialogTitle">{titles[type]}</h2>
        <button type="button" className="close" disabled={saving} onClick={close} aria-label="关闭"><X/></button>
      </div>
      {(type === 'add' || type === 'edit') && <FieldForm field={field}/>}
      {type === 'archive' && <p className="hint">确认归档“{field.name}”？归档后将停止采集，并从地块列表移除。已有预警和历史采样会保留，此操作无法在页面撤销。</p>}
      {type === 'report' && <ReportForm fields={fields} latest={latest} selected={selected}/>}
      {(type === 'plant' || type === 'device') && <ExtraForm type={type} fields={fields} selected={selected}/>}
      {type === 'resolve' && <ResolveForm alert={alert} latest={latest} fields={fields} control={control}/>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" disabled={saving} onClick={close}>取消</button>
        <button className={'primary' + (type === 'archive' ? ' destructive' : '')} disabled={saving}>
          {saving ? '提交中…' : submitText[type]}
        </button>
      </div>
    </form>
  </dialog>
}
