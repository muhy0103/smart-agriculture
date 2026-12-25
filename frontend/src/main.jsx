import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCircle2, ChevronDown, LogOut, Plus, RefreshCw, Sprout, UserRound } from 'lucide-react'
import { getOverview, request } from './api'
import Overview from './Overview'
import { Fields, Alerts } from './Management'
import FarmDialog from './FarmDialog'
import Login, { roles } from './Login'
import Devices from './Devices'
import { Plantings, Users } from './Records'
import './style.css'
import './modules.css'

const pages = { overview: '农场总览', fields: '地块管理', plantings: '种植记录', alerts: '预警记录', devices: '设备控制', users: '用户管理' }
const actions = { overview: ['report', '模拟上报'], fields: ['add', '新增地块'], plantings: ['plant', '新增记录'],
  alerts: ['report', '模拟上报'], devices: ['device', '添加设备'] }
const currentPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

function Header({ page, pending, user, logout }) {
  return <header>
    <div className="wrap bar">
      <a className="brand" href="#overview"><Sprout size={32} strokeWidth={2.8}/>青禾农场</a>
      <nav aria-label="主导航">
        {Object.entries(pages).filter(([key]) => key !== 'users' || user.role === 'ADMIN').map(([key, title]) =>
          <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
            {title}{key === 'alerts' && pending > 0 && <span className="count">{pending}</span>}
          </a>)}
      </nav>
      <details className="account" onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
      }}>
        <summary><UserRound/><span>{user.displayName}</span><ChevronDown size={18}/></summary>
        <div className="menu">
          <strong>{user.username}</strong><small>{roles[user.role]} · 模拟监测中</small>
          <button className="link" onClick={logout}><LogOut/>退出登录</button>
        </div>
      </details>
    </div>
  </header>
}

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

  return <>
    {user && <Header page={page} pending={pending.length} user={user} logout={logout}/>}
    <main className="wrap">
      <div className="toolbar">
        <h1>{pages[page]}</h1>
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
    </main>
    {dialog && <FarmDialog {...dialog} fields={fields} latest={latest} selected={fieldId}
      close={() => setDialog(null)} saved={saved} control={control}/>}
    {toast && <div role="status" className="toast"><CheckCircle2 size={19}/>{toast}</div>}
  </>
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
