function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function layer(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}

function halo(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function nightSky(ctx, width, aspect, stars) {
  const rand = randomSource(242)
  const dust = layer(1024, 240)
  const noise = layer(1024, 240)
  for (let n = 8; n <= 1024; n *= 2) {
    const data = noise.createImageData(n, n / 4)
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = 128
      data.data[i + 1] = 159
      data.data[i + 2] = 239
      data.data[i + 3] = rand() * 255
    }
    noise.putImageData(data, 0, 0)
    dust.globalAlpha = .52 * Math.pow(8 / n, .24)
    dust.drawImage(noise.canvas, 0, 0, n, Math.min(n / 4, 240), 0, 0, 1024, 240)
  }
  const cloud = dust.getImageData(0, 0, 1024, 240)
  for (let iy = 0; iy < 240; iy++) {
    for (let ix = 0; ix < 1024; ix++) {
      const i = (iy * 1024 + ix) * 4 + 3
      const v = (iy - 152 + .34 * (ix - 464) - 7 * Math.sin(ix * .065)) / 33
      const fade = Math.min(1, ix / 38, (1023 - ix) / 38)
      cloud.data[i] = Math.max(0, cloud.data[i] - 95) * (.055 + .36 * Math.exp(-v * v)) * fade
    }
  }
  dust.putImageData(cloud, 0, 0)
  ctx.drawImage(dust.canvas, -2048, 0, 4096, 960)
  halo(ctx, 32, 965, 525, '#758bef24')

  const mx = width * (aspect < .8 ? 275 : 263)
  const my = 610
  for (let i = 0; i < 7200; i++) {
    let x = rand() * 4096 - 2048
    let y = rand() * 930
    if (i < 1450) y = 565 - x * .34 + (rand() + rand() + rand() - 1.5) * 135
    if (y > 915 || (x - mx) ** 2 + (y - my) ** 2 < 1500) continue
    const size = .32 + Math.pow(rand(), 6) * 1.12
    const opacity = (.18 + .77 * rand()) * Math.min(1, (915 - y) / 160)
    if (size > .77 && y < 730) {
      stars.push([2 + x / 1024, y / 1024, size, opacity])
      ctx.globalAlpha = opacity * .5
    } else ctx.globalAlpha = opacity
    if (size > 1.24) halo(ctx, x, y, size * 4.4, '#afcdff79')
    ctx.fillStyle = rand() > .23 ? '#e5f0ff' : '#fff1cb'
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
    if (size > 1.39 && opacity > .57) {
      ctx.beginPath()
      ctx.moveTo(x, y - 6)
      ctx.lineTo(x + .65, y - .65)
      ctx.lineTo(x + 4.5, y)
      ctx.lineTo(x + .65, y + .65)
      ctx.lineTo(x, y + 6)
      ctx.lineTo(x - .65, y + .65)
      ctx.lineTo(x - 4.5, y)
      ctx.lineTo(x - .65, y - .65)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  ctx.save()
  ctx.translate(mx, my)
  const scale = aspect < .8 ? .78 : 1
  ctx.scale(scale, scale)
  halo(ctx, 0, 0, 155, '#9cc0fe1a')
  halo(ctx, 0, 0, 70, '#d2e0ff2a')
  ctx.rotate(-.43)
  ctx.beginPath()
  ctx.arc(0, 0, 25, -Math.PI * .41, Math.PI * .41, true)
  ctx.arc(14, 0, 25, Math.PI * .59, -Math.PI * .59)
  ctx.fillStyle = '#fffce9'
  ctx.shadowColor = '#e6ecff'
  ctx.shadowBlur = 12
  ctx.fill()
  ctx.restore()
}

function daySky(ctx, width, aspect) {
  const rand = randomSource(591)
  const sunX = width * (aspect < .8 ? 275 : 263)
  const sunY = 610
  const radius = aspect < .8 ? 22 : 29
  halo(ctx, sunX, sunY, 610, '#fff3ce57')
  halo(ctx, sunX, sunY, 256, '#ffefcb6c')
  halo(ctx, sunX, sunY, 126, '#fff5c88c')
  halo(ctx, sunX, sunY, 64, '#fffeebce')
  ctx.beginPath()
  ctx.arc(sunX, sunY, radius, 0, Math.PI * 2)
  ctx.fillStyle = '#fffef3'
  ctx.fill()

  const w = 1536, h = 336
  const cloud = layer(w, h)
  const noise = layer(768, h)
  for (let n = 12; n <= 768; n *= 2) {
    const height = Math.min(h, n)
    const sample = noise.createImageData(n, height)
    for (let i = 0; i < sample.data.length; i += 4) {
      sample.data[i] = rand() * 255
      sample.data[i + 3] = 255
    }
    noise.putImageData(sample, 0, 0)
    cloud.globalAlpha = Math.pow(12 / n, .66)
    cloud.drawImage(noise.canvas, 0, 0, n, height, 0, 0, w, h)
  }
  const pixels = cloud.getImageData(0, 0, w, h)
  const field = pixels.data.slice()
  for (let x = 0; x < w; x++) {
    const fade = Math.min(1, x / 62, (w - 1 - x) / 62)
    const arc = 21 * Math.sin(x * .007) + 10 * Math.sin(x * .024 + 3)
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4
      const curl = arc + 5.2 * Math.sin(x * .042 + y * .034) + (field[i] - 127) * .074
      const row = Math.max(0, Math.min(h - 1.001, y + curl))
      const source = (Math.floor(row) * w + x) * 4
      const blend = row % 1
      const mist = field[source] * (1 - blend) + field[source + w * 4] * blend
      const density = Math.max(0, (mist - 136) / 82)
      const veil = Math.max(0, Math.min(1, (h - y) / 48, (y - 65) / 105))
      pixels.data[i] = 255
      pixels.data[i + 1] = 254
      pixels.data[i + 2] = 248
      pixels.data[i + 3] = 165 * density * Math.sqrt(density) * veil * fade
    }
  }
  cloud.putImageData(pixels, 0, 0)
  ctx.drawImage(cloud.canvas, -2048, 0, 4096, 946)
}

function makeSky(aspect, mobile, limit, day = false) {
  const rand = randomSource(317726291)
  const unit = Math.min(mobile ? 768 : 1024, limit / 4)
  const ctx = layer(unit * 4, unit * 1.5)
  const stars = ctx.canvas.stars = []
  const width = Math.min(2.15, aspect)
  const gradient = ctx.createLinearGradient(0, 280, 0, 1050)
  const stops = day ? [
    [0, '#144a90'], [.22, '#287cca'], [.42, '#53a8e7'],
    [.59, '#85c5ef'], [.74, '#bddff3'], [.86, '#f3eddb'], [1, '#7babc0']
  ] : [
    [0, '#010207'], [.3, '#040714'], [.48, '#0b132b'],
    [.62, '#142449'], [.72, '#233862'], [.82, '#51648a'],
    [.86, '#27385c'], [.97, '#0b1428'], [1, '#07101c']
  ]
  ctx.setTransform(unit / 1024, 0, 0, unit / 1024, unit * 2, 0)
  for (const [pos, color] of stops) gradient.addColorStop(pos, color)
  ctx.fillStyle = gradient
  ctx.fillRect(-2048, 0, 4096, 1536)
  if (day) daySky(ctx, width, aspect)
  else nightSky(ctx, width, aspect, stars)

  const daylight = [
    ['#648bb3', '#c4dee8'],
    ['#426f94', '#95bdca'],
    ['#275e70', '#649899'],
    ['#234d4e', '#285842']
  ]
  let distance = 0

  function ridge(points, color, haze, roughness, start) {
    if (day) [color, haze] = daylight[distance++]
    const profile = new Float32Array(4097)
    const span = 1024 * Math.max(.8, width)
    const pts = [[-2048, start]]
    for (let x = -1880; x < -span * .5 - 100; x += 147) pts.push([x, start + rand() * 92])
    for (const [x, y] of points) pts.push([Math.round(x * span), 410 + 1024 * y])
    for (let x = Math.round(span * .5) + 92; x < 2030; x += 126) pts.push([x, start + rand() * 98])
    pts.push([2048, start])
    function divide(a, b, low, high) {
      if (b - a < 2) {
        profile[a + 2048] = low
        return
      }
      const mid = Math.floor((a + b) / 2)
      const v = (low + high) / 2 + (rand() - .5) * Math.pow(b - a, .79) * roughness
      divide(a, mid, low, v)
      divide(mid, b, v, high)
    }
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]
      const [x1, y1] = pts[i]
      divide(x0, x1, y0, y1)
    }
    const fill = ctx.createLinearGradient(0, day ? 736 : 788, 0, day ? 945 : 958)
    fill.addColorStop(0, color)
    if (day && distance === 4) fill.addColorStop(.6, '#2b6259')
    fill.addColorStop(1, haze)
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(-2048, 1536)
    profile[4096] = profile[0]
    for (let i = 0; i <= 4096; i++) ctx.lineTo(i - 2048, profile[i])
    ctx.lineTo(2048, 1536)
    ctx.fill()
    const light = randomSource(start)
    if (day && distance > 2) {
      ctx.fillStyle = distance === 3 ? '#254e692b' : '#0c444438'
      for (let i = 0; i < 4096; i += 2) {
        const x = i - 2048
        const h = (distance - 2) * (1 + light() * 3)
        ctx.beginPath()
        ctx.moveTo(x, profile[i] - h)
        ctx.lineTo(x + h * .38, profile[i] + 1)
        ctx.lineTo(x - h * .39, profile[i] + h * .56)
        ctx.fill()
      }
    }
    if (roughness < .7) return
    ctx.save()
    ctx.clip()
    if (day) {
      const relief = layer(2048, 126)
      const image = relief.createImageData(2048, 126)
      const pixels = image.data
      for (let x = 0; x < 4096; x += 2) {
        const altitude = profile[x]
        for (let y = Math.max(660, Math.floor(altitude / 2) * 2); y < Math.min(912, altitude + 108); y += 2) {
          const depth = y - altitude
          const a = x - depth * .49 + Math.sin(y * .32 + x * .2) * 2 + light() * 2
          const p = (a + Math.sin(y * .19 - a * .04) * 5 + Math.sin(a * .54 + y * .21) * 2) & 4095
          const face = profile[(p + 6) & 4095] - profile[(p - 6) & 4095]
          const ridge = profile[(p + 24) & 4095] - profile[(p - 24) & 4095]
          const sun = Math.max(.03, Math.min(1, .34 + ridge * .014 + face * .04))
          const snow = Math.max(0, Math.min(1, (826 - y) / 83))
          const i = (y - 660) * 4096 + x * 2
          pixels[i] = 255
          pixels[i + 1] = 253
          pixels[i + 2] = 246
          pixels[i + 3] = 255 * sun * (distance === 1 ? .23 + snow * .74 : .22) * Math.min(1 - depth / 108, (912 - y) / 46)
        }
      }
      relief.putImageData(image, 0, 0)
      ctx.drawImage(relief.canvas, -2048, 660, 4096, 252)
      ctx.globalAlpha = .4
    }
    for (let i = 10; i < 4084; i += 2) {
      const x = i - 2048, y = profile[i]
      const face = profile[i - 8] - profile[i + 8]
      const len = 12 + rand() * 29
      ctx.fillStyle = face < 0 ? '#c0d7ff0d' : '#020a1e13'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 2, profile[i + 2])
      ctx.lineTo(x - len * .52 + 6, y + len)
      ctx.lineTo(x - len * .26, y + len * .45)
      ctx.fill()
    }
    ctx.restore()
  }

  ridge([[-.5,.345],[-.44,.375],[-.39,.327],[-.348,.377],[-.294,.345],[-.225,.435],
    [-.18,.40],[-.14,.453],[-.095,.421],[-.026,.482],[.049,.463],[.134,.41],[.19,.44],
    [.275,.363],[.313,.39],[.37,.30],[.414,.346],[.46,.325],[.5,.37]], '#162444', '#425880', 1.08, 728)
  ridge([[-.5,.373],[-.427,.414],[-.33,.38],[-.295,.428],[-.244,.415],[-.19,.466],
    [-.114,.46],[-.025,.50],[.077,.472],[.156,.45],[.237,.405],[.301,.45],
    [.367,.387],[.41,.4],[.5,.349]], '#0b1530', '#273c64', .8, 780)
  ridge([[-.5,.393],[-.33,.428],[-.222,.478],[-.17,.476],[-.05,.51],[.028,.511],
    [.135,.491],[.199,.46],[.28,.446],[.37,.411],[.41,.426],[.5,.383]], '#060e20', '#15243e', .4, 806)
  ridge([[-.5,.443],[-.354,.462],[-.206,.49],[-.076,.524],[.125,.519],
    [.2,.484],[.3,.474],[.5,.416]], '#050a15', '#080f1c', .14, 854)
  return ctx.canvas
}

function makePlants() {
  const ctx = layer(2048, 2048)
  const rand = randomSource(3921)
  const tau = Math.PI * 2

  function bloom(index) {
    ctx.translate(128, 256)
    ctx.scale(1, 2)
    const lean = (rand() - .5) * 1.05
    const inclination = .28 + (index * 7 % 22) / 22 * .61
    const petals = 17 + Math.floor(rand() * 9)
    const radius = 23 + rand() * 7
    const dip = (rand() - .3) * 19
    const phase = rand() * tau
    const colors = ['#d7e3ff', '#edf2ff', '#fffaf0', '#f8f6ff']
    const palette = colors[index % 4]
    const profile = []
    ctx.rotate(lean)
    for (let j = 0; j < petals; j++) {
      const t = phase + (j + rand() * .23) * tau / petals
      const x = Math.sin(t), z = -Math.cos(t)
      const length = 85 + rand() * 21 - (j % 2) * 6
      const w = (172 + rand() * 88) / petals
      const curl = (rand() - .5) * 27
      const lift = dip + (rand() - .5) * 16
      const fold = (rand() - .5) * 1.4
      const point = (s, u) => {
        const d = 13 + (length - 13) * s
        const l = curl * s * s + u * w * (.3 + .7 * Math.sin(s * 2.03))
        const px = x * d - z * l
        const py = (z * d + x * l) * inclination + lift * s * s +
          (1 - inclination) * (s * (27 * s - 19) + fold * u * w + 3 * u * u)
        return [px, py]
      }
      profile.push({ point, z, order: z + (j % 2) * .34, tint: rand() })
    }

    profile.sort((a, b) => a.order - b.order)
    for (const { point, z, tint } of profile) {
      const root = point(0, 0), tip = point(1, 0)
      function outline() {
        ctx.beginPath()
        ctx.moveTo(...root)
        ctx.bezierCurveTo(...point(.23,-.8), ...point(.63,-1.18), ...point(.925,-.9))
        ctx.quadraticCurveTo(...point(1.01,-.68), ...point(.99,-.37))
        ctx.lineTo(...point(1.01,-.08))
        ctx.lineTo(...point(.975,.14))
        ctx.quadraticCurveTo(...point(1.035,.74), ...point(.931,.88))
        ctx.bezierCurveTo(...point(.7,1.08), ...point(.22,.9), ...root)
        ctx.closePath()
      }
      const g = ctx.createLinearGradient(...root, ...tip)
      g.addColorStop(0, '#938065')
      g.addColorStop(.13, '#d4c6a9')
      g.addColorStop(.28, z > .26 ? '#c1c6d6' : '#dfe2e7')
      g.addColorStop(.7, tint < .22 ? '#e2e7f2' : palette)
      g.addColorStop(1, tint < .48 ? palette : '#fffffb')
      outline()
      ctx.save()
      ctx.shadowOffsetY = 1.5
      ctx.shadowBlur = 2.1
      ctx.shadowColor = '#101a3c56'
      ctx.fillStyle = g
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.clip()
      const light = ctx.createLinearGradient(...point(.8, -1), ...point(.8, 1))
      light.addColorStop(0, '#a2aac84d')
      light.addColorStop(.37, '#ffffff49')
      light.addColorStop(.8, '#dce4fa0a')
      light.addColorStop(1, '#7b8fab42')
      ctx.fillStyle = light
      ctx.fillRect(-124, -124, 248, 248)
      for (let k = -3; k <= 3; k++) {
        const u = k * .23 + rand() * .08
        ctx.beginPath()
        ctx.moveTo(...point(.12, u))
        ctx.bezierCurveTo(...point(.36,u), ...point(.7,u), ...point(.78 + rand() * .24,u))
        ctx.strokeStyle = k % 2 ? '#8291b129' : '#ffffff66'
        ctx.lineWidth = .4 + rand() * .9
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.translate(0, -(1 - inclination) * 7)
    ctx.scale(1, .3 + inclination * .7)
    const disk = ctx.createRadialGradient(-6,-8,2,0,0,radius)
    disk.addColorStop(0, '#a27328')
    disk.addColorStop(.61, '#d99826')
    disk.addColorStop(.86, '#efbc44')
    disk.addColorStop(1, '#845114')
    ctx.fillStyle = disk
    ctx.beginPath()
    ctx.arc(0,0,radius,0,tau)
    ctx.fill()
    for (let j = 0; j < 420; j++) {
      const a = j * 2.39996323
      const s = Math.sqrt(j / 420)
      const x = Math.sin(a) * s * radius, y = Math.cos(a) * s * radius
      ctx.fillStyle = rand() < .25 ? '#6d420c96' : '#b8680a9c'
      ctx.beginPath()
      ctx.arc(x, y, 1.08 + rand() * .85, 0, tau)
      ctx.fill()
      ctx.fillStyle = s + rand() * .4 > .79 ? '#ffdb69' : '#f7ac32'
      ctx.beginPath()
      ctx.arc(x - .15, y - .96, .55 + rand() * .83, 0, tau)
      ctx.fill()
    }
  }

  function blade(x, y, tx, ty, cx, cy, w, fill, glint) {
    ctx.beginPath()
    ctx.moveTo(x - w * .32, y)
    ctx.quadraticCurveTo(cx - w, cy, tx, ty)
    ctx.quadraticCurveTo(cx + w, cy, x + w * .32, y)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx - w, cy, tx, ty)
    ctx.quadraticCurveTo(cx - w * .31, cy, x, y)
    ctx.fillStyle = glint
    ctx.fill()
  }

  function stem() {
    const bend = 70 * (rand() - .5)
    const g = ctx.createLinearGradient(0, 5, 0, 510)
    g.addColorStop(0, '#779145')
    g.addColorStop(.28, '#426e3a')
    g.addColorStop(1, '#153b24')
    ctx.beginPath()
    ctx.moveTo(128, 510)
    ctx.quadraticCurveTo(128 + bend, 256, 128, 4)
    ctx.strokeStyle = g
    ctx.lineWidth = 4.7 + rand() * 1.9
    ctx.stroke()
    for (let i = 0; i < 7; i++) {
      const t = .19 + i * .105
      const x = 128 + 2 * t * (1 - t) * bend
      const y = t * 508
      const side = i % 2 ? -1 : 1
      const dx = (38 + rand() * 55) * side
      blade(x, y, x + dx, y - 25 - rand() * 39, x + dx * .34, y - 69, 13 + rand() * 9,
        '#245337', '#8eb74f5a')
    }
  }

  function grass(index) {
    const palette = ['#94a95b','#6c9450','#9bae5d','#729850','#52783a','#adc067']
    const wind = [9,-15,21,-4][index-26]
    for (let i = 0; i < 24; i++) {
      const root = 26 + (i*79 % 203) + rand()*5
      const height = 190 + rand()*225 - 78*Math.abs(root-128)/100
      const lean = wind + 29*(rand()-.5)
      const count = 7 + Math.floor(rand()*5)
      for (let j = 0; j < count; j++) {
        const x = root + rand()*12 - 6
        const y = 425 + i*2.7 + rand()*16
        const spread = 2*j/(count-1)-1
        const length = height*(.61+rand()*.46)*(1-.32*Math.abs(spread))
        const dx = lean + spread*(21+rand()*43)
        const tip = Math.min(249,Math.max(7,x+dx))
        const bend = Math.max(12,Math.min(244,x+dx*(.05+rand()*.48)))
        const high = Math.max(9,y-length)
        const curve = Math.max(10,high+length*(.41-rand()*.55))
        const light = rand()
        const color = ctx.createLinearGradient(x,y,tip,high)
        color.addColorStop(0,'#142d1c')
        color.addColorStop(.38,light > .55 ? '#264826' : '#1a3e23')
        color.addColorStop(.81,light > .55 ? '#497132' : '#355c2f')
        color.addColorStop(1,palette[Math.floor(rand()*palette.length)])
        blade(x,y,tip,high,bend,curve,1.24+rand()*2.13,color,
          light > .89 ? '#efef9555' : light > .51 ? '#cad57c30' : '#afcf8f18')
      }
    }
    const fade = ctx.createLinearGradient(0,313,0,494)
    fade.addColorStop(0,'#000')
    fade.addColorStop(.55,'#000e')
    fade.addColorStop(1,'#0000')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(0,0,256,512)
    const edge = ctx.createLinearGradient(0,0,256,0)
    edge.addColorStop(0,'#0000')
    edge.addColorStop(.18,'#000')
    edge.addColorStop(.82,'#000')
    edge.addColorStop(1,'#0000')
    ctx.fillStyle = edge
    ctx.fillRect(0,0,256,512)
  }

  for (let i = 0; i < 32; i++) {
    ctx.save()
    ctx.translate((i % 8) * 256, Math.floor(i / 8) * 512)
    ctx.beginPath()
    ctx.rect(2, 2, 252, 508)
    ctx.clip()
    if (i < 22) bloom(i)
    else if (i < 26) stem()
    else if (i < 30) grass(i)
    else {
      ctx.translate(128, 256)
      ctx.scale(1, 2)
      halo(ctx, 0, 0, 118, i === 30 ? '#ffb3332c' : '#accbff30')
      halo(ctx, 0, 0, 51, i === 30 ? '#ffd44190' : '#deedff95')
      halo(ctx, 0, 0, 21, '#fffcecff')
      ctx.fillStyle = '#fffce9'
      if (i === 31) {
        ctx.beginPath()
        for (let j = 0; j < 8; j++) {
          const r = j % 2 ? 7 : j % 4 ? 61 : 48
          ctx.lineTo(Math.cos(j * tau / 8) * r, Math.sin(j * tau / 8) * r)
        }
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(0, 0, 9, 0, tau)
      ctx.fill()
    }
    ctx.restore()
  }
  return ctx.canvas
}

function makeTurf() {
  const size = 1024, mask = size-1
  const ctx = layer(size,size)
  const rand = randomSource(511)
  const light = new Float32Array(size*size)
  const fibers = new Float32Array(size*size)
  const image = ctx.createImageData(size,size)
  const pixels = image.data
  for (let stride = 128; stride >= 4; stride /= 2) {
    const n = size/stride
    const values = new Float32Array(n*n)
    for (let i = 0; i < values.length; i++) values[i] = rand()-.5
    for (let row = 0; row < size; row++) {
      const top = Math.floor(row/stride)*n, bottom = (top+n)%values.length
      const y = row%stride/stride
      const t = y*y*(3-2*y)
      for (let k = 0; k < n; k++) {
        const next = (k+1)%n
        const a = values[top+k]*(1-t)+values[bottom+k]*t
        const b = values[top+next]*(1-t)+values[bottom+next]*t
        const offset = row*size+k*stride
        for (let j = 0; j < stride; j++) {
          const x = j/stride
          light[offset+j] += a+(b-a)*x*x*(3-2*x)
        }
      }
    }
  }
  for (let i = 0; i < 14800; i++) {
    const rootX = rand()*size, rootY = rand()*size
    const angle = rand()*Math.PI*2
    for (let j = 0; j < 5; j++) {
      const a = angle + (rand()-.5)*2.8
      const dx = Math.cos(a), dy = Math.sin(a)
      const length = 9+rand()*29
      const curve = (rand()-.5)*.8
      const value = rand()*1.45-.77
      for (let s = 0; s < length; s++) {
        const t = s/length
        const x = rootX + s*(dx-dy*curve*t)
        const y = rootY + s*(dy+dx*curve*t)
        const ix = Math.floor(x), iy = Math.floor(y)
        const x0 = ix&mask, x1 = (ix+1)&mask
        const y0 = (iy&mask)*size, y1 = ((iy+1)&mask)*size
        const u = x-ix, v = y-iy
        const intensity = (value+.79*t-.3)*(1-t*t)
        fibers[y0+x0] += (1-u)*(1-v)*intensity
        fibers[y0+x1] += u*(1-v)*intensity
        fibers[y1+x0] += (1-u)*v*intensity
        fibers[y1+x1] += u*v*intensity
      }
    }
  }
  for (let i = 0; i < light.length; i++) {
    const shade = light[i]+fibers[i]*1.3+(rand()-.5)*.46
    pixels[i*4] = Math.max(13,50+shade*29)
    pixels[i*4+1] = Math.max(31,83+shade*34)
    pixels[i*4+2] = Math.max(19,38+shade*11)
    pixels[i*4+3] = 255
  }
  ctx.putImageData(image,0,0)
  return ctx.canvas
}
