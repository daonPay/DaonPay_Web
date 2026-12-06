// 다온페이 API 공통 요청 함수
// - 주소: 개발 중에는 vite 프록시(/api → http://localhost:8080/api)를 써요.
//   다른 서버를 쓰려면 .env 파일에 VITE_API_BASE=https://서버주소/api 를 적어 주세요.
// - 로그인 토큰이 있으면 Authorization: Bearer 헤더를 자동으로 붙여요.

import { adoptHandoff } from '../lib/handoff'

export const API_BASE = import.meta.env.VITE_API_BASE || '/api'

// 시연 준비에서 '로그인된 새 탭'으로 열렸으면, 넘겨받은 로그인 정보를 이 탭에 먼저 넣어요
adoptHandoff()

// 로그인 정보는 탭마다 따로 가져요 (sessionStorage).
// 한 브라우저에서 관리자 탭과 사용자 탭을 함께 열어도 서로의 로그인을 덮어쓰지 않아요.
// 새 탭은 가장 최근에 로그인한 계정(localStorage)으로 시작해요.
function tabStore(key) {
  return {
    raw() {
      try {
        const own = sessionStorage.getItem(key)
        if (own !== null) return own
        const last = localStorage.getItem(key)
        if (last !== null) sessionStorage.setItem(key, last)
        return last
      } catch {
        return null
      }
    },
    write(value) {
      try {
        if (value) {
          sessionStorage.setItem(key, value)
          localStorage.setItem(key, value)
        } else {
          // 로그아웃은 이 탭만. 다른 탭의 로그인은 그대로 둬요.
          sessionStorage.setItem(key, '')
          if (localStorage.getItem(key) === sessionStorage.getItem(`${key}.prev`)) localStorage.removeItem(key)
        }
        sessionStorage.setItem(`${key}.prev`, value || '')
      } catch {
        /* 저장소를 못 쓰는 환경이면 이번 화면에서만 유지돼요 */
      }
    },
  }
}

const tokenTab = tabStore('daonpay.accessToken')
export const tokenStore = {
  get: () => tokenTab.raw() || null,
  set: (token) => tokenTab.write(token),
}

const userTab = tabStore('daonpay.user')
export const userStore = {
  get() {
    try {
      return JSON.parse(userTab.raw() || 'null')
    } catch {
      return null
    }
  },
  set: (user) => userTab.write(user ? JSON.stringify(user) : ''),
}

// 토큰 안에 든 회원번호·역할 (서버는 이 값으로 관리자인지 판단해요)
export function readToken(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    return { userId: Number(json.sub) || null, role: typeof json.role === 'string' ? json.role : null }
  } catch {
    return null
  }
}

// 서버 오류를 화면에서 다루기 쉽게 감싼 에러
export class ApiError extends Error {
  constructor({ status, code, message }) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0이면 서버에 연결하지 못한 경우
    this.code = code
  }
  get needsLogin() {
    return this.status === 401
  }
}

const DEFAULT_MESSAGES = {
  0: '서버에 연결할 수 없어요. 인터넷 연결이나 서버 상태를 확인해 주세요.',
  400: '입력한 내용을 다시 확인해 주세요.',
  401: '로그인이 필요해요.',
  403: '볼 수 있는 권한이 없어요.',
  404: '찾는 정보가 없어요.',
  409: '이미 처리된 요청이에요.',
  500: '서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  502: '백엔드 서버에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요.',
  503: '백엔드 서버에 연결할 수 없어요. 서버가 켜져 있는지 확인해 주세요.',
  504: '백엔드 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요.',
}

// 401이 오면 앱 전체에 알려서 로그인 창을 띄울 수 있게 해요.
const listeners = new Set()
export function onUnauthorized(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function toQuery(query) {
  if (!query) return ''
  const p = new URLSearchParams()
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.append(k, String(v))
  })
  const s = p.toString()
  return s ? `?${s}` : ''
}

export async function request(method, path, { query, body, auth = true, signal, headers: extra } = {}) {
  const headers = { Accept: 'application/json', ...extra }
  // 사진 같은 파일(FormData)은 브라우저가 Content-Type(multipart 경계 포함)을 직접 붙여요
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  const token = tokenStore.get()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${API_BASE}${path}${toQuery(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: DEFAULT_MESSAGES[0] })
  }

  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      if (token) tokenStore.set(null) // 만료된 토큰은 지워요
      listeners.forEach((fn) => fn())
    }
    const status = res.status
    throw new ApiError({
      status,
      code: data?.code ?? `HTTP_${status}`,
      message: data?.message || DEFAULT_MESSAGES[status] || DEFAULT_MESSAGES[status >= 500 ? 500 : 400],
    })
  }
  return data
}

export const http = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
}
