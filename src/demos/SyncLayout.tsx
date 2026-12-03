import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { View, type ViewRef } from 'nitro-ui-renderer'
import { Button, Page, Section, Stat, theme } from '../ui'

/**
 * Checks that layout finishes inside the React commit.
 * A tap changes the width in state; useLayoutEffect then reads the native view's frame.
 */
export function SyncLayoutDemo() {
  const box = useRef<ViewRef>(null)
  const tappedAt = useRef(0)
  const [width, setWidth] = useState(120)
  const [report, setReport] = useState<{ frame: number; ms: number }>()

  const toggle = useCallback(() => {
    tappedAt.current = performance.now()
    setWidth((w) => (w === 120 ? 240 : 120))
  }, [])

  useLayoutEffect(() => {
    if (!box.current || tappedAt.current === 0) return
    // resetAfterCommit has already applied layout, so this frame already has the new width
    setReport({ frame: box.current.getFrame().width, ms: performance.now() - tappedAt.current })
  }, [width])

  const matches = report?.frame === width
  return (
    <Page>
      <Section eyebrow="Synchronous layout" title="Layout lands inside the commit"
        detail="Tap to change the width, then read the UIView frame from useLayoutEffect. If it equals the React state, the native frame was set before the commit finished.">
        <View layout={{ height: 64, justifyContent: 'center' }}>
          <View ref={box} layout={{ width, height: 56 }}
            style={{ background: { type: 'linear-gradient', colors: [0xff5c8aff, 0x8b5cf6ff], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } }, cornerRadius: 14 }} />
        </View>
        <Button title="Toggle width" onPress={toggle} />
        <View layout={{ marginTop: 4 }}>
          <Stat label="React state" value={`${width} pt`} />
          <Stat label="frame.width in useLayoutEffect" value={report ? `${report.frame} pt` : '—'}
            tone={report ? (matches ? theme.success : theme.warning) : theme.secondary} />
          <Stat label="Tap → frame applied" value={report ? `${report.ms.toFixed(2)} ms` : '—'} />
        </View>
      </Section>
    </Page>
  )
}
