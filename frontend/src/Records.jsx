import { useState } from 'react'
import { SearchBox } from './Management'
import { roles } from './Login'
import { request } from './api'
import { useList } from './useList'

export const stages = ['播种', '移栽', '施肥', '灌溉', '巡检', '采收']

export function Plantings({ updated }) {
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('')
  const { rows, loading, error } = useList('/plantings', updated)
  const filtered = rows.filter(row => (!stage || row.stage === stage) &&
    (row.fieldName + row.crop + row.note + row.operator).includes(query.trim()))
  return <section className="panel manage records">
    <div className="panelHead">
      <div className="filters">
        <select aria-label="作业类型筛选" value={stage} onChange={e => setStage(e.target.value)}>
          <option value="">全部作业</option>
          {stages.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>
      <SearchBox query={query} onChange={setQuery} placeholder="搜索地块、作物或备注"/>
    </div>
    <div className="tableScroll"><table>
      <thead><tr>{['作业日期','地块名称','作物','作业类型','操作人','作业备注'].map(s => <th key={s}>{s}</th>)}</tr></thead>
      <tbody>{filtered.map(r => <tr key={r.id}>
        <td>{r.workDate}</td><td data-label="地块名称">{r.fieldName}</td><td data-label="作物">{r.crop}</td><td data-label="作业类型">{r.stage}</td>
        <td data-label="操作人">{r.operator}</td><td className="note" data-label="作业备注">{r.note}</td>
      </tr>)}</tbody>
    </table></div>
    {!filtered.length && <div className="empty">{error || (loading ? '正在读取记录…' : '暂无符合条件的种植记录')}</div>}
  </section>
}

export function Users({ updated, saved }) {
  const [query, setQuery] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const { rows, loading, error } = useList('/users', updated)
  const filtered = rows.filter(r => (r.displayName + r.username).includes(query.trim()))
  async function update(user, role, enabled) {
    setBusy(true)
    setProblem('')
    try {
      await request('/users/' + user.id, 'PUT', { role, enabled })
      saved('已更新 ' + user.displayName + ' 的权限')
    } catch (err) {
      setProblem(err.message)
    } finally { setBusy(false) }
  }
  return <section className="panel manage members">
    <div className="panelHead">
      <h2>农场成员 <span className="count">{rows.length}</span></h2>
      <SearchBox query={query} onChange={setQuery} placeholder="搜索姓名或用户名"/>
    </div>
    {(problem || error) && <p className="error" role="alert">{problem || error}</p>}
    <div className="tableScroll"><table>
      <thead><tr>{['姓名','用户名','角色','账号状态','操作'].map(s => <th key={s}>{s}</th>)}</tr></thead>
      <tbody>{filtered.map(user => <tr key={user.id}>
        <td>{user.displayName}</td><td>{user.username}</td>
        <td>{user.role === 'ADMIN' ? roles.ADMIN :
          <select className="role" value={user.role} aria-label={user.username + ' 的角色'} disabled={busy}
            onChange={e => update(user, e.target.value, user.enabled)}>
            <option value="VIEWER">观察员</option><option value="OPERATOR">操作员</option>
          </select>}</td>
        <td><span className="state"><i className={'dot' + (user.enabled ? '' : ' gray')}/>{user.enabled ? '已启用' : '已停用'}</span></td>
        <td>{user.role === 'ADMIN' ? '—' :
          <button className={'link' + (user.enabled ? ' danger' : '')} disabled={busy}
            onClick={() => update(user, user.role, !user.enabled)}>{user.enabled ? '停用' : '启用'}</button>}</td>
      </tr>)}</tbody>
    </table></div>
    {!filtered.length && <div className="empty">{loading ? '正在读取成员…' : '暂无符合条件的成员'}</div>}
    <p className="hint roleHint">注册后默认为观察员，可查看农场数据。操作员还可上报读数、记录农事、控制设备和处理预警。</p>
  </section>
}
