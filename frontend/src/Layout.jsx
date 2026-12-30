import { useEffect, useRef, useState } from 'react'
import {
  Bell, ChevronDown, House, Layers, LogOut, Menu, PanelLeftClose, PanelLeftOpen,
  SlidersHorizontal, Sprout, UserRound, UsersRound, X,
} from 'lucide-react'
import Brand, { farmName } from './Brand'
import { roles } from './Login'

export const pages = {
  overview: ['农场总览', House],
  fields: ['地块管理', Layers],
  plantings: ['种植记录', Sprout],
  alerts: ['预警记录', Bell],
  devices: ['设备控制', SlidersHorizontal],
  users: ['用户管理', UsersRound],
}

function Navigation({ page, user, pending, onSelect }) {
  return <nav aria-label="主导航">
    {Object.entries(pages).map(([key, [title, Icon]]) => {
      if (key === 'users' && user.role !== 'ADMIN') return null
      const count = key === 'alerts' && pending > 0
      return <a key={key} href={'#' + key} onClick={onSelect} title={title}
        aria-label={count ? title + '，' + pending + ' 条待处理' : title}
        aria-current={page === key ? 'page' : undefined}>
        <Icon/><span>{title}</span>{count && <span className="count">{pending}</span>}
      </a>
    })}
  </nav>
}

function Account({ user, logout }) {
  const menu = useRef(null)
  useEffect(() => {
    function outside(event) {
      if (!menu.current.contains(event.target)) menu.current.open = false
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return <details className="account" ref={menu} onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
  }} onKeyDown={e => {
    if (e.key === 'Escape') {
      menu.current.open = false
      menu.current.querySelector('summary').focus()
    }
  }}>
    <summary aria-label={user.displayName + '的账号菜单'}>
      <span className="avatar"><UserRound/></span>
      <span className="accountName">{user.displayName}</span><ChevronDown size={16}/>
    </summary>
    <div className="menu">
      <strong>{user.username}</strong><small>{roles[user.role]}</small>
      <button className="link" onClick={logout}><LogOut/>退出登录</button>
    </div>
  </details>
}

export default function Layout({ page, user, pending, logout, error, updated, children }) {
  const [collapsed, setCollapsed] = useState(false)
  const drawer = useRef(null)
  const closeDrawer = () => drawer.current?.close()
  const toggleLabel = collapsed ? '展开菜单' : '收起菜单'
  useEffect(() => {
    closeDrawer()
  }, [page])
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)')
    mobile.addEventListener('change', closeDrawer)
    return () => mobile.removeEventListener('change', closeDrawer)
  }, [])
  const nav = { page, user, pending }
  return <div className={'workspace' + (collapsed ? ' collapsed' : '')}>
    <aside className="sidebar">
      <a className="home" href="#overview" aria-label={farmName}><Brand/></a>
      {user && <Navigation {...nav}/>}
      <button className="collapse" onClick={() => setCollapsed(!collapsed)}
        aria-expanded={!collapsed} aria-label={toggleLabel} title={toggleLabel}>
        {collapsed ? <PanelLeftOpen/> : <PanelLeftClose/>}<span>{toggleLabel}</span>
      </button>
    </aside>
    <dialog ref={drawer} className="drawer" aria-label="导航菜单" onClick={e => {
      if (e.target === e.currentTarget) closeDrawer()
    }}>
      <div className="panelHead">
        <Brand/>
        <button className="iconButton" onClick={closeDrawer} aria-label="关闭菜单"><X/></button>
      </div>
      {user && <Navigation {...nav} onSelect={closeDrawer}/>}
    </dialog>
    <header className="topbar">
      <button className="iconButton openMenu" aria-label="打开菜单" onClick={() => drawer.current.showModal()}><Menu/></button>
      <h1>{pages[page][0]}</h1>
      <div className="monitoring">
        <i className={'dot' + (error ? ' amber' : !updated ? ' gray' : '')}/>
        {error ? '刷新失败' : updated ? '模拟监测中' : '连接中'}
      </div>
      {user && <Account user={user} logout={logout}/>}
    </header>
    <main className="wrap">{children}</main>
  </div>
}
