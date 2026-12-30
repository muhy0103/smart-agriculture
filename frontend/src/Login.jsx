import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole, UserRound, ContactRound } from 'lucide-react'
import { request } from './api'
import Brand from './Brand'

export const roles = { ADMIN: '管理员', OPERATOR: '操作员', VIEWER: '观察员' }

export default function Login({ signedIn }) {
  const [register, setRegister] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    const { username, password, displayName } = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (register) {
        await request('/auth/register', 'POST', { username: username.trim(), displayName: displayName.trim(), password })
        setRegister(false)
      }
      const result = await request('/auth/login', 'POST', { username: username.trim(), password })
      sessionStorage.setItem('farm-token', result.token)
      signedIn(result.user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return <main className="signin">
    <section className="loginBox">
      <div className="loginPhoto"><Brand/>
        <h1>智慧农业管理系统</h1>
      </div>
      <form onSubmit={submit}>
        <h2>{register ? '注册账号' : '账号登录'}</h2>
        {register && <label>姓名<span className="inputField"><ContactRound/>
          <input name="displayName" autoComplete="name" required placeholder="请输入显示名称" maxLength={24}/>
        </span></label>}
        <label>用户名<span className="inputField"><UserRound/>
          <input name="username" autoComplete="username" required placeholder="请输入用户名"
            pattern="[a-zA-Z0-9_]{3,32}" title="3 至 32 位字母、数字或下划线" maxLength={32}/>
        </span></label>
        <div className="password">
          <label htmlFor="password">密码</label>
          <div className="inputField"><LockKeyhole/>
            <input id="password" name="password" type={show ? 'text' : 'password'} required minLength={8} maxLength={64}
              pattern="[!-~]{8,64}" title="8 至 64 位英文、数字或符号，不含空格"
              autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? '至少 8 位，不含空格' : '请输入密码'}/>
            <button type="button" className="iconButton" aria-label={show ? '隐藏密码' : '显示密码'} onClick={() => setShow(!show)}>
              {show ? <EyeOff/> : <Eye/>}
            </button>
          </div>
        </div>
        {register && <p className="hint">新账号默认为观察员，可由管理员授予操作权限。</p>}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? '请稍候…' : register ? '注册并登录' : '登录'}</button>
        <button type="button" className="link" disabled={busy} onClick={() => {
          setError(''); setShow(false); setRegister(!register)
        }}>{register ? '已有账号，返回登录' : '注册新账号'}</button>
      </form>
    </section>
  </main>
}
