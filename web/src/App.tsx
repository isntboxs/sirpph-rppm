import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, login, logout, me, requestPasswordReset, type AuthUser } from './api'

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  pending: 'Menunggu',
  disetujui: 'Disetujui',
  dikembalikan: 'Dikembalikan',
}

function statusClass(status: string) {
  if (status === 'disetujui') return 'bdg bok'
  if (status === 'pending') return 'bdg bpnd'
  if (status === 'dikembalikan') return 'bdg brj'
  return 'bdg bdr'
}

function StatusBadge({ status }: { status: string }) {
  return <span className={statusClass(status)}>{STATUS_LABEL[status] ?? status}</span>
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="emp">
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  )
}

function formatDate(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(date)
}

function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string
  text: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-card">
        <h2 id="confirm-title">{title}</h2>
        <p>{text}</p>
        <div className="modal-actions">
          <button type="button" className="btn bo" onClick={onCancel}>Batal</button>
          <button type="button" className="btn bd" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}

function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetUsername, setResetUsername] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [resetMessage, setResetMessage] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      onLogin(await login(username, password, remember))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Username atau password salah. Periksa lagi lalu masuk.')
    } finally {
      setBusy(false)
    }
  }

  async function onReset(event: FormEvent) {
    event.preventDefault()
    try {
      const code = await requestPasswordReset(resetUsername, resetPassword)
      setResetMessage(`Permintaan terkirim. Berikan kode ${code} kepada admin.`)
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : 'Permintaan gagal. Coba lagi.')
    }
  }

  return (
    <div id="lp">
      <div className="ll">
        <h1>SI<span>PENAQI</span></h1>
        <p>Sistem Perencanaan Qurani Integratif<br />PAUDQu AL-AULIA</p>
        <p>Rencana pembelajaran mingguan, validasi kepala sekolah, dan laporan kegiatan dalam satu tempat.</p>
      </div>
      <div className="lr">
        <div className="lc">
          <div className="lb">
            <img src="/logo.jpeg" alt="Logo SIPENAQI" width={100} height={100} style={{ objectFit: 'cover', display: 'block', margin: '0 auto 12px' }} />
            <h2 style={{ textAlign: 'center' }}>Masuk ke SIPENAQI</h2>
            <p style={{ textAlign: 'center' }}>Gunakan username dan password akun sekolah.</p>
          </div>
          <form onSubmit={onSubmit}>
            <div className="fg">
              <label htmlFor="username">Username</label>
              <input id="username" name="username" autoComplete="username" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="fg">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <label className="remember-row" htmlFor="remember">
              <input id="remember" name="remember" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Ingat saya
            </label>
            {error ? <div id="lerr" role="alert" style={{ display: 'block' }}>{error}</div> : null}
            <button type="submit" className="btn-login" disabled={busy}>{busy ? 'Memeriksa akun…' : 'Masuk ke sistem'}</button>
            <div style={{ textAlign: 'center', marginTop: 15 }}>
              <button type="button" onClick={() => setResetOpen(true)} style={{ background: 'transparent', color: 'var(--g5)', fontWeight: 600 }}>Lupa password?</button>
            </div>
          </form>
        </div>
      </div>
      {resetOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
          <form className="modal-card" onSubmit={onReset}>
            <h3 id="reset-title">Lupa password</h3>
            <p>Admin akan melihat kode konfirmasi sebelum password baru dipakai.</p>
            <div className="fg">
              <label htmlFor="reset-username">Username</label>
              <input id="reset-username" name="reset-username" autoComplete="username" spellCheck={false} value={resetUsername} onChange={(e) => setResetUsername(e.target.value)} />
            </div>
            <div className="fg">
              <label htmlFor="reset-password">Password baru</label>
              <input id="reset-password" type="password" name="reset-password" autoComplete="new-password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} />
            </div>
            {resetMessage ? <p aria-live="polite">{resetMessage}</p> : null}
            <div className="modal-actions">
              <button type="button" onClick={() => setResetOpen(false)}>Batal</button>
              <button type="submit">Kirim permintaan</button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Beranda', subtitle: 'Ringkasan pekerjaan minggu ini' },
  '/pengguna': { title: 'Kelola pengguna', subtitle: 'Akun admin, kepala sekolah, dan guru' },
  '/tahun-ajaran': { title: 'Tahun ajaran', subtitle: 'Pilih tahun ajaran yang sedang berjalan' },
  '/data-sekolah': { title: 'Data sekolah', subtitle: 'Identitas PAUDQu AL-AULIA' },
  '/tema': { title: 'Tema dan subtema', subtitle: 'Susun tema sebelum RPP dibuat' },
  '/rpp': { title: 'RPP mingguan', subtitle: 'Isi, simpan, lalu ajukan ke kepala sekolah' },
  '/laporan': { title: 'Laporan RPP', subtitle: 'Catatan pelaksanaan dan foto kegiatan' },
  '/validasi-tema': { title: 'Validasi tema', subtitle: 'Setujui atau kembalikan tema guru' },
  '/validasi-rpp': { title: 'Validasi RPP', subtitle: 'Tinjau RPP yang sudah diajukan' },
  '/validasi-laporan': { title: 'Validasi laporan', subtitle: 'Tinjau laporan pelaksanaan' },
  '/monitoring': { title: 'Monitoring guru', subtitle: 'Progres RPP terhadap 17 minggu' },
  '/notifikasi': { title: 'Notifikasi', subtitle: 'Pesan pengajuan dan hasil validasi' },
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

async function subscribeWebPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') return
  const registration = await navigator.serviceWorker.ready
  const keyData = await api('/api/notifications/vapid-public-key') as { publicKey: string }
  if (!keyData.publicKey) return
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
  })
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return
  await api('/api/notifications/web-push', {
    method: 'POST',
    body: JSON.stringify({ endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } }),
  })
}

function Shell({ user, onLogout, children }: { user: AuthUser; onLogout: () => void; children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [badge, setBadge] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notes, setNotes] = useState<Array<{ id: string; judul: string; pesan: string; dibaca: boolean; url?: string }>>([])
  const meta = PAGE_META[location.pathname] ?? (
    location.pathname.startsWith('/rpp/') ? { title: 'Detail RPP', subtitle: 'Isi rencana pembelajaran minggu ini' }
      : location.pathname.startsWith('/laporan/') ? { title: 'Detail laporan', subtitle: 'Lengkapi catatan dan foto kegiatan' }
        : { title: 'SIPENAQI', subtitle: 'PAUDQu AL-AULIA' }
  )

  async function loadNotes() {
    const data = await api('/api/notifications') as { unread_count: number; notifications: Array<{ id: string; judul: string; pesan: string; dibaca: boolean; url?: string }> }
    setUnread(data.unread_count)
    setNotes(data.notifications.slice(0, 5))
  }

  useEffect(() => {
    loadNotes().catch(() => undefined)
    api('/api/badge').then((data: { rppm_count: number }) => setBadge(data.rppm_count)).catch(() => undefined)
  }, [location.pathname])

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadNotes().catch(() => undefined)
      api('/api/badge').then((data: { rppm_count: number }) => setBadge(data.rppm_count)).catch(() => undefined)
    }, 30000)
    subscribeWebPush().catch(() => undefined)
    return () => window.clearInterval(timer)
  }, [])

  const item = (to: string, label: string) => (
    <Link className={`ni${location.pathname === to || location.pathname.startsWith(`${to}/`) ? ' on' : ''}`} to={to} aria-current={location.pathname === to ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
  )

  return (
    <div className="shell">
      <a className="skip" href="#konten">Loncat ke konten</a>
      {menuOpen ? <button type="button" className="nav-scrim" aria-label="Tutup menu" onClick={() => setMenuOpen(false)} /> : null}
      <aside className={`sb${menuOpen ? ' open' : ''}`}>
        <div className="sbh">
          <div className="sbb">
            <div className="bi"><img src="/logo.jpeg" alt="" width={38} height={38} /></div>
            <div>
              <h2 translate="no">SIPENAQI</h2>
              <p>PAUDQu AL-AULIA</p>
            </div>
          </div>
        </div>
        <div className="sbu">
          <div className="sbur">
            <div className="sbav">{user.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <div className="sbun">{user.name}</div>
              <div className="sbrl">{user.role === 'kepala' ? 'Kepala sekolah' : user.role === 'guru' ? 'Guru' : 'Admin'}</div>
            </div>
          </div>
        </div>
        <nav className="sbn" aria-label="Menu utama">
          <div className="sns">Navigasi utama</div>
          {item('/', 'Beranda')}
          {user.role === 'admin' ? item('/pengguna', 'Kelola pengguna') : null}
          {user.role === 'admin' ? <div className="sns">Konten sistem</div> : null}
          {user.role === 'guru' ? <div className="sns">Pembelajaran</div> : null}
          {user.role === 'admin' || user.role === 'guru' ? item('/tema', 'Tema dan subtema') : null}
          {user.role === 'admin' || user.role === 'guru' ? item('/rpp', user.role === 'guru' ? 'Buat RPP' : 'Input RPP') : null}
          {user.role === 'guru' ? item('/laporan', 'Laporan RPP') : null}
          {user.role === 'admin' ? <div className="sns">Administrasi sekolah</div> : null}
          {user.role === 'admin' ? item('/tahun-ajaran', 'Tahun ajaran') : null}
          {user.role === 'admin' ? item('/data-sekolah', 'Data sekolah') : null}
          {user.role === 'kepala' ? <div className="sns">Validasi dokumen</div> : null}
          {user.role === 'kepala' ? (
            <Link className={`ni${location.pathname === '/validasi-rpp' || location.pathname.startsWith('/validasi-rpp/') ? ' on' : ''}`} to="/validasi-rpp" onClick={() => setMenuOpen(false)}>
              Validasi RPP{badge ? <span className="badge-count">{badge}</span> : null}
            </Link>
          ) : null}
          {user.role === 'kepala' ? item('/validasi-laporan', 'Validasi laporan') : null}
          {user.role === 'kepala' ? item('/validasi-tema', 'Validasi tema') : null}
          {user.role === 'kepala' ? item('/monitoring', 'Monitoring guru') : null}
          {item('/notifikasi', unread ? `Notifikasi (${unread})` : 'Notifikasi')}
        </nav>
        <div className="sbf">
          <button type="button" className="blo" onClick={onLogout}>Keluar</button>
        </div>
      </aside>
      <div className="mn">
        <header className="tb">
          <button type="button" className="menu-toggle btn bo bsm" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label="Buka menu">Menu</button>
          <div className="tbt">
            <h1>{meta.title}</h1>
            <p>{meta.subtitle}</p>
          </div>
          <div className="tbr">
            <span className={`rbdg ${user.role === 'admin' ? 'ra' : user.role === 'kepala' ? 'rk' : 'rg'}`}>
              {user.role === 'kepala' ? 'Kepala sekolah' : user.role === 'guru' ? 'Guru' : 'Admin'}
            </span>
            <div className="notif-wrap">
              <button type="button" className="notif-bell" aria-expanded={notifOpen} aria-label="Buka notifikasi" onClick={() => { setNotifOpen((open) => !open); loadNotes().catch(() => undefined) }}>
                Notifikasi
                {unread ? <span className="notif-count">{unread}</span> : null}
              </button>
              {notifOpen ? (
                <div className="notif-dropdown show" role="menu">
                  <div className="nd-head">
                    <span>Notifikasi</span>
                    <button type="button" className="btn bo bxs" onClick={async () => { await api('/api/notifications/baca-semua', { method: 'PUT' }); await loadNotes() }}>Tandai semua</button>
                  </div>
                  {notes.length === 0 ? <p className="cs" style={{ padding: 16 }}>Tidak ada notifikasi</p> : notes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="nd-item"
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 16px', background: item.dibaca ? 'transparent' : 'var(--g0)', border: 0, borderBottom: '1px solid var(--g1)' }}
                      onClick={async () => {
                        await api(`/api/notifications/${item.id}/baca`, { method: 'PUT' })
                        setNotifOpen(false)
                        if (item.url) navigate(item.url)
                        await loadNotes()
                      }}
                    >
                      <strong>{item.judul}</strong>
                      <div className="cs">{item.pesan}</div>
                    </button>
                  ))}
                  <div style={{ padding: 12 }}>
                    <Link className="btn bo bsm" to="/notifikasi" onClick={() => setNotifOpen(false)}>Lihat semua</Link>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main id="konten" className="ca">{children}</main>
      </div>
    </div>
  )
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let cancelled = false
    api(path)
      .then((result) => {
        if (!cancelled) {
          setData(result as T)
          setError('')
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Data gagal dimuat. Muat ulang halaman.')
      })
    return () => {
      cancelled = true
    }
  }, [path, tick])
  return { data, error, reload: async () => { setTick((value) => value + 1) } }
}

function Beranda({ user }: { user: AuthUser }) {
  const { data, error } = useLoad<{
    stats: Record<string, number>
    tahun_ajaran?: { name: string }
    sekolah?: { name: string; npsn?: string; alamat?: string }
    antrian?: {
      rpp?: Array<Record<string, unknown>>
      laporan?: Array<Record<string, unknown>>
      tema?: Array<Record<string, unknown>>
      reset_password?: Array<Record<string, unknown>>
    }
  }>('/api/beranda')
  const labels: Record<string, string> = {
    guru_aktif: 'Guru aktif',
    tema_disetujui: 'Tema disetujui',
    rppm_disetujui: 'RPP disetujui',
    rpp_pending: 'RPP menunggu',
    laporan_pending: 'Laporan menunggu',
    tema_pending: 'Tema menunggu',
    total_rppm: 'RPP terkirim',
    total_laporan: 'Laporan terkirim',
  }
  const links: Record<string, string> = {
    guru_aktif: '/pengguna',
    tema_disetujui: '/tema',
    rppm_disetujui: '/rpp',
    rpp_pending: '/validasi-rpp',
    laporan_pending: '/validasi-laporan',
    tema_pending: '/validasi-tema',
    total_rppm: '/rpp',
    total_laporan: '/laporan',
  }
  const greeting = user.name.endsWith('.') ? `Selamat datang, ${user.name}` : `Selamat datang, ${user.name}.`
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <p className="page-lead">
        {greeting} Tahun ajaran {data?.tahun_ajaran?.name ?? 'belum diatur'}.
        {user.role === 'guru' ? ' Lanjutkan RPP minggu ini.' : ''}
      </p>
      <div className="sg">
        {Object.entries(data?.stats ?? {}).map(([key, value]) => (
          <Link key={key} className="sc" to={links[key] ?? '/'}>
            <div>
              <div className="sv">{new Intl.NumberFormat('id-ID').format(value)}</div>
              <div className="sl">{labels[key] ?? key}</div>
            </div>
          </Link>
        ))}
      </div>
      {user.role === 'kepala' ? (
        <div className="queue-grid">
          <QueueCard title="RPP menunggu" empty="Tidak ada RPP yang menunggu validasi." to="/validasi-rpp" items={(data?.antrian?.rpp ?? []).map((item) => ({
            key: String(item.id),
            title: String(item.guru_name),
            detail: `Minggu ${String(item.minggu_ke)}, ${String(item.tema_name)}`,
            href: `/rpp/${item.id}`,
          }))} />
          <QueueCard title="Laporan menunggu" empty="Tidak ada laporan yang menunggu validasi." to="/validasi-laporan" items={(data?.antrian?.laporan ?? []).map((item) => ({
            key: String(item.id),
            title: String(item.guru_name),
            detail: `Minggu ${String(item.minggu_ke)}`,
            href: `/laporan/${item.id}`,
          }))} />
          <QueueCard title="Tema menunggu" empty="Tidak ada tema yang menunggu validasi." to="/validasi-tema" items={(data?.antrian?.tema ?? []).map((item) => ({
            key: String(item.id),
            title: String(item.name),
            detail: 'Perlu ditinjau',
            href: '/validasi-tema',
          }))} />
        </div>
      ) : null}
      {user.role === 'guru' ? (
        <QueueCard title="RPP yang perlu dilanjutkan" empty="Tidak ada RPP draft atau yang dikembalikan." to="/rpp" items={(data?.antrian?.rpp ?? []).map((item) => ({
          key: String(item.id),
          title: `${String(item.tema_name)}`,
          detail: `Minggu ${String(item.minggu_ke)}, ${String(item.sub_tema_name)}`,
          href: `/rpp/${item.id}`,
          status: String(item.status),
        }))} />
      ) : null}
      {user.role === 'admin' ? (
        <div className="queue-grid">
          <div className="card">
            <div className="ch"><div className="ct">Data sekolah</div><Link className="btn bo bsm" to="/data-sekolah">Kelola</Link></div>
            <p className="page-lead">{data?.sekolah?.name ?? 'Data sekolah belum diisi.'}</p>
            <p className="cs">{data?.sekolah?.npsn ? `NPSN ${data.sekolah.npsn}` : 'NPSN belum diisi'}</p>
            <p className="cs">{data?.sekolah?.alamat ?? ''}</p>
          </div>
          <QueueCard title="Permintaan reset password" empty="Tidak ada permintaan reset password." to="/pengguna" items={(data?.antrian?.reset_password ?? []).map((item) => ({
            key: String(item.id),
            title: String(item.name),
            detail: String(item.username),
            href: '/pengguna',
          }))} />
        </div>
      ) : null}
    </section>
  )
}

function QueueCard({
  title,
  empty,
  to,
  items,
}: {
  title: string
  empty: string
  to: string
  items: Array<{ key: string; title: string; detail: string; href: string; status?: string }>
}) {
  return (
    <div className="card">
      <div className="ch">
        <div className="ct">{title}</div>
        <Link className="btn bo bsm" to={to}>Lihat semua</Link>
      </div>
      {items.length === 0 ? <p className="cs">{empty}</p> : (
        <ul className="queue">
          {items.map((item) => (
            <li key={item.key}>
              <Link to={item.href}>
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </Link>
              {item.status ? <StatusBadge status={item.status} /> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Pengguna() {
  const { data, error, reload } = useLoad<{ users: Array<Record<string, unknown>> }>('/api/users')
  const { data: kelasData } = useLoad<{ kelas: Array<{ id: number; name: string }> }>('/api/kelas')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Record<string, unknown> | null>(null)
  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    try {
      await api('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          username: form.get('username'),
          password: form.get('password'),
          role: form.get('role'),
          no_telp: form.get('no_telp'),
          kelas: form.get('kelas') ? Number(form.get('kelas')) : undefined,
        }),
      })
      formEl.reset()
      setMessage('Pengguna ditambahkan.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Pengguna gagal ditambahkan.')
    }
  }
  async function onUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    const form = new FormData(event.currentTarget)
    try {
      await api(`/api/users/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: form.get('name'),
          username: form.get('username'),
          password: form.get('password') || undefined,
          role: form.get('role'),
          no_telp: form.get('no_telp'),
          kelas: form.get('kelas') ? Number(form.get('kelas')) : undefined,
        }),
      })
      setEditing(null)
      setMessage('Pengguna diperbarui.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Pengguna gagal diperbarui.')
    }
  }
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      {message ? <p className="flash" aria-live="polite">{message}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="ch"><div className="ct">Tambah pengguna</div></div>
        <form onSubmit={onCreate} className="form-grid">
          <div className="field"><label htmlFor="nama">Nama</label><input id="nama" name="name" autoComplete="name" required /></div>
          <div className="field"><label htmlFor="uname">Username</label><input id="uname" name="username" autoComplete="off" spellCheck={false} required /></div>
          <div className="field"><label htmlFor="pass">Password</label><input id="pass" name="password" type="password" autoComplete="new-password" required /></div>
          <div className="field"><label htmlFor="telp">Telepon</label><input id="telp" name="no_telp" type="tel" autoComplete="tel" /></div>
          <div className="field"><label htmlFor="role">Peran</label>
            <select id="role" name="role" defaultValue="guru">
              <option value="admin">Admin</option>
              <option value="kepala">Kepala sekolah</option>
              <option value="guru">Guru</option>
            </select>
          </div>
          <div className="field"><label htmlFor="kelas">Kelas</label>
            <select id="kelas" name="kelas">
              <option value="">Tidak ada</option>
              {kelasData?.kelas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <div className="actions full"><button type="submit" className="btn bp">Tambah pengguna</button></div>
        </form>
      </div>
      <div className="card">
        <div className="tw">
          <table>
            <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Kelas</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {data?.users.map((user) => (
                <tr key={String(user.id)}>
                  <td data-label="Nama">{String(user.name)}</td>
                  <td data-label="Username">{String(user.username)}</td>
                  <td data-label="Peran">{user.role === 'kepala' ? 'Kepala sekolah' : user.role === 'guru' ? 'Guru' : 'Admin'}</td>
                  <td data-label="Kelas">{user.role === 'guru' ? String(user.kelas_name ?? 'Belum ada kelas') : '-'}</td>
                  <td data-label="Status">{Number(user.active) === 1 ? <span className="bdg bok">Aktif</span> : <span className="bdg bdr">Nonaktif</span>}</td>
                  <td data-label="Aksi">
                    <div className="actions">
                      {user.reset_code ? (
                        <>
                          <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/users/${user.id}/approve-reset`, { method: 'PUT' }); await reload() }}>Setujui {String(user.reset_code)}</button>
                          <button type="button" className="btn bd bsm" onClick={async () => { await api(`/api/users/${user.id}/reject-reset`, { method: 'PUT' }); await reload() }}>Tolak</button>
                        </>
                      ) : null}
                      <button type="button" className="btn bo bsm" onClick={() => setEditing(user)}>Edit</button>
                      {user.role !== 'admin' && Number(user.active) === 1 ? <button type="button" className="btn bd bsm" onClick={() => setPendingDelete(user)}>Hapus</button> : null}
                      {Number(user.active) !== 1 ? <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/users/${user.id}/aktif`, { method: 'PUT' }); await reload() }}>Aktifkan</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editing ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
          <form className="modal-card" onSubmit={onUpdate}>
            <h2 id="edit-user-title">Edit pengguna</h2>
            <div className="field"><label htmlFor="edit-nama">Nama</label><input id="edit-nama" name="name" defaultValue={String(editing.name)} required /></div>
            <div className="field"><label htmlFor="edit-uname">Username</label><input id="edit-uname" name="username" defaultValue={String(editing.username)} spellCheck={false} required /></div>
            <div className="field"><label htmlFor="edit-pass">Password baru</label><input id="edit-pass" name="password" type="password" autoComplete="new-password" /></div>
            <div className="field"><label htmlFor="edit-telp">Telepon</label><input id="edit-telp" name="no_telp" type="tel" defaultValue={String(editing.no_telp ?? '')} /></div>
            <div className="field"><label htmlFor="edit-role">Peran</label>
              <select id="edit-role" name="role" defaultValue={String(editing.role)}>
                <option value="admin">Admin</option>
                <option value="kepala">Kepala sekolah</option>
                <option value="guru">Guru</option>
              </select>
            </div>
            <div className="field"><label htmlFor="edit-kelas">Kelas</label>
              <select id="edit-kelas" name="kelas" defaultValue={String(editing.kelas_id ?? '')}>
                <option value="">Tidak ada</option>
                {kelasData?.kelas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn bo" onClick={() => setEditing(null)}>Batal</button>
              <button type="submit" className="btn bp">Simpan perubahan</button>
            </div>
          </form>
        </div>
      ) : null}
      {pendingDelete ? (
        <ConfirmDialog
          title="Hapus pengguna"
          text={`${String(pendingDelete.name)} akan dihapus beserta RPP dan laporannya.`}
          confirmLabel="Hapus pengguna"
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            await api(`/api/users/${pendingDelete.id}`, { method: 'DELETE' })
            setPendingDelete(null)
            await reload()
          }}
        />
      ) : null}
    </section>
  )
}

function TahunAjaran() {
  const { data, error, reload } = useLoad<{ tahun_ajaran: Array<{ id: number; name: string; semester: number; active: number }> }>('/api/tahun-ajaran')
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <form className="form-grid" onSubmit={async (event) => {
          event.preventDefault()
          const formEl = event.currentTarget
          const form = new FormData(formEl)
          await api('/api/tahun-ajaran', { method: 'POST', body: JSON.stringify({ name: form.get('name'), semester: Number(form.get('semester')) }) })
          formEl.reset()
          await reload()
        }}>
          <div className="field"><label htmlFor="ta-name">Nama tahun ajaran</label><input id="ta-name" name="name" placeholder="2026/2027…" required /></div>
          <div className="field"><label htmlFor="ta-sem">Semester</label><select id="ta-sem" name="semester"><option value="1">Ganjil</option><option value="2">Genap</option></select></div>
          <div className="actions full"><button type="submit" className="btn bp">Tambah tahun ajaran</button></div>
        </form>
      </div>
      <div className="card">
        {(data?.tahun_ajaran.length ?? 0) === 0 ? <EmptyState title="Belum ada tahun ajaran" text="Tambahkan tahun ajaran, lalu aktifkan yang sedang berjalan." /> : (
          <div className="tw">
            <table>
              <thead><tr><th>Nama</th><th>Semester</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {data?.tahun_ajaran.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Nama">{item.name}</td>
                    <td data-label="Semester">{item.semester === 1 ? 'Ganjil' : 'Genap'}</td>
                    <td data-label="Status">{item.active ? <span className="bdg bok">Aktif</span> : <span className="bdg bdr">Tidak aktif</span>}</td>
                    <td data-label="Aksi">{!item.active ? <button type="button" className="btn bo bsm" onClick={async () => { await api(`/api/tahun-ajaran/${item.id}/aktif`, { method: 'PUT' }); await reload() }}>Aktifkan</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

function DataSekolah() {
  const { data, error, reload } = useLoad<{ sekolah: { name: string; npsn: string; no_telp: string; alamat: string } | null }>('/api/data-sekolah')
  const sekolah = data?.sekolah
  const [message, setMessage] = useState('')
  if (!data && !error) return <p>Memuat data sekolah…</p>
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      {message ? <p className="flash" aria-live="polite">{message}</p> : null}
      <div className="card">
        <form key={sekolah?.npsn ?? 'baru'} className="form-grid" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          await api('/api/data-sekolah', { method: 'PUT', body: JSON.stringify(Object.fromEntries(form)) })
          setMessage('Data sekolah disimpan.')
          await reload()
        }}>
          <div className="field"><label htmlFor="sch-name">Nama sekolah</label><input id="sch-name" name="name" autoComplete="organization" defaultValue={sekolah?.name} required /></div>
          <div className="field"><label htmlFor="sch-npsn">NPSN</label><input id="sch-npsn" name="npsn" autoComplete="off" defaultValue={sekolah?.npsn} required /></div>
          <div className="field"><label htmlFor="sch-telp">Telepon</label><input id="sch-telp" name="no_telp" type="tel" autoComplete="tel" defaultValue={sekolah?.no_telp} /></div>
          <div className="field full"><label htmlFor="sch-alamat">Alamat</label><textarea id="sch-alamat" name="alamat" autoComplete="street-address" defaultValue={sekolah?.alamat} required /></div>
          <div className="actions full"><button type="submit" className="btn bp">Simpan data sekolah</button></div>
        </form>
      </div>
    </section>
  )
}

function TemaPage() {
  const { data, error, reload } = useLoad<{ temas: Array<{ id: number; name: string; status: string; alasan_edit?: string | null; sub_temas: Array<{ id: number; name: string; minggu_ke: number; status: string; alasan_edit?: string | null }> }> }>('/api/tema')
  const [pendingDelete, setPendingDelete] = useState<{ type: 'tema' | 'sub'; id: number; name: string } | null>(null)
  const [editing, setEditing] = useState<{ type: 'tema' | 'sub'; id: number; name: string; minggu_ke?: number } | null>(null)
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="ch"><div><div className="ct">Tema baru</div><div className="cs">Satu tema minimal punya satu subtema.</div></div></div>
        <form className="form-grid" onSubmit={async (event) => {
          event.preventDefault()
          const formEl = event.currentTarget
          const form = new FormData(formEl)
          await api('/api/tema', { method: 'POST', body: JSON.stringify({ name: form.get('name'), semester: Number(form.get('semester')), sub_tema: [{ name: form.get('sub'), minggu_ke: Number(form.get('minggu')) }] }) })
          formEl.reset()
          await reload()
        }}>
          <div className="field"><label htmlFor="tema-name">Nama tema</label><input id="tema-name" name="name" required /></div>
          <div className="field"><label htmlFor="tema-sem">Semester</label><select id="tema-sem" name="semester"><option value="1">Ganjil</option><option value="2">Genap</option></select></div>
          <div className="field"><label htmlFor="tema-sub">Subtema pertama</label><input id="tema-sub" name="sub" required /></div>
          <div className="field"><label htmlFor="tema-minggu">Minggu ke</label><input id="tema-minggu" name="minggu" type="number" min={1} max={17} defaultValue={1} /></div>
          <div className="actions full"><button type="submit" className="btn bp">Simpan tema</button></div>
        </form>
      </div>
      {(data?.temas.length ?? 0) === 0 ? <div className="card"><EmptyState title="Belum ada tema" text="Buat tema pertama untuk tahun ajaran aktif." /></div> : data?.temas.map((tema) => (
        <article key={tema.id} className="card" style={{ marginBottom: 12 }}>
          <div className="ch">
            <div>
              <div className="ct">{tema.name}</div>
              <div className="cs"><StatusBadge status={tema.status} /></div>
              {tema.status === 'dikembalikan' && tema.alasan_edit ? <div className="note">Alasan pengembalian: {tema.alasan_edit}</div> : null}
            </div>
            <div className="actions">
              {['draft', 'dikembalikan'].includes(tema.status) ? (
                <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/tema/${tema.id}/ajukan`, { method: 'POST' }); await reload() }}>Ajukan tema</button>
              ) : null}
              <button type="button" className="btn bo bsm" onClick={() => setEditing({ type: 'tema', id: tema.id, name: tema.name })}>Edit tema</button>
              {tema.status === 'draft' ? <button type="button" className="btn bd bsm" onClick={() => setPendingDelete({ type: 'tema', id: tema.id, name: tema.name })}>Hapus tema</button> : null}
            </div>
          </div>
          <ul className="subtema-list">{tema.sub_temas.map((sub) => (
            <li key={sub.id}>
              <span>Minggu {sub.minggu_ke}: {sub.name}{sub.status === 'dikembalikan' && sub.alasan_edit ? ` — ${sub.alasan_edit}` : ''}</span>
              <div className="actions">
                <StatusBadge status={sub.status} />
                <button type="button" className="btn bo bxs" onClick={() => setEditing({ type: 'sub', id: sub.id, name: sub.name, minggu_ke: sub.minggu_ke })}>Edit</button>
                {sub.status === 'draft' ? <button type="button" className="btn bd bxs" onClick={() => setPendingDelete({ type: 'sub', id: sub.id, name: sub.name })}>Hapus</button> : null}
              </div>
            </li>
          ))}</ul>
          <form className="form-grid" style={{ marginTop: 12 }} onSubmit={async (event) => {
            event.preventDefault()
            const formEl = event.currentTarget
            const form = new FormData(formEl)
            await api(`/api/tema/${tema.id}/sub-tema`, { method: 'POST', body: JSON.stringify({ name: form.get('sub'), minggu_ke: Number(form.get('minggu')) }) })
            formEl.reset()
            await reload()
          }}>
            <div className="field"><label htmlFor={`sub-${tema.id}`}>Tambah subtema</label><input id={`sub-${tema.id}`} name="sub" required /></div>
            <div className="field"><label htmlFor={`minggu-${tema.id}`}>Minggu ke</label><input id={`minggu-${tema.id}`} name="minggu" type="number" min={1} max={17} defaultValue={1} /></div>
            <div className="actions full"><button type="submit" className="btn bo">Tambah subtema</button></div>
          </form>
        </article>
      ))}
      {editing ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-tema-title">
          <form className="modal-card" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            if (editing.type === 'tema') {
              await api(`/api/tema/${editing.id}`, { method: 'PUT', body: JSON.stringify({ name: form.get('name') }) })
            } else {
              await api(`/api/sub-tema/${editing.id}`, { method: 'PUT', body: JSON.stringify({ name: form.get('name'), minggu_ke: Number(form.get('minggu')) }) })
            }
            setEditing(null)
            await reload()
          }}>
            <h2 id="edit-tema-title">{editing.type === 'tema' ? 'Edit tema' : 'Edit subtema'}</h2>
            <div className="field"><label htmlFor="edit-tema-name">Nama</label><input id="edit-tema-name" name="name" defaultValue={editing.name} required /></div>
            {editing.type === 'sub' ? <div className="field"><label htmlFor="edit-tema-minggu">Minggu ke</label><input id="edit-tema-minggu" name="minggu" type="number" min={1} max={17} defaultValue={editing.minggu_ke} /></div> : null}
            <div className="modal-actions">
              <button type="button" className="btn bo" onClick={() => setEditing(null)}>Batal</button>
              <button type="submit" className="btn bp">Simpan perubahan</button>
            </div>
          </form>
        </div>
      ) : null}
      {pendingDelete ? (
        <ConfirmDialog
          title={pendingDelete.type === 'tema' ? 'Hapus tema' : 'Hapus subtema'}
          text={`${pendingDelete.name} akan dihapus beserta RPP terkait.`}
          confirmLabel={pendingDelete.type === 'tema' ? 'Hapus tema' : 'Hapus subtema'}
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            await api(pendingDelete.type === 'tema' ? `/api/tema/${pendingDelete.id}` : `/api/sub-tema/${pendingDelete.id}`, { method: 'DELETE' })
            setPendingDelete(null)
            await reload()
          }}
        />
      ) : null}
    </section>
  )
}

function RppTable({ rows }: { rows: Array<Record<string, unknown>> }) {
  return (
    <div className="tw">
      <table>
        <thead><tr><th>Minggu</th><th>Tema</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          {rows.map((rpp) => (
            <tr key={String(rpp.id)}>
              <td data-label="Minggu">{String(rpp.minggu_ke)}</td>
              <td data-label="Tema">{String(rpp.tema_name)}<div className="cs">{String(rpp.sub_tema_name)}</div></td>
              <td data-label="Status">
                <StatusBadge status={String(rpp.status)} />
                {rpp.status === 'dikembalikan' && rpp.catatan_kepala ? <div className="cs">{String(rpp.catatan_kepala)}</div> : null}
              </td>
              <td data-label="Aksi"><Link className="btn bo bsm" to={`/rpp/${rpp.id}`}>{['draft', 'dikembalikan'].includes(String(rpp.status)) ? 'Isi RPP' : 'Lihat RPP'}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Accordion({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(Boolean(defaultOpen))
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <button type="button" className="accordion-btn" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <div className="ct">{title}</div>
        <span className={`accordion-icon${open ? ' open' : ''}`} aria-hidden="true">▼</span>
      </button>
      {open ? <div style={{ marginTop: 12 }}>{children}</div> : null}
    </div>
  )
}

function RppPage({ user }: { user: AuthUser }) {
  const { data, error } = useLoad<{
    rppms: Array<Record<string, unknown>>
    rppm_terisi?: number
    gurus?: Array<{ id: number; name: string; kelas_name: string | null }>
  }>('/api/rpp')
  const groups = new Map<string, Array<Record<string, unknown>>>()
  if (user.role === 'admin') {
    for (const guru of data?.gurus ?? []) {
      groups.set(`${guru.id}`, (data?.rppms ?? []).filter((rpp) => Number(rpp.guru_id) === guru.id))
    }
  } else {
    for (const rpp of data?.rppms ?? []) {
      const key = String(rpp.tema_name)
      groups.set(key, [...(groups.get(key) ?? []), rpp])
    }
  }
  const terisi = data?.rppm_terisi ?? 0
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      {user.role === 'guru' ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="cs">RPP selesai ({terisi} dari 17)</div>
          <div className="progress-track" aria-hidden="true"><div className="progress-fill" style={{ width: `${Math.min(100, (terisi / 17) * 100)}%` }} /></div>
        </div>
      ) : null}
      {user.role === 'admin' ? (
        (data?.gurus?.length ?? 0) === 0 ? <div className="card"><EmptyState title="Belum ada guru" text="Tambahkan guru aktif agar RPP bisa disusun." /></div> : (data?.gurus ?? []).map((guru, index) => (
          <Accordion key={guru.id} title={`${guru.name} - ${guru.kelas_name ?? 'Belum ada kelas'}`} defaultOpen={index === 0}>
            {(groups.get(String(guru.id)) ?? []).length === 0 ? <EmptyState title="Belum ada RPP" text="Guru ini belum memiliki RPP pada tahun ajaran aktif." /> : <RppTable rows={groups.get(String(guru.id)) ?? []} />}
          </Accordion>
        ))
      ) : (data?.rppms.length ?? 0) === 0 ? <div className="card"><EmptyState title="Belum ada RPP" text="RPP muncul setelah tema dan subtema disetujui kepala sekolah." /></div> : [...groups.entries()].map(([title, rows], index) => (
        <Accordion key={title} title={title} defaultOpen={index === 0}>
          <RppTable rows={rows} />
        </Accordion>
      ))}
    </section>
  )
}

const RPP_FIELDS: Array<[string, string]> = [
  ['tujuan', 'Tujuan pembelajaran'],
  ['capaian', 'Capaian perkembangan'],
  ['kegiatan_pembuka', 'Kegiatan pembuka'],
  ['kegiatan_inti', 'Kegiatan inti'],
  ['recalling', 'Recalling'],
  ['kegiatan_penutup', 'Kegiatan penutup'],
  ['rencana_penilaian', 'Rencana penilaian'],
]

function RppDetail({ user }: { user: AuthUser }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, error, reload } = useLoad<{ rpp: Record<string, unknown> }>(`/api/rpp/${id}`)
  const rpp = data?.rpp
  const [pendingDelete, setPendingDelete] = useState(false)
  const editable = Boolean(rpp && (user.role === 'admin' || (user.role === 'guru' && ['draft', 'dikembalikan'].includes(String(rpp.status)))))
  if (error) return <p className="flash err" role="alert">{error}</p>
  if (!rpp) return <p>Memuat RPP…</p>
  return (
    <section>
      <div className="card">
        <div className="ch">
          <div>
            <div className="ct">{String(rpp.tema_name)}</div>
            <div className="cs">{String(rpp.sub_tema_name)}, minggu {String(rpp.minggu_ke)}</div>
            <div className="cs"><StatusBadge status={String(rpp.status)} /></div>
          </div>
          <div className="actions">
            {rpp.status === 'disetujui' ? (
              <button type="button" className="btn bp" onClick={async () => {
                const blob = await api(`/api/rpp/${id}/pdf`) as Blob
                window.open(URL.createObjectURL(blob), '_blank')
              }}>Cetak PDF</button>
            ) : null}
            {rpp.status !== 'disetujui' && (user.role === 'admin' || user.role === 'guru') ? (
              <button type="button" className="btn bd" onClick={() => setPendingDelete(true)}>Hapus RPP</button>
            ) : null}
          </div>
        </div>
        {rpp.catatan_kepala ? <div className="note">Catatan kepala sekolah: {String(rpp.catatan_kepala)}</div> : null}
        <div className="form-grid identity-grid" style={{ marginBottom: 16 }}>
          <div className="field"><label htmlFor="rpp-guru">Nama guru</label><input id="rpp-guru" readOnly value={String(rpp.guru_name ?? '')} /></div>
          <div className="field"><label htmlFor="rpp-kelas">Kelas</label><input id="rpp-kelas" readOnly value={String(rpp.kelas_name ?? '-')} /></div>
          <div className="field"><label htmlFor="rpp-tema">Tema</label><input id="rpp-tema" readOnly value={String(rpp.tema_name ?? '-')} /></div>
          <div className="field"><label htmlFor="rpp-sub">Subtema</label><input id="rpp-sub" readOnly value={String(rpp.sub_tema_name ?? '-')} /></div>
          <div className="field"><label htmlFor="rpp-minggu">Minggu ke</label><input id="rpp-minggu" readOnly value={String(rpp.minggu_ke ?? '')} /></div>
          <div className="field"><label htmlFor="rpp-ta">Tahun ajaran</label><input id="rpp-ta" readOnly value={String(rpp.tahun_ajaran_name ?? '-')} /></div>
          <div className="field"><label htmlFor="rpp-sem">Semester</label><input id="rpp-sem" readOnly value={Number(rpp.semester) === 1 ? 'Ganjil' : Number(rpp.semester) === 2 ? 'Genap' : String(rpp.semester ?? '-')} /></div>
        </div>
        {editable ? (
          <form className="form-grid" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft'
            await api(`/api/rpp/${id}`, { method: 'PUT', body: JSON.stringify({ ...Object.fromEntries(form), action }) })
            await reload()
          }}>
            <div className="field"><label htmlFor="tgl">Hari/Tanggal</label><input id="tgl" name="tanggal_dibuat" type="date" defaultValue={String(rpp.tanggal_dibuat ?? '').slice(0, 10)} /></div>
            {RPP_FIELDS.map(([name, label]) => (
              <div className="field full" key={name}>
                <label htmlFor={name}>{label}</label>
                <textarea id={name} name={name} defaultValue={String(rpp[name] ?? '')} />
              </div>
            ))}
            <div className="actions full">
              <button type="submit" className="btn bo" value="draft">Simpan draft</button>
              {user.role === 'guru' ? <button type="submit" className="btn bp" value="ajukan">Ajukan RPP</button> : null}
            </div>
          </form>
        ) : (
          <div className="doc">
            <section>
              <h2>Tanggal dibuat</h2>
              <p>{formatDate(String(rpp.tanggal_dibuat ?? '')) || 'Belum diisi'}</p>
            </section>
            {RPP_FIELDS.map(([name, label]) => (
              <section key={name}>
                <h2>{label}</h2>
                <p>{String(rpp[name] ?? '').trim() || 'Belum diisi'}</p>
              </section>
            ))}
          </div>
        )}
      </div>
      {pendingDelete ? (
        <ConfirmDialog
          title="Hapus RPP"
          text="RPP ini akan dihapus. Draft baru bisa dibuat lagi setelah subtema tetap disetujui."
          confirmLabel="Hapus RPP"
          onCancel={() => setPendingDelete(false)}
          onConfirm={async () => {
            await api(`/api/rpp/${id}`, { method: 'DELETE' })
            navigate('/rpp')
          }}
        />
      ) : null}
    </section>
  )
}

function LaporanPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const { data, error } = useLoad<{ laporans: Array<Record<string, unknown>>; stats?: { total: number; disetujui: number; menunggu: number } }>(`/api/laporan${query}`)
  const groups = new Map<string, Array<Record<string, unknown>>>()
  for (const item of data?.laporans ?? []) {
    const key = String(item.tema_name ?? 'Belum ada tema')
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="stat-row">
          <div><strong>{data?.stats?.total ?? 0}</strong><span className="cs">Total laporan</span></div>
          <div><strong>{data?.stats?.disetujui ?? 0}</strong><span className="cs">Disetujui</span></div>
          <div><strong>{data?.stats?.menunggu ?? 0}</strong><span className="cs">Menunggu validasi</span></div>
        </div>
      </div>
      <form className="card filter-bar" style={{ marginBottom: 16 }} onSubmit={(event) => {
        event.preventDefault()
        const params = new URLSearchParams()
        if (search) params.set('search', search)
        if (status) params.set('status', status)
        const next = params.toString()
        setQuery(next ? `?${next}` : '')
      }}>
        <div className="field"><label htmlFor="lap-cari">Cari tema</label><input id="lap-cari" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tema atau subtema" /></div>
        <div className="field"><label htmlFor="lap-status">Status</label>
          <select id="lap-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            <option value="draft">Draft</option>
            <option value="pending">Menunggu</option>
            <option value="disetujui">Disetujui</option>
            <option value="dikembalikan">Dikembalikan</option>
          </select>
        </div>
        <button type="submit" className="btn bo">Filter</button>
      </form>
      {(data?.laporans.length ?? 0) === 0 ? <div className="card"><EmptyState title="Belum ada laporan" text="Laporan muncul setelah RPP minggu itu disetujui." /></div> : [...groups.entries()].map(([title, rows], index) => (
        <Accordion key={title} title={`Tema: ${title}`} defaultOpen={index === 0}>
          <div className="tw">
            <table>
              <thead><tr><th>Minggu</th><th>Tema</th><th>Tanggal</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={String(item.id)}>
                    <td data-label="Minggu">{String(item.minggu_ke)}</td>
                    <td data-label="Tema">{String(item.tema_name)}<div className="cs">{String(item.sub_tema_name)}</div></td>
                    <td data-label="Tanggal">{formatDate(String(item.tanggal ?? '')) || '-'}</td>
                    <td data-label="Status"><StatusBadge status={String(item.status)} /></td>
                    <td data-label="Aksi"><Link className="btn bo bsm" to={`/laporan/${item.id}`}>{['draft', 'dikembalikan'].includes(String(item.status)) ? 'Edit' : 'Lihat'}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Accordion>
      ))}
    </section>
  )
}

function PhotoSlider({ fotos, onOpen, editable, onDelete }: {
  fotos: Array<{ id: number; path: string; jenis: string }>
  onOpen: (path: string) => void
  editable: boolean
  onDelete: (id: number) => void
}) {
  const [index, setIndex] = useState(0)
  if (fotos.length === 0) return null
  const current = fotos[Math.min(index, fotos.length - 1)]
  return (
    <div className="photo-slider">
      <img src={`/uploads/${current.path}`} alt={`Foto ${current.jenis} laporan`} onClick={() => onOpen(current.path)} />
      {fotos.length > 1 ? (
        <>
          <button type="button" className="photo-slider-nav prev" aria-label="Foto sebelumnya" onClick={() => setIndex((value) => (value - 1 + fotos.length) % fotos.length)}>‹</button>
          <button type="button" className="photo-slider-nav next" aria-label="Foto berikutnya" onClick={() => setIndex((value) => (value + 1) % fotos.length)}>›</button>
        </>
      ) : null}
      {editable ? <button type="button" className="btn bd bsm" style={{ position: 'absolute', right: 10, bottom: 10 }} onClick={() => onDelete(current.id)}>Hapus foto</button> : null}
    </div>
  )
}

function LaporanDetail({ user }: { user: AuthUser }) {
  const { id } = useParams()
  const { data, error, reload } = useLoad<{ laporan: Record<string, unknown>; fotos: Array<{ id: number; path: string; jenis: string }> }>(`/api/laporan/${id}`)
  const [pendingDelete, setPendingDelete] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [lightbox, setLightbox] = useState('')
  const editable = user.role === 'guru' && data && !['pending', 'disetujui'].includes(String(data.laporan.status))
  const bersama = data?.fotos.filter((foto) => foto.jenis === 'bersama') ?? []
  const karya = data?.fotos.filter((foto) => foto.jenis === 'karya') ?? []
  if (error) return <p className="flash err" role="alert">{error}</p>
  if (!data) return <p>Memuat laporan…</p>
  return (
    <section>
      {message ? <p className="flash" aria-live="polite">{message}</p> : null}
      <div className="card">
        <div className="ch">
          <div>
            <div className="ct">{String(data.laporan.tema_name ?? 'Laporan pelaksanaan')}</div>
            <div className="cs">{String(data.laporan.sub_tema_name ?? '')}{data.laporan.minggu_ke ? `, minggu ${String(data.laporan.minggu_ke)}` : ''}</div>
          </div>
          <StatusBadge status={String(data.laporan.status)} />
        </div>
        {data.laporan.catatan_kepala ? <div className="note">Catatan kepala sekolah: {String(data.laporan.catatan_kepala)}</div> : null}
        {editable ? (
          <form className="form-grid" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft'
            try {
              await api(`/api/laporan/${id}`, { method: 'POST', body: JSON.stringify({ tanggal: form.get('tanggal'), keterangan_singkat: form.get('keterangan_singkat'), action }) })
              setMessage(action === 'send' ? 'Laporan dikirim.' : 'Draft laporan disimpan.')
              await reload()
            } catch (err) {
              setMessage(err instanceof Error ? err.message : 'Laporan gagal disimpan.')
            }
          }}>
            <div className="field"><label htmlFor="lap-tgl">Tanggal</label><input id="lap-tgl" name="tanggal" type="date" required defaultValue={String(data.laporan.tanggal ?? '').slice(0, 10)} /></div>
            <div className="field full"><label htmlFor="lap-ket">Keterangan singkat</label><textarea id="lap-ket" name="keterangan_singkat" required defaultValue={String(data.laporan.keterangan_singkat ?? '')} /></div>
            <div className="actions full">
              <button type="submit" className="btn bo" value="draft">Simpan draft</button>
              <button type="submit" className="btn bp" value="send">Kirim laporan</button>
            </div>
          </form>
        ) : (
          <div className="form-grid">
            <div className="field"><div className="cs">Tanggal</div><div>{formatDate(String(data.laporan.tanggal ?? '')) || 'Belum diisi'}</div></div>
            <div className="field full"><div className="cs">Keterangan singkat</div><div>{String(data.laporan.keterangan_singkat ?? 'Belum diisi')}</div></div>
          </div>
        )}
        {editable ? (
          <div className="form-grid" style={{ marginTop: 18 }}>
            <form className="field" onSubmit={async (event) => {
              event.preventDefault()
              const formEl = event.currentTarget
              const form = new FormData(formEl)
              try {
                await api(`/api/laporan/${id}/foto`, { method: 'POST', body: form })
                formEl.reset()
                setMessage('Foto bersama diunggah.')
                await reload()
              } catch (err) {
                setMessage(err instanceof Error ? err.message : 'Foto gagal diunggah.')
              }
            }}>
              <label htmlFor="foto-bersama">Foto bersama</label>
              <input id="foto-bersama" name="foto_bersama" type="file" accept="image/jpeg,image/png,image/gif" multiple required />
              <button type="submit" className="btn bo">Unggah foto bersama</button>
            </form>
            <form className="field" onSubmit={async (event) => {
              event.preventDefault()
              const formEl = event.currentTarget
              const form = new FormData(formEl)
              try {
                await api(`/api/laporan/${id}/foto`, { method: 'POST', body: form })
                formEl.reset()
                setMessage('Foto hasil karya diunggah.')
                await reload()
              } catch (err) {
                setMessage(err instanceof Error ? err.message : 'Foto gagal diunggah.')
              }
            }}>
              <label htmlFor="foto-karya">Hasil karya</label>
              <input id="foto-karya" name="foto_karya" type="file" accept="image/jpeg,image/png,image/gif" multiple required />
              <button type="submit" className="btn bo">Unggah hasil karya</button>
            </form>
          </div>
        ) : null}
        <div className="form-grid" style={{ marginTop: 16 }}>
          <div>
            <div className="cs">Foto bersama</div>
            {bersama.length === 0 ? <EmptyState title="Belum ada foto bersama" text={editable ? 'Unggah satu atau beberapa foto kegiatan.' : 'Laporan ini tidak memiliki foto bersama.'} /> : <PhotoSlider fotos={bersama} onOpen={setLightbox} editable={Boolean(editable)} onDelete={setPendingDelete} />}
          </div>
          <div>
            <div className="cs">Hasil karya</div>
            {karya.length === 0 ? <EmptyState title="Belum ada hasil karya" text={editable ? 'Unggah foto hasil karya anak.' : 'Laporan ini tidak memiliki foto hasil karya.'} /> : <PhotoSlider fotos={karya} onOpen={setLightbox} editable={Boolean(editable)} onDelete={setPendingDelete} />}
          </div>
        </div>
        {user.role === 'kepala' && data.laporan.status === 'pending' ? (
          <div className="actions">
            <button type="button" className="btn bp" onClick={async () => { await api(`/api/validasi/laporan/${id}/setujui`, { method: 'PUT' }); setMessage('Laporan disetujui.'); await reload() }}>Setujui laporan</button>
            <ReturnBox id={`detail-laporan-${id}`} onReturn={async (catatan) => { await api(`/api/validasi/laporan/${id}/kembalikan`, { method: 'PUT', body: JSON.stringify({ catatan }) }); setMessage('Laporan dikembalikan.'); await reload() }} />
          </div>
        ) : null}
      </div>
      {lightbox ? (
        <button type="button" className="lightbox" aria-label="Tutup pratinjau foto" onClick={() => setLightbox('')}>
          <img src={`/uploads/${lightbox}`} alt="Pratinjau foto laporan" />
        </button>
      ) : null}
      {pendingDelete ? (
        <ConfirmDialog
          title="Hapus foto"
          text="Foto ini akan dihapus dari laporan. Tindakan ini tidak bisa dibatalkan."
          confirmLabel="Hapus foto"
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            await api(`/api/laporan/foto/${pendingDelete}`, { method: 'DELETE' })
            setPendingDelete(null)
            await reload()
          }}
        />
      ) : null}
    </section>
  )
}

function ReturnBox({ id, onReturn }: { id: string; onReturn: (catatan: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [catatan, setCatatan] = useState('')
  const fieldId = `catatan-${id}`
  if (!open) return <button type="button" className="btn bd bsm" onClick={() => setOpen(true)}>Kembalikan</button>
  return (
    <form className="field" onSubmit={async (event) => { event.preventDefault(); await onReturn(catatan); setOpen(false); setCatatan('') }}>
      <label htmlFor={fieldId}>Catatan pengembalian</label>
      <textarea id={fieldId} value={catatan} onChange={(e) => setCatatan(e.target.value)} required />
      <div className="actions">
        <button type="submit" className="btn bd bsm">Kirim catatan</button>
        <button type="button" className="btn bo bsm" onClick={() => setOpen(false)}>Batal</button>
      </div>
    </form>
  )
}

function ValidasiTema() {
  const { data, error, reload } = useLoad<{
    pending: Array<{ id: number; name: string; status: string; sub_temas: Array<{ id: number; name: string; status: string }> }>
    history: Array<{ id: number; name: string; status: string; sub_temas: Array<{ id: number; name: string; status: string }> }>
  }>('/api/validasi/tema')
  const [tab, setTab] = useState<'pending' | 'history'>('pending')
  const list = tab === 'pending' ? data?.pending ?? [] : data?.history ?? []
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="tabs">
        <button type="button" className={`btn bo${tab === 'pending' ? ' on' : ''}`} onClick={() => setTab('pending')}>Menunggu</button>
        <button type="button" className={`btn bo${tab === 'history' ? ' on' : ''}`} onClick={() => setTab('history')}>Riwayat</button>
      </div>
      {list.length === 0 ? <div className="card"><EmptyState title={tab === 'pending' ? 'Tidak ada tema untuk divalidasi' : 'Belum ada riwayat tema'} text={tab === 'pending' ? 'Tema yang diajukan guru akan muncul di sini.' : 'Tema yang sudah disetujui akan muncul di tab ini.'} /></div> : list.map((tema) => (
        <article key={tema.id} className="card" style={{ marginBottom: 12 }}>
          <div className="ch">
            <div><div className="ct">{tema.name}</div><StatusBadge status={tema.status} /></div>
            {tema.status === 'pending' ? (
              <div className="actions">
                <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/validasi/tema/${tema.id}/setujui`, { method: 'PUT' }); await reload() }}>Setujui tema</button>
                <ReturnBox id={`tema-${tema.id}`} onReturn={async (catatan) => { await api(`/api/validasi/tema/${tema.id}/kembalikan`, { method: 'PUT', body: JSON.stringify({ catatan }) }); await reload() }} />
              </div>
            ) : null}
          </div>
          {tema.sub_temas.map((sub) => (
            <div key={sub.id} className="kom-item">
              <div className="kom-author">{sub.name}</div>
              <StatusBadge status={sub.status} />
              {sub.status === 'pending' ? (
                <div className="actions">
                  <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/validasi/sub-tema/${sub.id}/setujui`, { method: 'PUT' }); await reload() }}>Setujui subtema</button>
                  <ReturnBox id={`sub-${sub.id}`} onReturn={async (catatan) => { await api(`/api/validasi/sub-tema/${sub.id}/kembalikan`, { method: 'PUT', body: JSON.stringify({ catatan }) }); await reload() }} />
                </div>
              ) : null}
            </div>
          ))}
        </article>
      ))}
    </section>
  )
}

function ValidasiRpp() {
  const { data, error, reload } = useLoad<{ rppms: Array<Record<string, unknown>> }>('/api/validasi/rpp')
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card">
        {(data?.rppms.length ?? 0) === 0 ? <EmptyState title="Tidak ada RPP menunggu" text="RPP yang diajukan guru akan muncul di daftar ini." /> : (
          <div className="tw">
            <table>
              <thead><tr><th>Guru</th><th>Tema</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {data?.rppms.map((rpp) => (
                  <tr key={String(rpp.id)}>
                    <td data-label="Guru">{String(rpp.guru_name)}<div className="cs">Minggu {String(rpp.minggu_ke)}</div></td>
                    <td data-label="Tema">{String(rpp.tema_name)}<div className="cs">{String(rpp.sub_tema_name)}</div></td>
                    <td data-label="Status"><StatusBadge status={String(rpp.status)} /></td>
                    <td data-label="Aksi">
                      <div className="actions">
                        <Link className="btn bo bsm" to={`/rpp/${rpp.id}`}>Lihat RPP</Link>
                        {rpp.status === 'pending' ? (
                          <>
                            <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/validasi/rpp/${rpp.id}/setujui`, { method: 'PUT' }); await reload() }}>Setujui</button>
                            <ReturnBox id={`rpp-${rpp.id}`} onReturn={async (catatan) => { await api(`/api/validasi/rpp/${rpp.id}/kembalikan`, { method: 'PUT', body: JSON.stringify({ catatan }) }); await reload() }} />
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

function ValidasiLaporan() {
  const { data, error, reload } = useLoad<{ laporans: Array<Record<string, unknown>>; stats?: { pending: number; disetujui: number } }>('/api/validasi/laporan')
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="stat-row">
          <div><strong>{data?.stats?.pending ?? 0}</strong><span className="cs">Menunggu validasi</span></div>
          <div><strong>{data?.stats?.disetujui ?? 0}</strong><span className="cs">Disetujui</span></div>
        </div>
      </div>
      <div className="card">
        {(data?.laporans.length ?? 0) === 0 ? <EmptyState title="Tidak ada laporan menunggu" text="Laporan yang dikirim guru akan muncul di sini." /> : (
          <div className="tw">
            <table>
              <thead><tr><th>Guru</th><th>Minggu</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {data?.laporans.map((item) => (
                  <tr key={String(item.id)}>
                    <td data-label="Guru">{String(item.guru_name)}</td>
                    <td data-label="Minggu">{String(item.minggu_ke)}</td>
                    <td data-label="Status"><StatusBadge status={String(item.status)} /></td>
                    <td data-label="Aksi">
                      <div className="actions">
                        <Link className="btn bo bsm" to={`/laporan/${item.id}`}>Lihat laporan</Link>
                        {item.status === 'pending' ? (
                          <>
                            <button type="button" className="btn bp bsm" onClick={async () => { await api(`/api/validasi/laporan/${item.id}/setujui`, { method: 'PUT' }); await reload() }}>Setujui</button>
                            <ReturnBox id={`laporan-${item.id}`} onReturn={async (catatan) => { await api(`/api/validasi/laporan/${item.id}/kembalikan`, { method: 'PUT', body: JSON.stringify({ catatan }) }); await reload() }} />
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

function Monitoring() {
  const { data, error } = useLoad<{ guru: Array<{ id: number; name: string; no_telp?: string | null; kelas_name: string | null; progress: number; disetujui: number; pending: number; total: number }> }>('/api/monitoring')
  const [cari, setCari] = useState('')
  const gurus = (data?.guru ?? []).filter((guru) => guru.name.toLowerCase().includes(cari.toLowerCase()))
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="field">
          <label htmlFor="cari-guru">Cari nama guru</label>
          <input id="cari-guru" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama guru" />
        </div>
        <p className="cs">{gurus.length} guru aktif</p>
      </div>
      {gurus.length === 0 ? <div className="card"><EmptyState title="Belum ada guru aktif" text="Tidak ada guru yang cocok dengan pencarian ini." /></div> : gurus.map((guru) => (
        <article key={guru.id} className="card guru-card" style={{ marginBottom: 12 }}>
          <div className="guru-card-head">
            <div className="guru-avatar">{guru.name.slice(0, 1).toUpperCase()}</div>
            <div>
              <div className="ct">{guru.name}</div>
              <div className="cs">{guru.kelas_name ?? 'Belum ada kelas'}{guru.no_telp ? ` • ${guru.no_telp}` : ''}</div>
            </div>
          </div>
          <div className="stat-row">
            <div><strong>{Number(guru.total ?? 0)}</strong><span className="cs">Total RPP</span></div>
            <div><strong>{Number(guru.disetujui ?? 0)}</strong><span className="cs">Disetujui</span></div>
            <div><strong>{Number(guru.pending ?? 0)}</strong><span className="cs">Menunggu</span></div>
            <div><strong>{guru.progress}%</strong><span className="cs">Progres</span></div>
          </div>
          <div className="progress-track" aria-hidden="true"><div className="progress-fill" style={{ width: `${guru.progress}%` }} /></div>
        </article>
      ))}
    </section>
  )
}

function Notifikasi() {
  const { data, error, reload } = useLoad<{ notifications: Array<{ id: string; judul: string; pesan: string; dibaca: boolean; created_at?: string; url?: string }> }>('/api/notifications')
  return (
    <section>
      {error ? <p className="flash err" role="alert">{error}</p> : null}
      <div className="card">
        <div className="ch">
          <div className="ct">Kotak masuk</div>
          <button type="button" className="btn bo bsm" onClick={async () => { await api('/api/notifications/baca-semua', { method: 'PUT' }); await reload() }}>Tandai semua dibaca</button>
        </div>
        {(data?.notifications.length ?? 0) === 0 ? <EmptyState title="Belum ada notifikasi" text="Pengajuan dan hasil validasi akan muncul di sini." /> : data?.notifications.map((item) => (
          <div key={item.id} className="kom-item">
            <div className="kom-author">{item.judul}{item.dibaca ? '' : ' (baru)'}</div>
            <div className="kom-text">{item.pesan}</div>
            {item.created_at ? <div className="kom-time">{formatDate(item.created_at)}</div> : null}
            <div className="actions">
              {item.url ? <Link className="btn bo bxs" to={item.url}>Buka</Link> : null}
              {!item.dibaca ? <button type="button" className="btn bo bxs" onClick={async () => { await api(`/api/notifications/${item.id}/baca`, { method: 'PUT' }); await reload() }}>Tandai dibaca</button> : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    me().then(setUser).finally(() => setLoading(false))
  }, [])

  const title = useMemo(() => {
    if (PAGE_META[location.pathname]) return PAGE_META[location.pathname].title
    if (location.pathname.startsWith('/rpp/')) return 'Detail RPP'
    if (location.pathname.startsWith('/laporan/')) return 'Detail laporan'
    return 'SIPENAQI'
  }, [location.pathname])
  useEffect(() => { document.title = `${title} | SIPENAQI` }, [title])

  if (loading) return <p className="ca">Memuat…</p>
  if (!user) return <LoginPage onLogin={(next) => { setUser(next); navigate('/') }} />

  return (
    <Shell user={user} onLogout={async () => { await logout(); setUser(null) }}>
      <Routes>
        <Route path="/" element={<Beranda user={user} />} />
        <Route path="/pengguna" element={<Pengguna />} />
        <Route path="/tahun-ajaran" element={<TahunAjaran />} />
        <Route path="/data-sekolah" element={<DataSekolah />} />
        <Route path="/tema" element={<TemaPage />} />
        <Route path="/rpp" element={<RppPage user={user} />} />
        <Route path="/rpp/:id" element={<RppDetail user={user} />} />
        <Route path="/laporan" element={<LaporanPage />} />
        <Route path="/laporan/:id" element={<LaporanDetail user={user} />} />
        <Route path="/validasi-tema" element={<ValidasiTema />} />
        <Route path="/validasi-rpp" element={<ValidasiRpp />} />
        <Route path="/validasi-laporan" element={<ValidasiLaporan />} />
        <Route path="/monitoring" element={<Monitoring />} />
        <Route path="/notifikasi" element={<Notifikasi />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Shell>
  )
}
