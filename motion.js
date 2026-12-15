window.setupMotion = function (button) {
  const view = { yaw: 0, pitch: 0 }
  const canvas = document.querySelector('canvas')
  const radians = Math.PI / 180
  const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value))
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  let base = null
  let drag = null
  let pan = 0
  let tilt = 0
  let yaw = 0
  let pitch = 0

  function update() {
    view.yaw = clamp(yaw + pan, 0.9)
    view.pitch = clamp(pitch + tilt, 0.4)
  }

  function orient(event) {
    if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma) || document.hidden) return
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0
    const a = (event.alpha || 0) * radians
    const b = event.beta * radians
    const g = event.gamma * radians
    const ca = Math.cos(a), sa = Math.sin(a)
    const cb = Math.cos(b), sb = Math.sin(b)
    const cg = Math.cos(g), sg = Math.sin(g)
    const forward = [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg, -cb * cg]

    if (!base || base.angle !== angle) {
      const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg]
      const y = [-sa * cb, ca * cb, sb]
      const c = Math.cos(angle * radians)
      const s = Math.sin(angle * radians)
      const right = x.map((v, i) => c * v - s * y[i])
      const up = x.map((v, i) => s * v + c * y[i])
      base = { angle, forward, right, up }
    }

    yaw = Math.atan2(dot(forward, base.right), dot(forward, base.forward))
    pitch = Math.asin(clamp(dot(forward, base.up), 1))
    update()
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
  })

  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const scale = 1.4 / Math.min(canvas.clientWidth, canvas.clientHeight)
    pan = clamp(view.yaw + (drag.x - event.clientX) * scale, 0.9) - yaw
    tilt = clamp(view.pitch + (event.clientY - drag.y) * scale, 0.4) - pitch
    drag.x = event.clientX
    drag.y = event.clientY
    update()
  })

  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = null
  })

  document.addEventListener('visibilitychange', () => {
    base = null
    drag = null
  })

  const sensor = window.DeviceOrientationEvent
  if (sensor && window.isSecureContext) {
    if (typeof sensor.requestPermission === 'function') {
      button.hidden = false
      button.addEventListener('click', async () => {
        button.hidden = true
        try {
          if (await sensor.requestPermission() === 'granted') {
            window.addEventListener('deviceorientation', orient)
          }
        } catch {}
      }, { once: true })
    } else {
      window.addEventListener('deviceorientation', orient)
    }
  }

  return view
}
