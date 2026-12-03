import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GestureRecognizerState, PanGestureRecognizer, Text, View, useRootContext, useSafeAreaInsets, type ViewRef } from 'nitro-ui-renderer'
import { theme, useTap, vivid } from '../ui'

/**
 * Breakout built from plain UIKit views.
 * Benchmark: a fixed number of balls that never leave the field, for steady measurements.
 * Game:      one ball, lost balls are gone, and items from bricks split balls or widen the paddle.
 * Direct: move each ball view with setTranslation (no React)
 * React:  keep ball positions in state and re-render + lay out every frame
 */

type Kind = 'Benchmark' | 'Game'
type Mode = 'Direct' | 'React'
type Ball = { x: number; y: number; vx: number; vy: number }
type Size = { width: number; height: number }
type ItemType = 'split' | 'wide'
type Item = { id: number; type: ItemType; x: number; y0: number; y: number }
type Status = 'playing' | 'over' | 'cleared'

const COLS = 10
const ROWS = 12
const PAD = 8
const GAP = 3
const BRICK_TOP = 12
const BRICK_H = 12
const R = 5 // ball radius
const PADDLE_W = 90
const WIDE_W = 160
const WIDE_MS = 8000
const PADDLE_H = 10
const SPEED = 260 // pt/s
const ITEM_W = 40
const ITEM_H = 16
const ITEM_SPEED = 140 // pt/s
const ITEM_CHANCE = 0.18
const MAX_BALLS = 500

const allBricks = () => new Set(Array.from({ length: COLS * ROWS }, (_, i) => i))

function brickRect(i: number, width: number) {
  const w = (width - PAD * 2 - GAP * (COLS - 1)) / COLS
  const col = i % COLS
  const row = Math.floor(i / COLS)
  return { x: PAD + col * (w + GAP), y: BRICK_TOP + row * (BRICK_H + GAP), w, h: BRICK_H }
}

function newBalls(count: number, size: Size): Ball[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = count === 1 ? -Math.PI / 2 + 0.35 : -Math.PI / 2 + ((i / (count - 1)) - 0.5) * 1.6
    return { x: size.width / 2, y: size.height - 60, vx: Math.cos(angle) * SPEED, vy: Math.sin(angle) * SPEED }
  })
}

/** Each ball becomes three: itself plus two copies turned ±0.45 rad. */
function split(balls: Ball[]): Ball[] {
  const out: Ball[] = []
  for (const b of balls) {
    out.push(b)
    for (const turn of [-0.45, 0.45]) {
      const angle = Math.atan2(b.vy, b.vx) + turn
      out.push({ x: b.x, y: b.y, vx: Math.cos(angle) * SPEED, vy: Math.sin(angle) * SPEED })
    }
  }
  return out.slice(0, MAX_BALLS) // shortcut: past the cap, later balls just don't split
}

type Stats = { fps: number; drops: number; commitMs: number }

export function BreakoutDemo() {
  const insets = useSafeAreaInsets()
  const field = useRef<ViewRef>(null)
  const paddle = useRef<ViewRef>(null)
  const ballViews = useRef<(ViewRef | null)[]>([])
  const itemViews = useRef(new Map<number, ViewRef>())

  const [size, setSize] = useState<Size>()
  const [kind, setKind] = useState<Kind>('Benchmark')
  const [mode, setMode] = useState<Mode>('Direct')
  const [count, setCount] = useState(20)
  const [ballCount, setBallCount] = useState(0) // ball views to render
  const [alive, setAlive] = useState(allBricks)
  const [items, setItems] = useState<Item[]>([])
  const [wide, setWide] = useState(false)
  const [status, setStatus] = useState<Status>('playing')
  const [auto, setAuto] = useState(false)
  const autoRef = useRef(auto)
  autoRef.current = auto
  const [positions, setPositions] = useState<{ x: number; y: number }[]>([]) // React mode only
  const [stats, setStats] = useState<Stats>({ fps: 0, drops: 0, commitMs: 0 })

  // The frame loop owns these; React state above only mirrors them for rendering
  const balls = useRef<Ball[]>([])
  const aliveRef = useRef(alive)
  const itemsRef = useRef<Item[]>([])
  const statusRef = useRef<Status>('playing')
  const paddleX = useRef(0)
  const paddleW = useRef(PADDLE_W)
  const wideUntil = useRef(0)
  const nextItemId = useRef(0)
  const frameStart = useRef(0)
  const commits = useRef<number[]>([])

  // Read the field size from the UIView after layout (and again when the screen size changes)
  const controller = useRootContext()
  useLayoutEffect(() => {
    const read = () => {
      const f = field.current?.getFrame()
      if (f && f.width > 0) setSize((s) => s && s.width === f.width && s.height === f.height ? s : { width: f.width, height: f.height })
    }
    read()
    const subscription = controller.addOnSizeChangedListener(() => queueMicrotask(read))
    return () => subscription.remove()
  }, [controller])

  const reset = useCallback(() => {
    if (!size) return
    balls.current = newBalls(kind === 'Game' ? 1 : count, size)
    paddleW.current = PADDLE_W
    wideUntil.current = 0
    paddleX.current = (size.width - PADDLE_W) / 2
    paddle.current?.setTranslation(paddleX.current, 0, 0)
    aliveRef.current = allBricks()
    itemsRef.current = []
    statusRef.current = 'playing'
    setAlive(aliveRef.current)
    setItems([])
    setWide(false)
    setStatus('playing')
    setBallCount(balls.current.length)
    setPositions(balls.current.map(({ x, y }) => ({ x, y })))
  }, [count, kind, size])

  useEffect(reset, [reset])

  // Clear translations from Direct mode so they don't add to left/top in React mode
  useLayoutEffect(() => {
    if (mode === 'React') ballViews.current.forEach((v) => v?.setTranslation(0, 0, 0))
  }, [mode, ballCount])

  // React mode: time from setState to the end of the commit, layout included
  useLayoutEffect(() => {
    if (mode === 'React' && frameStart.current) commits.current.push(performance.now() - frameStart.current)
  }, [positions, mode])

  useEffect(() => {
    if (!size) return
    const game = kind === 'Game'
    let last = 0
    let frames = 0
    let drops = 0
    let windowStart = 0
    let id = requestAnimationFrame(function frame(t) {
      id = requestAnimationFrame(frame)
      if (!last) { last = windowStart = t; return }
      const dt = Math.min((t - last) / 1000, 1 / 30)
      if (t - last > 1000 / 60 * 1.5) drops++
      last = t
      frames++

      const removed: number[] = []
      const brickBottom = BRICK_TOP + ROWS * (BRICK_H + GAP)
      const paddleY = size.height - 40
      const pw = paddleW.current
      // Auto: follow the lowest falling ball, or an item that is lower still
      if (game && autoRef.current) {
        let target: number | undefined
        let lowest = -1
        for (const b of balls.current) if (b.vy > 0 && b.y > lowest) { lowest = b.y; target = b.x }
        for (const item of itemsRef.current) if (item.y > lowest) { lowest = item.y; target = item.x + ITEM_W / 2 }
        if (target !== undefined) {
          const want = Math.max(0, Math.min(size.width - pw, target - pw / 2))
          const step = 900 * dt
          paddleX.current += Math.max(-step, Math.min(step, want - paddleX.current))
          paddle.current?.setTranslation(paddleX.current, 0, 0)
        }
      }
      let lost = false
      for (const b of balls.current) {
        b.x += b.vx * dt
        b.y += b.vy * dt
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) }
        if (b.x > size.width - R) { b.x = size.width - R; b.vx = -Math.abs(b.vx) }
        if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) }
        if (b.y > size.height - R) {
          // Game: the ball is lost. Benchmark: bounce, so the ball count stays the same
          if (game) { lost = true; continue }
          b.y = size.height - R; b.vy = -Math.abs(b.vy)
        }
        // Paddle
        if (b.vy > 0 && b.y + R >= paddleY && b.y - R <= paddleY + PADDLE_H &&
          b.x >= paddleX.current && b.x <= paddleX.current + pw) {
          const hit = (b.x - (paddleX.current + pw / 2)) / (pw / 2)
          const angle = -Math.PI / 2 + hit * 1.0
          b.vx = Math.cos(angle) * SPEED
          b.vy = Math.sin(angle) * SPEED
        }
        // Bricks (look up the hit cell from the grid)
        if (b.y - R < brickBottom) {
          const rect0 = brickRect(0, size.width)
          const col = Math.floor((b.x - PAD) / (rect0.w + GAP))
          const row = Math.floor((b.y - BRICK_TOP) / (BRICK_H + GAP))
          const i = row * COLS + col
          if (col >= 0 && col < COLS && row >= 0 && row < ROWS && aliveRef.current.has(i) && !removed.includes(i)) {
            removed.push(i)
            b.vy = -b.vy
          }
        }
      }
      let ballsChanged = false
      if (lost) {
        balls.current = balls.current.filter((b) => b.y <= size.height - R)
        ballsChanged = true
      }

      if (removed.length) {
        const next = new Set(aliveRef.current)
        removed.forEach((i) => next.delete(i))
        aliveRef.current = next.size === 0 && !game ? allBricks() : next
        setAlive(aliveRef.current)
      }

      // Items: drop from some broken bricks, fall, and apply when the paddle catches them
      let itemsChanged = false
      if (game) {
        for (const i of removed) {
          if (Math.random() >= ITEM_CHANCE) continue
          const r = brickRect(i, size.width)
          const y = r.y + r.h / 2 - ITEM_H / 2
          itemsRef.current.push({ id: nextItemId.current++, type: Math.random() < 0.6 ? 'split' : 'wide', x: r.x + r.w / 2 - ITEM_W / 2, y0: y, y })
          itemsChanged = true
        }
        const kept: Item[] = []
        for (const item of itemsRef.current) {
          item.y += ITEM_SPEED * dt
          const caught = item.y + ITEM_H >= paddleY && item.y <= paddleY + PADDLE_H &&
            item.x + ITEM_W >= paddleX.current && item.x <= paddleX.current + pw
          if (caught) {
            if (item.type === 'split') { balls.current = split(balls.current); ballsChanged = true }
            else {
              wideUntil.current = t + WIDE_MS
              paddleW.current = WIDE_W
              paddleX.current = Math.min(paddleX.current, size.width - WIDE_W)
              paddle.current?.setTranslation(paddleX.current, 0, 0)
              setWide(true)
            }
          }
          if (caught || item.y > size.height) { itemsChanged = true; continue }
          kept.push(item)
          // Items are few, so they move directly in both modes
          itemViews.current.get(item.id)?.setTranslation(0, item.y - item.y0, 0)
        }
        itemsRef.current = kept
        if (itemsChanged) setItems(kept.slice())
        if (wideUntil.current && t > wideUntil.current) {
          wideUntil.current = 0
          paddleW.current = PADDLE_W
          paddleX.current = Math.min(paddleX.current, size.width - PADDLE_W)
          paddle.current?.setTranslation(paddleX.current, 0, 0)
          setWide(false)
        }
        if (statusRef.current === 'playing') {
          const ended: Status | undefined = aliveRef.current.size === 0 ? 'cleared' : balls.current.length === 0 ? 'over' : undefined
          if (ended) {
            statusRef.current = ended
            balls.current = []
            itemsRef.current = []
            ballsChanged = true
            setItems([])
            setStatus(ended)
          }
        }
      }
      if (ballsChanged) setBallCount(balls.current.length)

      frameStart.current = performance.now()
      if (mode === 'Direct') {
        balls.current.forEach((b, i) => ballViews.current[i]?.setTranslation(b.x - R, b.y - R, 0))
      } else {
        setPositions(balls.current.map(({ x, y }) => ({ x, y })))
      }

      // Update the stats every 0.5 s only (don't run React every frame for this)
      if (t - windowStart >= 500) {
        const c = commits.current
        setStats({
          fps: Math.round(frames * 1000 / (t - windowStart)),
          drops,
          commitMs: c.length ? c.reduce((a, v) => a + v, 0) / c.length : 0,
        })
        commits.current = []
        frames = 0
        drops = 0
        windowStart = t
      }
    })
    return () => cancelAnimationFrame(id)
  }, [size, mode, kind])

  const pan = useMemo(() => {
    const recognizer = new PanGestureRecognizer()
    let start = 0
    recognizer.onPan = (r) => {
      if (!field.current || !size) return
      if (r.state === GestureRecognizerState.Began) start = paddleX.current
      const x = Math.max(0, Math.min(size.width - paddleW.current, start + r.translation(field.current).x))
      paddleX.current = x
      paddle.current?.setTranslation(x, 0, 0)
    }
    return [recognizer]
  }, [size])

  const bricks = useMemo(() => size ? [...alive].map((i) => {
    const r = brickRect(i, size.width)
    return <View key={i} layout={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }}
      style={{ background: vivid[Math.floor(i / COLS) % vivid.length], cornerRadius: 2 }} />
  }) : null, [alive, size])

  const game = kind === 'Game'
  const score = COLS * ROWS - alive.size
  return (
    <View layout={{ flex: 1, paddingHorizontal: 12, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8, gap: 8 }} style={{ background: theme.background }}>
      <View layout={{ flexDirection: 'row', gap: 6 }}>
        {(['Benchmark', 'Game'] as const).map((k) => <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />)}
        <View layout={{ flex: 1 }} />
        {(['Direct', 'React'] as const).map((m) => <Chip key={m} label={m} selected={mode === m} onPress={() => setMode(m)} />)}
      </View>
      {game ? (
        <View layout={{ flexDirection: 'row', gap: 6 }}>
          <Chip label={auto ? 'Auto paddle: on' : 'Auto paddle: off'} selected={auto} onPress={() => setAuto((a) => !a)} />
        </View>
      ) : (
        <View layout={{ flexDirection: 'row', gap: 6 }}>
          <View layout={{ justifyContent: 'center' }}><Text color={theme.secondary} fontSize={12} fontWeight="bold">BALLS</Text></View>
          {[20, 100, 500].map((n) => <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />)}
        </View>
      )}
      <View layout={{ flexDirection: 'row', gap: 6 }}>
        <Metric label="FPS" value={String(stats.fps)} tone={stats.fps >= 58 ? theme.success : theme.warning} />
        {game ? (
          <>
            <Metric label="BALLS" value={String(ballCount)} tone={theme.text} />
            <Metric label="SCORE" value={String(score)} tone={theme.text} />
          </>
        ) : (
          <>
            <Metric label="DROPS / 0.5s" value={String(stats.drops)} tone={stats.drops === 0 ? theme.success : theme.warning} />
            <Metric label="COMMIT" value={mode === 'React' ? `${stats.commitMs.toFixed(2)} ms` : '—'} tone={theme.text} />
          </>
        )}
      </View>
      <View ref={field} gestureRecognizers={pan} layout={{ flex: 1 }} style={{ background: theme.surface, cornerRadius: 18 }}>
        {bricks}
        {size && <View ref={paddle} layout={{ position: 'absolute', left: 0, top: size.height - 40, width: wide ? WIDE_W : PADDLE_W, height: PADDLE_H }}
          style={{ background: { type: 'linear-gradient', colors: wide ? [0xfbbf24ff, 0xff5c8aff] : [0x8b5cf6ff, 0x38bdf8ff], start: { x: 0, y: 0 }, end: { x: 1, y: 0 } }, cornerRadius: 5 }} />}
        {items.map((item) => (
          <View key={item.id} ref={(v) => { if (v) itemViews.current.set(item.id, v); else itemViews.current.delete(item.id) }}
            layout={{ position: 'absolute', left: item.x, top: item.y0, width: ITEM_W, height: ITEM_H, justifyContent: 'center' }}
            style={{ background: item.type === 'split' ? 0x38bdf8ff : 0xfbbf24ff, cornerRadius: ITEM_H / 2 }}>
            <Text color={0x09090bff} fontSize={10} fontWeight="bold" textAlign="center">{item.type === 'split' ? '×3' : 'WIDE'}</Text>
          </View>
        ))}
        {size && Array.from({ length: ballCount }, (_, i) => {
          const p = mode === 'React' ? positions[i] : undefined
          return (
            <View key={i} ref={(v) => { ballViews.current[i] = v }}
              layout={{ position: 'absolute', left: p ? p.x - R : 0, top: p ? p.y - R : 0, width: R * 2, height: R * 2 }}
              style={{ background: 0xffffffff, cornerRadius: R }} />
          )
        })}
        {game && size && status !== 'playing' && <Overlay size={size} status={status} onRestart={reset} />}
      </View>
    </View>
  )
}

function Overlay({ size, status, onRestart }: { size: Size; status: Status; onRestart: () => void }) {
  const gestures = useTap(onRestart)
  return (
    <View gestureRecognizers={gestures} layout={{ position: 'absolute', left: 0, top: 0, width: size.width, height: size.height, alignItems: 'center', justifyContent: 'center', gap: 8 }}
      style={{ background: 0x09090bcc, cornerRadius: 18 }}>
      <Text color={theme.text} fontSize={28} fontWeight="bold">{status === 'cleared' ? 'Cleared!' : 'Game over'}</Text>
      <Text color={theme.secondary} fontSize={15}>Tap to play again</Text>
    </View>
  )
}

function Metric({ label, value, tone }: { label: string; value: string; tone: number }) {
  return (
    <View layout={{ flex: 1, padding: 10, gap: 2 }} style={{ background: theme.surface, cornerRadius: 14 }}>
      <Text color={theme.secondary} fontSize={10} fontWeight="bold">{label}</Text>
      <Text color={tone} fontSize={18} fontWeight="bold">{value}</Text>
    </View>
  )
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const gestures = useTap(onPress)
  return (
    <View gestureRecognizers={gestures} layout={{ paddingHorizontal: 12, paddingVertical: 7 }}
      style={{ background: selected ? theme.accent : theme.surfaceRaised, cornerRadius: 14 }}>
      <Text color={selected ? 0xffffffff : theme.secondary} fontSize={14} fontWeight="semibold">{label}</Text>
    </View>
  )
}
