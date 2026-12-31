import { useCallback, useEffect, useState } from 'react'
import { Alert, FlatList, Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import * as ImagePicker from 'expo-image-picker'
import * as Sharing from 'expo-sharing'
import { API_URL, api, getAuthToken, uploadUrl } from './api'
import { useSession } from './session'
import { colors, fonts } from './theme'
import { Badge, Button, Card, ErrorText, Field, Loading, Muted, Row, Screen, Title } from './ui'

type Nav = { navigate: (name: string, params?: object) => void; goBack: () => void }

function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await loader())
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Data gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [loader])
  useEffect(() => { reload().catch(() => undefined) }, [reload])
  return { data, error, loading, reload }
}

export function LoginScreen() {
  const { signIn } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit() {
    setBusy(true)
    setError('')
    try {
      await signIn(username.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Username atau password salah.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 48 }}>
        <Text style={{ fontFamily: fonts.heading, fontSize: 32, color: colors.g7 }}>SI<Text style={{ color: colors.acc }}>PENAQI</Text></Text>
        <Muted>Sistem Perencanaan Qurani Integratif{'\n'}PAUDQu AL-AULIA</Muted>
        <Card>
          <Title>Masuk</Title>
          <Muted>Pakai username dan password akun sekolah.</Muted>
          <Field label="Username" autoCapitalize="none" value={username} onChangeText={setUsername} />
          <Field label="Password" secureTextEntry value={password} onChangeText={setPassword} />
          <ErrorText message={error} />
          <Button label={busy ? 'Memeriksa akun…' : 'Masuk'} onPress={onSubmit} disabled={busy} />
        </Card>
      </ScrollView>
    </Screen>
  )
}

export function HomeScreen({ navigation }: { navigation: Nav }) {
  const { user, signOut } = useSession()
  const loader = useCallback(() => api('/api/beranda'), [])
  const { data, error, loading, reload } = useLoad(loader)
  const stats = (data?.stats ?? {}) as Record<string, number>
  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        <Title>Beranda</Title>
        <Muted>Selamat datang, {user?.name}. Tahun ajaran {data?.tahun_ajaran?.name ?? 'belum diatur'}.</Muted>
        <ErrorText message={error} />
        {Object.entries(stats).map(([key, value]) => (
          <Card key={key}>
            <Text style={{ fontFamily: fonts.heading, fontSize: 24, color: colors.g7 }}>{value}</Text>
            <Muted>{key.replaceAll('_', ' ')}</Muted>
          </Card>
        ))}
        {(data?.antrian?.rpp ?? []).map((item: Record<string, unknown>) => (
          <Pressable key={String(item.id)} onPress={() => navigation.navigate('RppDetail', { id: item.id })}>
            <Card>
              <Text style={{ fontFamily: fonts.bold, color: colors.txt }}>{String(item.tema_name ?? item.guru_name)}</Text>
              <Muted>Minggu {String(item.minggu_ke)}</Muted>
            </Card>
          </Pressable>
        ))}
        <Button label="Keluar" kind="ghost" onPress={() => { signOut().catch(() => undefined) }} />
      </ScrollView>
    </Screen>
  )
}

export function TemaScreen() {
  const loader = useCallback(() => api('/api/tema'), [])
  const { data, error, loading, reload } = useLoad(loader)
  const [name, setName] = useState('')
  const [semester, setSemester] = useState('1')
  const [sub, setSub] = useState('')
  const [minggu, setMinggu] = useState('1')
  const [message, setMessage] = useState('')

  async function createTema() {
    try {
      await api('/api/tema', { method: 'POST', body: JSON.stringify({ name, semester: Number(semester), sub_tema: [{ name: sub, minggu_ke: Number(minggu) }] }) })
      setName(''); setSub(''); setMessage('Tema disimpan sebagai draft.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Tema gagal disimpan.')
    }
  }

  return (
    <Screen>
      <FlatList
        data={data?.temas ?? []}
        keyExtractor={(item: { id: number }) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={(
          <View>
            <Title>Tema dan subtema</Title>
            <ErrorText message={error} />
            {message ? <Muted>{message}</Muted> : null}
            <Card>
              <Field label="Nama tema" value={name} onChangeText={setName} />
              <Field label="Semester" value={semester} onChangeText={setSemester} keyboardType="number-pad" />
              <Field label="Subtema pertama" value={sub} onChangeText={setSub} />
              <Field label="Minggu ke" value={minggu} onChangeText={setMinggu} keyboardType="number-pad" />
              <Button label="Simpan tema" onPress={createTema} />
            </Card>
          </View>
        )}
        renderItem={({ item }: { item: any }) => (
          <Card>
            <Text style={{ fontFamily: fonts.bold, color: colors.txt }}>{item.name}</Text>
            <Badge status={item.status} />
            {item.alasan_edit ? <Muted>{item.alasan_edit}</Muted> : null}
            {item.sub_temas.map((subtema: { id: number; name: string; minggu_ke: number; status: string }) => (
              <Muted key={subtema.id}>Minggu {subtema.minggu_ke}: {subtema.name} ({subtema.status})</Muted>
            ))}
            {item.status === 'draft' || item.status === 'dikembalikan' ? (
              <Button label="Ajukan tema" onPress={async () => { await api(`/api/tema/${item.id}/ajukan`, { method: 'POST' }); await reload() }} />
            ) : null}
          </Card>
        )}
      />
    </Screen>
  )
}

export function RppListScreen({ navigation }: { navigation: Nav }) {
  const loader = useCallback(() => api('/api/rpp'), [])
  const { data, error, loading, reload } = useLoad(loader)
  return (
    <Screen>
      <FlatList
        data={data?.rppms ?? []}
        keyExtractor={(item: { id: number }) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={(
          <View>
            <Title>RPP mingguan</Title>
            {data?.rppm_terisi != null ? <Muted>RPP selesai ({data.rppm_terisi} dari 17)</Muted> : null}
            <ErrorText message={error} />
          </View>
        )}
        ListEmptyComponent={loading ? <Loading /> : <Muted>Belum ada RPP. Subtema harus disetujui dulu.</Muted>}
        renderItem={({ item }: { item: Record<string, unknown> }) => (
          <Pressable onPress={() => navigation.navigate('RppDetail', { id: item.id })}>
            <Card>
              <Text style={{ fontFamily: fonts.bold, color: colors.txt }}>Minggu {String(item.minggu_ke)} · {String(item.tema_name)}</Text>
              <Muted>{String(item.sub_tema_name)} {item.guru_name ? `· ${String(item.guru_name)}` : ''}</Muted>
              <Badge status={String(item.status)} />
            </Card>
          </Pressable>
        )}
      />
    </Screen>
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

export function RppDetailScreen({ route }: { route: { params: { id: number } }; navigation?: Nav }) {
  const { user } = useSession()
  const id = route.params.id
  const loader = useCallback(() => api(`/api/rpp/${id}`), [id])
  const { data, error, loading, reload } = useLoad(loader)
  const rpp = data?.rpp as Record<string, unknown> | undefined
  const [form, setForm] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const editable = Boolean(rpp && (user?.role === 'admin' || (user?.role === 'guru' && ['draft', 'dikembalikan'].includes(String(rpp.status)))))

  useEffect(() => {
    if (!rpp) return
    const next: Record<string, string> = { tanggal_dibuat: String(rpp.tanggal_dibuat ?? '').slice(0, 10) }
    for (const [key] of RPP_FIELDS) next[key] = String(rpp[key] ?? '')
    setForm(next)
  }, [rpp])

  async function save(action: 'draft' | 'ajukan') {
    try {
      await api(`/api/rpp/${id}`, { method: 'PUT', body: JSON.stringify({ ...form, action }) })
      setMessage(action === 'ajukan' ? 'RPP diajukan.' : 'Draft disimpan.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'RPP gagal disimpan.')
    }
  }

  async function openPdf() {
    try {
      const token = getAuthToken()
      const target = `${FileSystem.cacheDirectory}rpp-${id}.pdf`
      const result = await FileSystem.downloadAsync(`${API_URL}/api/rpp/${id}/pdf`, target, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (result.status !== 200) throw new Error('PDF belum bisa dicetak.')
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf' })
      else Alert.alert('PDF tersimpan', result.uri)
    } catch (err) {
      Alert.alert('PDF', err instanceof Error ? err.message : 'PDF gagal dibuka.')
    }
  }

  if (loading && !rpp) return <Screen><Loading /></Screen>
  return (
    <Screen>
      <ScrollView>
        <Title>{String(rpp?.tema_name ?? 'RPP')}</Title>
        <Muted>{String(rpp?.sub_tema_name ?? '')}, minggu {String(rpp?.minggu_ke ?? '')}</Muted>
        {rpp ? <Badge status={String(rpp.status)} /> : null}
        <ErrorText message={error} />
        {message ? <Muted>{message}</Muted> : null}
        {rpp?.catatan_kepala ? <Muted>Catatan kepala: {String(rpp.catatan_kepala)}</Muted> : null}
        {editable ? (
          <Card>
            <Field label="Hari/Tanggal" value={form.tanggal_dibuat ?? ''} onChangeText={(value) => setForm((prev) => ({ ...prev, tanggal_dibuat: value }))} />
            {RPP_FIELDS.map(([key, label]) => (
              <Field key={key} label={label} multiline value={form[key] ?? ''} onChangeText={(value) => setForm((prev) => ({ ...prev, [key]: value }))} />
            ))}
            <Button label="Simpan draft" kind="ghost" onPress={() => save('draft')} />
            {user?.role === 'guru' ? <Button label="Ajukan RPP" onPress={() => save('ajukan')} /> : null}
          </Card>
        ) : (
          <Card>
            {RPP_FIELDS.map(([key, label]) => (
              <View key={key} style={{ marginBottom: 10 }}>
                <Text style={{ fontFamily: fonts.bold, color: colors.txt }}>{label}</Text>
                <Muted>{String(rpp?.[key] ?? '').trim() || 'Belum diisi'}</Muted>
              </View>
            ))}
          </Card>
        )}
        {rpp?.status === 'disetujui' ? <Button label="Cetak PDF" onPress={openPdf} /> : null}
      </ScrollView>
    </Screen>
  )
}

export function LaporanListScreen({ navigation }: { navigation: Nav }) {
  const loader = useCallback(() => api('/api/laporan'), [])
  const { data, error, loading, reload } = useLoad(loader)
  return (
    <Screen>
      <FlatList
        data={data?.laporans ?? []}
        keyExtractor={(item: { id: number }) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={(
          <View>
            <Title>Laporan RPP</Title>
            <Muted>Total {data?.stats?.total ?? 0}, disetujui {data?.stats?.disetujui ?? 0}, menunggu {data?.stats?.menunggu ?? 0}</Muted>
            <ErrorText message={error} />
          </View>
        )}
        ListEmptyComponent={loading ? <Loading /> : <Muted>Laporan muncul setelah RPP disetujui.</Muted>}
        renderItem={({ item }: { item: Record<string, unknown> }) => (
          <Pressable onPress={() => navigation.navigate('LaporanDetail', { id: item.id })}>
            <Card>
              <Text style={{ fontFamily: fonts.bold, color: colors.txt }}>Minggu {String(item.minggu_ke)} · {String(item.tema_name)}</Text>
              <Muted>{String(item.sub_tema_name)}</Muted>
              <Badge status={String(item.status)} />
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  )
}

export function LaporanDetailScreen({ route }: { route: { params: { id: number } }; navigation?: Nav }) {
  const { user } = useSession()
  const id = route.params.id
  const loader = useCallback(() => api(`/api/laporan/${id}`), [id])
  const { data, error, loading, reload } = useLoad(loader)
  const laporan = data?.laporan as Record<string, unknown> | undefined
  const fotos = (data?.fotos ?? []) as Array<{ id: number; path: string; jenis: string }>
  const [tanggal, setTanggal] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [catatan, setCatatan] = useState('')
  const [message, setMessage] = useState('')
  const editable = Boolean(user?.role === 'guru' && laporan && laporan.status !== 'disetujui')

  useEffect(() => {
    if (!laporan) return
    setTanggal(String(laporan.tanggal ?? '').slice(0, 10))
    setKeterangan(String(laporan.keterangan_singkat ?? ''))
  }, [laporan])

  async function save(action?: 'send') {
    try {
      await api(`/api/laporan/${id}`, { method: 'POST', body: JSON.stringify({ tanggal, keterangan_singkat: keterangan, action }) })
      setMessage(action === 'send' ? 'Laporan dikirim.' : 'Laporan disimpan.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Laporan gagal disimpan.')
    }
  }

  async function upload(jenis: 'bersama' | 'karya') {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true })
    if (picked.canceled) return
    const form = new FormData()
    form.append('jenis', jenis)
    picked.assets.forEach((asset, index) => {
      form.append(jenis === 'karya' ? 'foto_karya' : 'foto_bersama', {
        uri: asset.uri,
        name: asset.fileName ?? `foto-${index}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob)
    })
    try {
      await api(`/api/laporan/${id}/foto`, { method: 'POST', body: form })
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Foto gagal diunggah.')
    }
  }

  async function validate(kind: 'setujui' | 'kembalikan') {
    try {
      await api(`/api/validasi/laporan/${id}/${kind}`, {
        method: 'PUT',
        body: kind === 'kembalikan' ? JSON.stringify({ catatan }) : undefined,
      })
      setMessage(kind === 'setujui' ? 'Laporan disetujui.' : 'Laporan dikembalikan.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Validasi gagal.')
    }
  }

  if (loading && !laporan) return <Screen><Loading /></Screen>
  return (
    <Screen>
      <ScrollView>
        <Title>Laporan minggu {String(laporan?.minggu_ke ?? '')}</Title>
        <Muted>{String(laporan?.tema_name ?? '')} · {String(laporan?.guru_name ?? '')}</Muted>
        {laporan ? <Badge status={String(laporan.status)} /> : null}
        <ErrorText message={error} />
        {message ? <Muted>{message}</Muted> : null}
        {laporan?.catatan_kepala ? <Muted>Catatan kepala: {String(laporan.catatan_kepala)}</Muted> : null}
        <Card>
          {editable ? (
            <>
              <Field label="Tanggal" value={tanggal} onChangeText={setTanggal} />
              <Field label="Keterangan singkat" multiline value={keterangan} onChangeText={setKeterangan} />
              <Button label="Simpan" kind="ghost" onPress={() => save()} />
              <Button label="Kirim laporan" onPress={() => save('send')} />
              <Button label="Unggah foto bersama" kind="ghost" onPress={() => upload('bersama')} />
              <Button label="Unggah hasil karya" kind="ghost" onPress={() => upload('karya')} />
            </>
          ) : (
            <>
              <Muted>Tanggal: {String(laporan?.tanggal ?? '-')}</Muted>
              <Muted>{String(laporan?.keterangan_singkat ?? 'Belum ada keterangan.')}</Muted>
            </>
          )}
        </Card>
        {fotos.map((foto) => (
          <Card key={foto.id}>
            <Muted>{foto.jenis}</Muted>
            <Image source={{ uri: uploadUrl(foto.path) }} style={{ width: '100%', height: 180, borderRadius: 8 }} />
            {editable ? <Button label="Hapus foto" kind="danger" onPress={async () => { await api(`/api/laporan/foto/${foto.id}`, { method: 'DELETE' }); await reload() }} /> : null}
          </Card>
        ))}
        {user?.role === 'kepala' && laporan?.status === 'pending' ? (
          <Card>
            <Button label="Setujui laporan" onPress={() => validate('setujui')} />
            <Field label="Catatan pengembalian" value={catatan} onChangeText={setCatatan} />
            <Button label="Kembalikan laporan" kind="danger" onPress={() => validate('kembalikan')} />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  )
}

export function ValidasiScreen({ navigation }: { navigation: Nav }) {
  const [tab, setTab] = useState<'tema' | 'rpp' | 'laporan'>('tema')
  const temaLoad = useLoad(useCallback(() => api('/api/validasi/tema'), []))
  const rppLoad = useLoad(useCallback(() => api('/api/validasi/rpp'), []))
  const laporanLoad = useLoad(useCallback(() => api('/api/validasi/laporan'), []))
  const [catatan, setCatatan] = useState('')
  const [message, setMessage] = useState('')

  async function act(path: string, body?: object) {
    try {
      await api(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined })
      setMessage('Validasi tersimpan.')
      await Promise.all([temaLoad.reload(), rppLoad.reload(), laporanLoad.reload()])
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Validasi gagal.')
    }
  }

  return (
    <Screen>
      <ScrollView>
        <Title>Validasi</Title>
        <Row>
          <Button label="Tema" kind={tab === 'tema' ? 'primary' : 'ghost'} onPress={() => setTab('tema')} />
          <Button label="RPP" kind={tab === 'rpp' ? 'primary' : 'ghost'} onPress={() => setTab('rpp')} />
          <Button label="Laporan" kind={tab === 'laporan' ? 'primary' : 'ghost'} onPress={() => setTab('laporan')} />
        </Row>
        {message ? <Muted>{message}</Muted> : null}
        <Field label="Catatan jika dikembalikan" value={catatan} onChangeText={setCatatan} />
        {tab === 'tema' ? (temaLoad.data?.pending ?? temaLoad.data?.temas ?? []).map((tema: { id: number; name: string; status: string; sub_temas: Array<{ id: number; name: string; status: string }> }) => (
          <Card key={tema.id}>
            <Text style={{ fontFamily: fonts.bold }}>{tema.name}</Text>
            <Badge status={tema.status} />
            {tema.status === 'pending' ? (
              <Row>
                <Button label="Setujui tema" onPress={() => act(`/api/validasi/tema/${tema.id}/setujui`)} />
                <Button label="Kembalikan" kind="danger" onPress={() => act(`/api/validasi/tema/${tema.id}/kembalikan`, { catatan })} />
              </Row>
            ) : null}
            {tema.sub_temas.map((sub) => (
              <View key={sub.id} style={{ marginTop: 8 }}>
                <Muted>{sub.name} · {sub.status}</Muted>
                {sub.status === 'pending' ? (
                  <Row>
                    <Button label="Setujui subtema" onPress={() => act(`/api/validasi/sub-tema/${sub.id}/setujui`)} />
                    <Button label="Kembalikan" kind="danger" onPress={() => act(`/api/validasi/sub-tema/${sub.id}/kembalikan`, { catatan })} />
                  </Row>
                ) : null}
              </View>
            ))}
          </Card>
        )) : null}
        {tab === 'rpp' ? (rppLoad.data?.rppms ?? []).map((rpp: Record<string, unknown>) => (
          <Card key={String(rpp.id)}>
            <Pressable onPress={() => navigation.navigate('RppDetail', { id: rpp.id })}>
              <Text style={{ fontFamily: fonts.bold }}>{String(rpp.guru_name)} · minggu {String(rpp.minggu_ke)}</Text>
              <Muted>{String(rpp.tema_name)}</Muted>
              <Badge status={String(rpp.status)} />
            </Pressable>
            {rpp.status === 'pending' ? (
              <Row>
                <Button label="Setujui" onPress={() => act(`/api/validasi/rpp/${rpp.id}/setujui`)} />
                <Button label="Kembalikan" kind="danger" onPress={() => act(`/api/validasi/rpp/${rpp.id}/kembalikan`, { catatan })} />
              </Row>
            ) : null}
          </Card>
        )) : null}
        {tab === 'laporan' ? (laporanLoad.data?.laporans ?? []).map((item: Record<string, unknown>) => (
          <Pressable key={String(item.id)} onPress={() => navigation.navigate('LaporanDetail', { id: item.id })}>
            <Card>
              <Text style={{ fontFamily: fonts.bold }}>{String(item.guru_name)} · minggu {String(item.minggu_ke)}</Text>
              <Badge status={String(item.status)} />
            </Card>
          </Pressable>
        )) : null}
      </ScrollView>
    </Screen>
  )
}

export function MonitoringScreen() {
  const loader = useCallback(() => api('/api/monitoring'), [])
  const { data, error, loading, reload } = useLoad(loader)
  return (
    <Screen>
      <FlatList
        data={data?.guru ?? []}
        keyExtractor={(item: { id: number }) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={(
          <View>
            <Title>Monitoring guru</Title>
            <Muted>Target {data?.total_minggu ?? 17} minggu.</Muted>
            <ErrorText message={error} />
          </View>
        )}
        renderItem={({ item }: { item: Record<string, unknown> }) => (
          <Card>
            <Text style={{ fontFamily: fonts.bold }}>{String(item.name)}</Text>
            <Muted>{String(item.kelas_name ?? 'Belum ada kelas')} · {String(item.no_telp ?? 'Telepon belum diisi')}</Muted>
            <Muted>Disetujui {String(item.disetujui ?? 0)} · menunggu {String(item.pending ?? 0)} · {String(item.progress ?? 0)}%</Muted>
          </Card>
        )}
      />
    </Screen>
  )
}

export function NotifScreen({ navigation }: { navigation: Nav }) {
  const { user } = useSession()
  const loader = useCallback(() => api('/api/notifications'), [])
  const { data, error, loading, reload } = useLoad(loader)

  function openUrl(url?: string) {
    if (!url) return
    const rpp = url.match(/\/rpp\/(\d+)/)
    const laporan = url.match(/\/laporan\/(\d+)/)
    if (rpp) navigation.navigate('RppDetail', { id: Number(rpp[1]) })
    else if (laporan) navigation.navigate('LaporanDetail', { id: Number(laporan[1]) })
    else if (url.includes('validasi')) navigation.navigate('Validasi')
    else if (url.includes('tema')) navigation.navigate('Tema')
    else if (url.includes('monitoring')) navigation.navigate('Monitoring')
  }

  return (
    <Screen>
      <FlatList
        data={data?.notifications ?? []}
        keyExtractor={(item: { id: string }) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={(
          <View>
            <Title>Notifikasi</Title>
            <Muted>{data?.unread_count ?? 0} belum dibaca · {user?.role}</Muted>
            <ErrorText message={error} />
            <Button label="Tandai semua dibaca" kind="ghost" onPress={async () => { await api('/api/notifications/baca-semua', { method: 'PUT' }); await reload() }} />
          </View>
        )}
        renderItem={({ item }: { item: any }) => (
          <Pressable onPress={async () => { await api(`/api/notifications/${item.id}/baca`, { method: 'PUT' }); openUrl(item.url); await reload() }}>
            <Card>
              <Text style={{ fontFamily: fonts.bold, color: item.dibaca ? colors.txt2 : colors.txt }}>{item.judul || 'Notifikasi'}</Text>
              <Muted>{item.pesan}</Muted>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  )
}
