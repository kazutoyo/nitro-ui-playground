import { useMemo, useRef, useState } from 'react'
import {
  AnimationCurve, GestureRecognizerState, LongPressGestureRecognizer, PanGestureRecognizer,
  Text, View, type ViewRef,
} from 'nitro-ui-renderer'
import { Button, Page, Section, gradient, theme } from '../ui'

/** Shrinks while pressed. The JS closure runs synchronously inside the UIViewPropertyAnimator block. */
function PressCard() {
  const press = useMemo(() => {
    const recognizer = new LongPressGestureRecognizer()
    recognizer.minimumPressDuration = 0
    recognizer.onLongPress = ({ state }, view) => {
      if (state === GestureRecognizerState.Began) {
        view.animate(0.15, AnimationCurve.EaseOut, () => view.setScale(0.94, 0.94, 1)).startAnimation()
      } else if (state === GestureRecognizerState.Ended || state === GestureRecognizerState.Cancelled) {
        view.animateSpring(0.5, 0.5, () => view.setScale(1, 1, 1)).startAnimation()
      }
    }
    return [recognizer]
  }, [])
  return (
    <View gestureRecognizers={press} layout={{ height: 96, justifyContent: 'center' }}
      style={{ background: gradient(0x38bdf8ff, 0x8b5cf6ff), cornerRadius: 22 }}>
      <Text color={0xffffffff} fontSize={18} fontWeight="bold" textAlign="center">Press and hold</Text>
    </View>
  )
}

/** Dragging calls setTranslation without React, then springs back on release. */
function DragCard({ tick }: { tick: number }) {
  const area = useRef<ViewRef>(null)
  // Counts renders with a ref during render (the React Compiler leaves this component alone)
  const renders = useRef(0)
  renders.current++
  const pan = useMemo(() => {
    const recognizer = new PanGestureRecognizer()
    recognizer.onPan = (r, view) => {
      if (!area.current) return
      const { x, y } = r.translation(area.current)
      if (r.state === GestureRecognizerState.Began || r.state === GestureRecognizerState.Changed) {
        view.setTranslation(x, y, 0)
      } else {
        view.animateSpring(0.6, 0.55, () => view.setTranslation(0, 0, 0)).startAnimation()
      }
    }
    return [recognizer]
  }, [])
  return (
    <View ref={area} layout={{ height: 220, alignItems: 'center', justifyContent: 'center' }}>
      <View gestureRecognizers={pan} layout={{ width: 108, height: 108, justifyContent: 'center', gap: 2 }}
        style={{ background: gradient(0xff9f43ff, 0xff5c8aff), cornerRadius: 30 }}>
        <Text color={0xffffffcc} fontSize={11} fontWeight="bold" textAlign="center">RENDERS</Text>
        <Text color={0xffffffff} fontSize={34} fontWeight="bold" textAlign="center">{String(renders.current)}</Text>
      </View>
      {tick < 0 && null}
    </View>
  )
}

export function NativeAnimationDemo() {
  const [tick, rerender] = useState(0)
  return (
    <Page>
      <Section eyebrow="UIKit animations" title="JS inside a UIKit animation block"
        detail="The view.animate() closure is called synchronously from inside the UIViewPropertyAnimator block. No separate UI-thread runtime like Reanimated.">
        <PressCard />
      </Section>
      <Section eyebrow="Direct manipulation" title="Drag without React"
        detail="The pan callback calls setTranslation directly. React does not re-render while you drag, so the render count stays the same.">
        {/* Without the tick prop, the React Compiler memoizes this element and it never re-renders */}
        <DragCard tick={tick} />
        <Button title="Force a React re-render" tone="secondary" onPress={() => rerender((n) => n + 1)} />
        <Text color={theme.secondary} fontSize={13}>Only this button increases the render count.</Text>
      </Section>
    </Page>
  )
}
