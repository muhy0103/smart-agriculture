export async function request(path, method = 'GET', body) {
  const token = sessionStorage.getItem('farm-token')
  const response = await fetch('/api' + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw new Error('无法连接网关，请检查服务是否启动')
  })
  if (response.status === 204) return
  if (response.status === 401) {
    if (token === sessionStorage.getItem('farm-token') && token) window.dispatchEvent(new Event('expired'))
    throw new Error('账号或密码有误，或登录已过期')
  }
  if (response.status === 403) throw new Error('当前账号没有此操作权限')
  const text = await response.text()
  const result = response.headers.get('content-type')?.includes('application/json') && text
    ? JSON.parse(text) : text
  if (!response.ok) {
    if (response.status === 400) throw new Error('请检查输入内容和数值范围')
    if (response.status >= 500) throw new Error('服务暂时不可用，请检查地块和监测服务')
    throw new Error(result.message || (typeof result === 'string' && result.length < 80 && result) || '操作失败，请刷新后重试')
  }
  return result
}

export function getOverview() {
  return Promise.all([request('/fields'), request('/readings/latest'), request('/alerts'), request('/auth/me')])
    .then(([fields, readings, alerts, user]) => ({
      fields, alerts, user,
      latest: new Map(readings.map(r => [r.fieldId, r])),
      updated: Date.now(),
    }))
}

export const time = ms => new Date(ms).toLocaleTimeString('zh-CN', {
  hour: '2-digit', minute: '2-digit', hour12: false,
})
export const dateTime = ms => new Date(ms).toLocaleDateString('zh-CN') + ' ' + time(ms)
export const areaText = n => (Math.round(n * 100) % 10 ? n.toFixed(2) : n.toFixed(1))
export const metrics = {
  soil: { name: '土壤湿度过低', unit: '%', limit: '下限' },
  temperature: { name: '空气温度过高', unit: '°C', limit: '上限' },
}
