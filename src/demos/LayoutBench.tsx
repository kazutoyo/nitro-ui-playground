import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { View } from 'nitro-ui-renderer'
import { Button, Page, Section, Stat, theme } from '../ui'

/** A 4-ary tree: depth 4 is 341 views, depth 6 is 5,461 views. */
// Only the leftmost branch receives leafWidth, so changing the leaf re-renders that branch alone (memo stops the rest)
const Tree = memo(function Tree({ depth, leafWidth }: { depth: number; leafWidth: number }) {
  if (depth === 0) {
    return <View layout={{ width: leafWidth || 4, height: 2 }} style={{ background: theme.accent }} />
  }
  return (
    <View layout={{ flexDirection: depth % 2 ? 'row' : 'column', padding: 1, gap: 1 }}>
      {[0, 1, 2, 3].map((i) => <Tree key={i} depth={depth - 1} leafWidth={i === 0 ? leafWidth : 0} />)}
    </View>
  )
})

type Run = { label: string; ms: number }

/**
 * Measures from a state change to useLayoutEffect: React render, native view creation, layout and frame application.
 * Switch the engine with layoutEngine in app.json and rebuild to compare.
 */
export function LayoutBenchDemo() {
  const [tree, setTree] = useState<{ depth: number; leaf: number }>()
  const [runs, setRuns] = useState<Run[]>([])
  const pending = useRef<{ label: string; start: number }>(undefined)

  const start = useCallback((label: string, next: (t: typeof tree) => typeof tree) => {
    pending.current = { label, start: performance.now() }
    setTree(next)
  }, [])

  useLayoutEffect(() => {
    const p = pending.current
    if (!p) return
    pending.current = undefined
    const ms = performance.now() - p.start
    setRuns((r) => [{ label: p.label, ms }, ...r].slice(0, 8))
  }, [tree])

  return (
    <Page>
      <Section eyebrow="Layout engine" title="Mount and update benchmark"
        detail="Mirrors the Starlight vs. Yoga workloads in the docs. Time runs from setState to useLayoutEffect. Switch layoutEngine in app.json to compare.">
        <Button title="Mount 341 views" onPress={() => start('Mount 341', () => ({ depth: 4, leaf: 4 }))} />
        <Button title="Mount 5,461 views" onPress={() => start('Mount 5,461', () => ({ depth: 6, leaf: 4 }))} />
        <Button title="Change one leaf" tone="secondary" onPress={() => start(`One leaf (${tree?.depth === 6 ? '5,461' : '341'})`, (t) => t && { ...t, leaf: t.leaf === 4 ? 40 : 4 })} />
        <Button title="Unmount" tone="secondary" onPress={() => start('Unmount', () => undefined)} />
        {runs.map((r, i) => <Stat key={i} label={r.label} value={`${r.ms.toFixed(2)} ms`} tone={i === 0 ? theme.success : theme.text} />)}
      </Section>
      {tree && <Tree depth={tree.depth} leafWidth={tree.leaf} />}
    </Page>
  )
}
