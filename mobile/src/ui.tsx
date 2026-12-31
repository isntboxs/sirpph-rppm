import { type ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import { colors, fonts, STATUS_LABEL } from './theme'

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>
}

export function ErrorText({ message }: { message: string }) {
  if (!message) return null
  return <Text style={styles.error} accessibilityRole="alert">{message}</Text>
}

export function Loading() {
  return <ActivityIndicator color={colors.g6} style={{ marginTop: 24 }} />
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, ...input } = props
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.txt3}
        {...input}
        style={[styles.input, input.multiline ? styles.area : null, input.style]}
      />
    </View>
  )
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string
  onPress: () => void
  kind?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.btn, kind === 'ghost' ? styles.ghost : null, kind === 'danger' ? styles.danger : null, disabled ? styles.disabled : null]}
    >
      <Text style={[styles.btnText, kind === 'ghost' ? styles.ghostText : null]}>{label}</Text>
    </Pressable>
  )
}

export function Badge({ status }: { status: string }) {
  const bg = status === 'disetujui' ? colors.g1 : status === 'pending' ? '#fde8d0' : status === 'dikembalikan' ? '#f8d0d4' : '#e8ece9'
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={styles.badgeText}>{STATUS_LABEL[status] ?? status}</Text>
    </View>
  )
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.g0, padding: 16 },
  title: { fontFamily: fonts.heading, fontSize: 22, color: colors.txt, marginBottom: 8 },
  muted: { fontFamily: fonts.body, color: colors.txt2, marginBottom: 12, lineHeight: 20 },
  card: { backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 12 },
  error: { fontFamily: fonts.body, color: colors.red, marginBottom: 10 },
  field: { marginBottom: 10 },
  label: { fontFamily: fonts.bold, color: colors.txt, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.g1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body,
    color: colors.txt,
    backgroundColor: colors.white,
  },
  area: { minHeight: 88, textAlignVertical: 'top' },
  btn: { backgroundColor: colors.g6, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', marginTop: 6 },
  ghost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.g5 },
  danger: { backgroundColor: colors.acc2 },
  disabled: { opacity: 0.6 },
  btnText: { fontFamily: fonts.bold, color: colors.white },
  ghostText: { color: colors.g7 },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.txt },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
})
