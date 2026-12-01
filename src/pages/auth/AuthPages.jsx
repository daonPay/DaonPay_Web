import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/auth'
import { sentences, useScreenSpeech, useSettings } from '../../context/settings'
import Icon from '../../components/ui/Icon'
import Logo from '../../components/ui/Logo'
import { Button, Field, Input } from '../../components/ui/kit'

// 로그인 · 회원가입 화면 틀: 아래 탭 없이 한 가지 일에만 집중해요.
function AuthShell({ title, desc, children }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <div className="min-h-svh bg-[#e7f0fb]">
      <div className="relative mx-auto flex min-h-svh w-full max-w-[480px] flex-col bg-page sm:shadow-[0_0_40px_rgba(16,24,40,0.08)]">
        <header className="flex items-center justify-between px-2 py-2">
          <button
            type="button"
            onClick={() => navigate(state?.from ?? '/', { replace: true })}
            aria-label="닫고 돌아가기"
            className="grid size-11 place-items-center rounded-full text-ink hover:bg-white"
          >
            <Icon name="chevronLeft" size={26} />
          </button>
          <Logo />
          <span className="size-11" />
        </header>
        <main className="flex flex-1 flex-col gap-7 px-5 pt-6 pb-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-t28 leading-tight font-bold tracking-tight text-ink-strong">{title}</h1>
            {desc && <p className="text-t16 text-sub">{desc}</p>}
          </div>
          {state?.reason && (
            <p className="flex items-center gap-2 rounded-[16px] bg-sky-50 px-4 py-3 text-t15 font-medium text-brand">
              <Icon name="info" size={20} />
              {state.reason}
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}

function PasswordInput({ value, onChange, autoComplete, placeholder = '비밀번호' }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} className="pr-20" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full px-3 py-2 text-t14 font-bold text-sub hover:text-brand"
        aria-pressed={show}
      >
        {show ? '숨기기' : '보기'}
      </button>
    </div>
  )
}

function ErrorText({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-[14px] bg-danger-soft px-4 py-3 text-t15 font-medium text-danger">
      {children}
    </p>
  )
}

export function LoginPage() {
  const { login, finishAuth } = useAuth()
  const { notify } = useSettings()
  const { state } = useLocation()
  useScreenSpeech(
    sentences(
      '로그인 화면이에요.',
      state?.reason,
      '이메일과 비밀번호를 넣고 로그인 버튼을 눌러 주세요.',
      '처음이면 아래의 회원가입 버튼을 눌러 주세요.',
    ),
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const ready = email.trim() && password

  const submit = async (e) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      const who = await login({ email: email.trim(), password })
      notify(who?.role === 'ADMIN' ? '관리자로 로그인했어요.' : '로그인했어요.')
      finishAuth(state?.from, who)
    } catch (err) {
      setError(err.status === 401 || err.status === 400 ? '아이디나 비밀번호가 맞지 않아요.' : err.message)
      setBusy(false)
    }
  }

  return (
    <AuthShell title="로그인" desc="지원금 잔액 확인과 QR 결제를 하려면 로그인해 주세요.">
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <Field label="이메일(아이디)">
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@email.com" autoComplete="username" autoCapitalize="none" />
        </Field>
        <Field label="비밀번호">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="mt-2 w-full" disabled={!ready} loading={busy}>
          로그인
        </Button>
      </form>

      <div className="flex flex-col items-center gap-3 rounded-[20px] bg-white px-5 py-5 text-center ring-1 ring-sky-100">
        <p className="text-t16 text-sub">다온페이가 처음이세요?</p>
        <Link
          to="/signup"
          state={state}
          replace
          className="flex h-12 w-full items-center justify-center rounded-[14px] bg-sky-50 text-t16 font-bold text-brand hover:bg-sky-100"
        >
          회원가입
        </Link>
      </div>
    </AuthShell>
  )
}

export function SignupPage() {
  const { signup, finishAuth } = useAuth()
  const { notify } = useSettings()
  const { state } = useLocation()
  useScreenSpeech('회원가입 화면이에요. 이름, 이메일, 비밀번호를 차례로 적어 주세요. 비밀번호는 8자 이상이고, 한 번 더 똑같이 적어야 해요. 다 적으면 가입하고 시작하기 버튼을 눌러 주세요.')
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // 서버 규칙: 이름(50자 이하), 이메일 형식, 비밀번호 8~64자
  const emailOk = /.+@.+\..+/.test(form.email.trim())
  const pwOk = form.password.length >= 8
  const sameOk = form.confirm.length > 0 && form.confirm === form.password
  const ready = form.name.trim() && emailOk && pwOk && sameOk

  const submit = async (e) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      const who = await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password })
      notify(`${form.name.trim()}님, 환영해요!`)
      finishAuth(state?.from, who)
    } catch (err) {
      setError(err.status === 409 ? '이미 가입한 이메일이에요. 로그인해 주세요.' : err.message)
      setBusy(false)
    }
  }

  return (
    <AuthShell title="회원가입" desc="세 가지만 적으면 끝나요.">
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <Field label="이름">
          <Input value={form.name} onChange={set('name')} placeholder="홍길동" autoComplete="name" maxLength={50} />
        </Field>
        <Field label="이메일" error={form.email && !emailOk ? '이메일 형식으로 적어 주세요.' : ''}>
          <Input type="email" value={form.email} onChange={set('email')} placeholder="example@email.com" autoComplete="email" autoCapitalize="none" />
        </Field>
        <Field label="비밀번호">
          <PasswordInput value={form.password} onChange={set('password')} autoComplete="new-password" placeholder="8자 이상" />
          <span className={`flex items-center gap-1.5 text-t14 font-medium ${pwOk ? 'text-ok' : 'text-sub'}`}>
            <Icon name={pwOk ? 'check' : 'info'} size={16} /> 8자 이상
          </span>
        </Field>
        <Field label="비밀번호 확인" error={form.confirm && !sameOk ? '비밀번호가 서로 달라요.' : ''}>
          <PasswordInput value={form.confirm} onChange={set('confirm')} autoComplete="new-password" placeholder="한 번 더 입력" />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="mt-2 w-full" disabled={!ready} loading={busy}>
          가입하고 시작하기
        </Button>
      </form>
      <p className="text-center text-t16 text-sub">
        이미 가입했나요?{' '}
        <Link to="/login" state={state} replace className="font-bold text-brand underline-offset-4 hover:underline">
          로그인
        </Link>
      </p>
    </AuthShell>
  )
}
