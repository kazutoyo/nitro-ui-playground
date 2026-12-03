import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View, useSafeAreaInsets } from 'nitro-ui-renderer'

/** One dark theme for the whole app. App.tsx forces the dark interface so the native bars match. */
export const theme = {
  background: 0x09090bff,
  surface: 0x141418ff,
  surfaceRaised: 0x1c1c22ff,
  border: 0x27272fff,
  text: 0xf4f4f5ff,
  secondary: 0x8b8b96ff,
  accent: 0x8b5cf6ff,
  accentSoft: 0x8b5cf633,
  success: 0x34d399ff,
  warning: 0xfbbf24ff,
}

export const vivid = [0xff5c8aff, 0xff9f43ff, 0xffd43bff, 0x4ade80ff, 0x38bdf8ff, 0xa78bfaff]

export const gradient = (from: number, to: number) =>
  ({ type: 'linear-gradient' as const, colors: [from, to], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } })

/** Creates the recognizer once and calls the latest onTap. Recreating it on every render cancels a tap in progress. */
export function useTap(onTap: () => void) {
  const latest = useRef(onTap)
  useLayoutEffect(() => { latest.current = onTap })
  return useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => latest.current()
    return [tap]
  }, [])
}

export function Button({ title, onPress, tone = 'primary' }: { title: string; onPress: () => void; tone?: 'primary' | 'secondary' }) {
  const gestures = useTap(onPress)
  return (
    <View gestureRecognizers={gestures}
      layout={{ minHeight: 46, paddingHorizontal: 16, justifyContent: 'center' }}
      style={{ background: tone === 'primary' ? gradient(0x8b5cf6ff, 0x6366f1ff) : theme.surfaceRaised, cornerRadius: 14 }}>
      <Text color={theme.text} fontWeight="semibold" textAlign="center">{title}</Text>
    </View>
  )
}

export function Page({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1 }} style={{ background: theme.background }}>
      <ScrollView>
        <ScrollViewContent layout={{ padding: 16, paddingBottom: insets.bottom + 16, gap: 14 }}>
          {children}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}

export function Section({ eyebrow, title, detail, children }: { eyebrow: string; title: string; detail: string; children?: ReactNode }) {
  return (
    <View layout={{ padding: 18, gap: 10 }} style={{ background: theme.surface, cornerRadius: 22 }}>
      <Text color={0xa78bfaff} fontSize={12} fontWeight="bold">{eyebrow.toUpperCase()}</Text>
      <Text color={theme.text} fontSize={21} fontWeight="bold">{title}</Text>
      <Text color={theme.secondary} fontSize={14}>{detail}</Text>
      {children}
    </View>
  )
}

export function Stat({ label, value, tone = theme.text }: { label: string; value: string; tone?: number }) {
  return (
    <View layout={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text color={theme.secondary} fontSize={14}>{label}</Text>
      <Text color={tone} fontSize={14} fontWeight="semibold">{value}</Text>
    </View>
  )
}
