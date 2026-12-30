import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCircle2, Plus, RefreshCw } from 'lucide-react'
import { getOverview, request } from './api'
import Overview from './Overview'
import { Fields, Alerts } from './Management'
import FarmDialog from './FarmDialog'
import Login from './Login'
import Devices from './Devices'
import { Plantings, Users } from './Records'
import Layout, { pages } from './Layout'
import { farmName } from './Brand'
import './style.css'
import './modules.css'

document.title = farmName + ' · 智慧农业管理系统'
const sections = { overview: '数据概览', fields: '地块档案', plantings: '农事作业', alerts: '环境预警', devices: '设备与日志', users: '成员权限' }
const actions = { overview: ['report', '模拟上报'], fields: ['add', '新增地块'], plantings: ['plant', '新增记录'],
  alerts: ['report', '模拟上报'], devices: ['device', '添加设备'] }
const currentPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

function Dashboard({ initialUser, logout }) {
  const [route, setRoute] = useState(currentPage)
  const [data, setData] = useState({ fields: [], alerts: [], latest: new Map(), user: initialUser })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [selected, setSelected] = useState(null)
  const [toast, setToast] = useState('')
  const lastRequest = useRef(0)

  const refresh = useCallback(async (manual = false) => {
    const id = ++lastRequest.current
    setBusy(true)
    try {
      const next = await getOverview()
      if (id !== lastRequest.current) return
      setData(next)
      setError('')
      if (manual) setToast('数据已刷新')
    } catch (err) {
      if (id === lastRequest.current) setError(err.message)
    } finally {
      if (id === lastRequest.current) setBusy(false)
    }
  }, [])

  useEffect(() => {
    function navigate() {
      setRoute(currentPage())
      setDialog(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    refresh()
    const timer = setInterval(() => { if (!document.hidden) refresh() }, 30000)
    return () => {
      window.removeEventListener('hashchange', navigate)
      clearInterval(timer)
    }
  }, [refresh])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  const { fields, latest, alerts, user, updated } = data
  const admin = user?.role === 'ADMIN'
  const canWork = admin || user?.role === 'OPERATOR'
  const page = route === 'users' && !admin ? 'overview' : route
  const action = actions[page]
  const canCreate = ['fields', 'devices'].includes(page) ? admin : canWork
  const pending = alerts.filter(a => !a.resolvedAt)
  const fieldId = fields.find(f => f.id === selected)?.id ?? fields[0]?.id

  function saved(message, reportedId) {
    if (reportedId) setSelected(reportedId)
    setDialog(null)
    setToast(message)
    refresh()
  }

  function control(id) {
    setSelected(id)
    location.hash = 'devices'
  }

  return <Layout page={page} pending={pending.length} user={user} logout={logout} error={error} updated={updated}>
    <div className="toolbar">
      <div className="sectionTitle">
        <h2>{sections[page]}</h2>
        {updated && <time dateTime={new Date(updated).toISOString()}>更新于 {new Date(updated).toLocaleTimeString('zh-CN', { hour12: false })}</time>}
      </div>
      <div className="actions">
        <button disabled={busy} onClick={() => refresh(true)}><RefreshCw className={busy ? 'spin' : ''}/>刷新数据</button>
        {action && canCreate && <button className="primary" disabled={page !== 'fields' && !fieldId}
          onClick={() => setDialog({ type: action[0] })}><Plus/>{action[1]}</button>}
      </div>
    </div>
    {error && <p className="error" role="alert">{error}{updated && '，当前显示上次刷新的数据'}</p>}
    {!updated && !error && <div className="empty">正在读取农场数据…</div>}
    {updated && page === 'overview' &&
      <Overview {...data} pending={pending} fieldId={fieldId} select={setSelected} open={setDialog} canWork={canWork}/>}
    {updated && page === 'fields' && <Fields fields={fields} open={setDialog} admin={admin}/>}
    {updated && page === 'plantings' && <Plantings updated={updated}/>}
    {updated && page === 'alerts' && <Alerts alerts={alerts} open={setDialog} canWork={canWork}/>}
    {updated && page === 'devices' && <Devices {...data} fieldId={fieldId} select={setSelected}
      canWork={canWork} saved={saved} open={setDialog}/>}
    {updated && page === 'users' && <Users updated={updated} saved={saved}/>}
    {dialog && <FarmDialog {...dialog} fields={fields} latest={latest} selected={fieldId}
      close={() => setDialog(null)} saved={saved} control={control}/>}
    {toast && <div role="status" className="toast"><CheckCircle2 size={19}/>{toast}</div>}
  </Layout>
}

function App() {
  const [user, setUser] = useState(null)
  const [authenticated, setAuthenticated] = useState(() => !!sessionStorage.getItem('farm-token'))
  function clear() {
    sessionStorage.removeItem('farm-token')
    setAuthenticated(false)
    setUser(null)
    location.hash = 'overview'
  }
  useEffect(() => {
    window.addEventListener('expired', clear)
    return () => window.removeEventListener('expired', clear)
  }, [])
  async function logout() {
    try { await request('/auth/logout', 'POST') } catch { /* 离线时也允许本机退出 */ }
    clear()
  }
  if (!authenticated) return <Login signedIn={account => { setUser(account); setAuthenticated(true) }}/>
  return <Dashboard initialUser={user} logout={logout}/>
}

createRoot(document.getElementById('root')).render(<App/>)
