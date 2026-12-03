import { createRef } from 'react'
import { describe, expect, it, render } from 'nitro-ui-harness'
import { AnimationCurve, View, type ViewRef } from 'nitro-ui-renderer'

describe('React commit and native layout', () => {
  it('the UIView frame has the new width as soon as render / rerender resolves', async () => {
    const box = createRef<ViewRef>()
    const { rerender } = await render(<View ref={box} layout={{ width: 100, height: 10 }} />)
    expect(box.current!.getFrame().width).toBe(100)

    await rerender(<View ref={box} layout={{ width: 200, height: 10 }} />)
    // readable without waitFor
    expect(box.current!.getFrame().width).toBe(200)
  })
})

describe('UIKit animations', () => {
  it('startAnimation() calls the JS closure synchronously', async () => {
    const box = createRef<ViewRef>()
    await render(<View ref={box} layout={{ width: 100, height: 100 }} />)
    const view = box.current!

    const calls: string[] = []
    const animator = view.animate(0.3, AnimationCurve.EaseInOut, () => {
      calls.push('animations')
      view.setScale(0.5, 0.5, 1)
    })
    calls.push('before start')
    animator.startAnimation()
    calls.push('after start')

    expect(calls).toEqual(['before start', 'animations', 'after start'])
    // The model value jumps to the target right away; only the presentation animates (same as UIKit)
    expect(view.scale.x).toBe(0.5)
  })
})
