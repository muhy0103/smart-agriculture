import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CalendarDays, CheckCircle2, Plus, RefreshCw, Sprout } from 'lucide-react'
import { getOverview } from './api'
import Overview from './Overview'
import { Fields, Alerts } from './Management'
import FarmDialog from './FarmDialog'
import './style.css'

const pages = { overview: '农场总览', fields: '地块管理', alerts: '预警记录' }
const currentPage = () => Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview'

function Header({ page, pending, updated, error }) {
  const date = new Date(updated || Date.now()).toLocaleDateString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric',
  })
  return <header>
    <div className="wrap bar">
      <a className="brand" href="#overview"><Sprout size={32} strokeWidth={2.8}/>青禾农场</a>
      <nav aria-label="主导航">
        {Object.entries(pages).map(([key, title]) =>
          <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
            {title}{key === 'alerts' && pending > 0 && <span className="count">{pending}</span>}
          </a>)}
      </nav>
      <div className="meta">
        <span><i className={'dot' + (error ? ' amber' : '')}/>{error ? '连接异常' : updated ? '模拟监测中' : '正在连接'}</span>
        <span><CalendarDays size={19}/>{date}</span>
      </div>
    </div>
  </header>
}

function App() {
  const [page, setPage] = useState(currentPage)
  const [data, setData] = useState({ fields: [], alerts: [], latest: new Map() })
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
      setPage(currentPage())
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

  const pending = data.alerts.filter(a => !a.resolvedAt)
  const fieldId = data.fields.find(f => f.id === selected)?.id ?? data.fields[0]?.id
  function saved(message, reportedId) {
    if (reportedId) setSelected(reportedId)
    setDialog(null)
    setToast(message)
    refresh()
  }

  return <>
    <Header page={page} pending={pending.length} updated={data.updated} error={error}/>
    <main className="wrap">
      <div className="toolbar">
        <h1>{pages[page]}</h1>
        <div className="actions">
          <button disabled={busy} onClick={() => refresh(true)}><RefreshCw className={busy ? 'spin' : ''}/>刷新数据</button>
          {page === 'fields'
            ? <button className="primary" onClick={() => setDialog({ type: 'add' })}><Plus/>新增地块</button>
            : <button className="primary" disabled={!fieldId} onClick={() => setDialog({ type: 'report' })}><Plus/>模拟上报</button>}
        </div>
      </div>
      {error && <p className="error" role="alert">{error}{data.updated && '，当前显示上次刷新的数据'}</p>}
      {!data.updated && !error && <div className="empty">正在读取农场数据…</div>}
      {data.updated && page === 'overview' &&
        <Overview {...data} pending={pending} fieldId={fieldId} select={setSelected} open={setDialog}/>}
      {data.updated && page === 'fields' && <Fields fields={data.fields} open={setDialog}/>}
      {data.updated && page === 'alerts' && <Alerts alerts={data.alerts} open={setDialog}/>}
    </main>
    {dialog && <FarmDialog {...dialog} fields={data.fields} latest={data.latest} selected={fieldId}
      close={() => setDialog(null)} saved={saved}/>}
    {toast && <div role="status" className="toast"><CheckCircle2 size={19}/>{toast}</div>}
  </>
}

createRoot(document.getElementById('root')).render(<App/>)
