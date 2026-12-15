(() => {
  const body = document.body
  const field = document.querySelector('#world')
  const keys = document.querySelector('.keys')
  const buttons = [...keys.querySelectorAll('button')]
  const menu = document.querySelector('#lists')
  const theme = document.querySelector('#theme')
  const themeColor = document.querySelector('meta[name="theme-color"]')
  const dialog = document.querySelector('#playlists')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const narrow = matchMedia('(max-width: 700px)')
  const touch = matchMedia('(pointer: coarse) and (hover: none)').matches ||
    navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const direction = { KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D',
    ArrowUp: 'W', ArrowLeft: 'A', ArrowDown: 'S', ArrowRight: 'D' }
  const pressed = new Map()
  const state = {
    x: 0, z: 0, mobile: touch || narrow.matches, reduce, paused: false,
    day: false, sprint: false, jump: false
  }
  const look = touch ? setupMotion(document.querySelector('#motion')) : { yaw: 0, pitch: 0 }
  let releaseTimer
  let closeTimer
  let pulseTimer
  let navigating = false
  let drag = null

  function setDay(day) {
    state.day = day
    body.classList.toggle('day', day)
    theme.setAttribute('aria-label', day ? 'Включить ночь' : 'Включить день')
    themeColor.content = day ? '#397bc0' : '#030612'
  }

  setDay(false)
  theme.addEventListener('click', () => setDay(!state.day))

  keys.hidden = state.mobile
  narrow.addEventListener('change', event => {
    if (touch) return
    release()
    keys.hidden = state.mobile = event.matches
    look.yaw = look.pitch = 0
  })

  function sync() {
    const active = new Set(pressed.values())
    for (const button of buttons) {
      button.classList.toggle('active', active.has(button.dataset.key))
    }
    state.x = Number(active.has('D')) - Number(active.has('A'))
    state.z = Number(active.has('W')) - Number(active.has('S'))
    state.sprint = active.has('Shift')
    clearTimeout(releaseTimer)
    if (state.x || state.z) body.classList.add('running')
    else releaseTimer = setTimeout(() => body.classList.remove('running'), 230)
  }

  function release() {
    if (drag && field.hasPointerCapture(drag.id)) field.releasePointerCapture(drag.id)
    drag = null
    state.jump = false
    pressed.clear()
    sync()
  }

  for (const event of ['copy', 'cut', 'selectstart', 'dragstart', 'contextmenu']) {
    document.addEventListener(event, e => e.preventDefault())
  }

  window.addEventListener('pointerdown', () => { navigating = false })
  window.addEventListener('keydown', e => {
    if (e.code === 'Tab') navigating = true
    if (e.ctrlKey || e.metaKey) {
      if (['KeyA', 'KeyC', 'KeyX', 'KeyS', 'KeyP', 'KeyU', 'Insert'].includes(e.code)) e.preventDefault()
      return
    }
    if (state.mobile || dialog.open || e.altKey) return
    if (e.code === 'Space') {
      if (navigating && e.target.closest?.('button, a')) return
      e.preventDefault()
      if (!e.repeat) state.jump = true
      return
    }
    const shift = e.code === 'ShiftLeft' || e.code === 'ShiftRight'
    const key = shift ? 'Shift' : direction[e.code]
    if (!key) return
    if (!shift) {
      navigating = false
      e.preventDefault()
    }
    if (e.repeat) return
    pressed.set(e.code, key)
    sync()
  })

  window.addEventListener('keyup', e => {
    if (pressed.delete(e.code)) sync()
  })
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', release)

  if (!touch) {
    field.addEventListener('pointerdown', e => {
      if (state.mobile || dialog.open || e.button !== 0 || !e.isPrimary) return
      field.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    })
    field.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return
      const sensitivity = Math.PI / Math.max(580, Math.min(innerWidth * .8, 1180))
      look.yaw += (e.clientX - drag.x) * sensitivity
      look.pitch = Math.max(-.42, Math.min(.42, look.pitch + (drag.y - e.clientY) * sensitivity))
      drag.x = e.clientX
      drag.y = e.clientY
    })
    field.addEventListener('lostpointercapture', e => {
      if (drag?.id === e.pointerId) drag = null
    })
    for (const button of buttons) {
      button.addEventListener('pointerdown', e => {
        if (state.mobile || e.button !== 0 || dialog.open) return
        button.setPointerCapture(e.pointerId)
        pressed.set(e.pointerId, button.dataset.key)
        sync()
      })
      button.addEventListener('lostpointercapture', e => {
        if (pressed.delete(e.pointerId)) sync()
      })
      button.addEventListener('click', e => {
        if (state.mobile || e.detail !== 0 || dialog.open) return
        pressed.set('click', button.dataset.key)
        sync()
        clearTimeout(pulseTimer)
        pulseTimer = setTimeout(() => {
          if (pressed.delete('click')) sync()
        }, 330)
      })
    }
    if (!reduce) {
      const animate = () => {
        const arrows = !body.classList.contains('arrows') && !pressed.size && !dialog.open
        body.classList.toggle('arrows', arrows)
        setTimeout(animate, arrows ? 1750 : 5100)
      }
      setTimeout(animate, 5100)
    }
  }

  menu.addEventListener('click', () => {
    clearTimeout(closeTimer)
    release()
    state.paused = true
    body.classList.add('choosing')
    menu.setAttribute('aria-expanded', 'true')
    dialog.showModal()
    dialog.getBoundingClientRect()
    dialog.classList.add('visible')
  })

  function close() {
    if (!dialog.classList.contains('visible')) return
    dialog.classList.remove('visible')
    body.classList.remove('choosing')
    menu.setAttribute('aria-expanded', 'false')
    state.paused = false
    closeTimer = setTimeout(() => dialog.close(), reduce ? 0 : 295)
  }

  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    close()
  })
  dialog.addEventListener('click', e => {
    if (e.target === dialog) close()
  })
  document.querySelector('#close').addEventListener('click', close)

  let tick = 0
  setInterval(() => {
    tick = (tick + 1) % 6
    document.title = 'ko3lpin' + '.'.repeat(3 - Math.abs(tick - 3))
  }, 720)

  startMeadow(field, state, look)
})()
