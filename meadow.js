function createRenderer(canvas, atlas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true })
  const turf = makeTurf()
  if (!gl) {
    const ctx = canvas.getContext('2d', { alpha: false })
    let sky, sun
    const dusk = layer(2048,2048)
    dusk.drawImage(atlas,0,0)
    dusk.globalCompositeOperation = 'source-atop'
    dusk.fillStyle = '#00132b9c'
    dusk.fillRect(1536,1024,512,512)
    dusk.fillRect(0,1536,1536,512)
    return {
      sky(image, day) { sky = image; sun = day },
      paint(data, count, left, top, range, day, meteor, eyeX, eyeZ, eyeY, pan, pitch, focal) {
        const w = canvas.width, h = canvas.height, u = sky.width / 4
        const scene = day > .5 ? sun : sky
        const flowers = day > .5 ? atlas : dusk.canvas
        const start = ((left % 4) + 4) % 4
        const visibleHeight = Math.min(1,1.5 - top)
        ctx.fillStyle = day > .5 ? '#385335' : '#070e18'
        ctx.fillRect(0,0,w,h)
        ctx.drawImage(scene, start * u, top * u, range * u, u * visibleHeight, 0, 0, w, h * visibleHeight)
        if (start + range > 4) {
          const extra = (start + range - 4) / range * w
          ctx.drawImage(scene, 0, top * u, extra * range / w * u, u * visibleHeight, w - extra, 0, extra, h * visibleHeight)
        }
        drawHills(ctx,turf,eyeX,eyeZ,eyeY,pan,pitch,focal,day)
        if (meteor[3] > 0) {
          const x = w / 2 + meteor[0] * h, y = meteor[1] * h
          const tx = x - meteor[2] * h * .18, ty = y - h * .054
          const tail = ctx.createLinearGradient(tx,ty,x,y)
          tail.addColorStop(0,'#a8caff00')
          tail.addColorStop(1,'#ffffff')
          ctx.globalAlpha = meteor[3]
          ctx.strokeStyle = tail
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.moveTo(tx,ty)
          ctx.lineTo(x,y)
          ctx.stroke()
          halo(ctx,x,y,10,'#eef5ff')
          ctx.globalAlpha = 1
        }
        for (let n = 0; n < count * 10; n += 10) {
          const x = data[n] * h + w / 2, y = data[n + 1] * h
          const width = data[n + 2] * h, height = data[n + 3] * h
          const index = data[n + 4]
          ctx.globalAlpha = Math.min(1, data[n + 6] * data[n + 7])
          if (index === 32) {
            ctx.fillStyle = day > .5 ? '#668139' : '#1f4637'
            ctx.fillRect(x-width*.5,y-height,width,height)
          } else {
            ctx.drawImage(flowers, (index % 8) * 256, (index >> 3) * 512, 256, 512,
              x - width * .5 + data[n + 5] * h, y - height, width, height)
          }
        }
        ctx.globalAlpha = 1
      },
      basic: true,
      limit: 4096
    }
  }

  const program = gl.createProgram()
  function shader(type, source) {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
    precision highp float;
    layout(location=0) in vec4 box;
    layout(location=1) in vec4 plant;
    layout(location=2) in vec2 distanceZ;
    uniform vec4 view;
    uniform vec4 camera;
    uniform vec2 angle;
    uniform highp int surface;
    out vec2 uv;
    out vec2 frame;
    flat out vec3 shade;
    out vec3 terrain;
    vec3 hill(vec2 pos) {
      float k = 3.14159265 / 36.;
      vec2 p = pos * k;
      float a = 2.*p.x + .34*sin(2.*p.y);
      float b = 4.*p.y-p.x;
      float c = 4.*p.x+2.*p.y;
      float d = 5.*p.y-2.*p.x;
      float e = 8.*p.x+6.*p.y;
      float ridge = 1.-cos(a);
      float height = 1.42+.24*sin(b);
      float y = ridge*height + .17*sin(c) + .095*sin(d) + .057*sin(e);
      vec2 slope = sin(a)*height*vec2(2.,.68*cos(2.*p.y))
                 + .24*ridge*cos(b)*vec2(-1.,4.)
                 + .17*cos(c)*vec2(4.,2.) + .095*cos(d)*vec2(-2.,5.)
                 + .057*cos(e)*vec2(8.,6.);
      return vec3(y,slope*k);
    }
    void main() {
      terrain = vec3(0.);
      if (surface == 1) {
        vec2 cell = vec2(gl_VertexID % 161,gl_VertexID / 161) - 80.;
        vec2 world = (floor(camera.xy/.75) + cell)*.75;
        vec2 rel = world - camera.xy;
        float radius = length(rel);
        vec3 hillData = hill(world);
        float y = hillData.x + .045 + .23*smoothstep(8.,27.,radius) - camera.z;
        vec2 axis = vec2(sin(camera.w),cos(camera.w));
        float side = dot(rel,vec2(axis.y,-axis.x));
        float forward = dot(rel,axis);
        float depth = forward*cos(angle.x)+y*sin(angle.x);
        float vertical = y*cos(angle.x)-forward*sin(angle.x);
        vec2 projected = vec2(side/view.w,vertical)*angle.y*2.;
        gl_Position = vec4(projected.x,projected.y-.038*depth,1.001*depth-.11,depth);
        terrain = vec3(hillData.yz,radius);
        uv = world;
        frame = vec2(0.);
        shade = vec3(0.);
        return;
      }
      vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      if (surface == 0) {
        frame = p;
        uv = (view.xy + p * vec2(view.z, 1.)) / vec2(4.,1.5);
        shade = vec3(1.);
      } else {
        float index = plant.x;
        vec2 corner = vec2(mod(index,8.), floor(index / 8.));
        uv = (corner + mix(vec2(.012), vec2(.988), p)) / vec2(8.,4.);
        frame = box.xy + (p - vec2(.5,1.)) * box.zw;
        frame.x = .5 + (frame.x + (1.-p.y)*plant.y) / view.w;
        shade = vec3(plant.z, plant.w, index);
      }
      float z = surface == 0 ? 0. : 1.001 - .11/max(.065,mix(distanceZ.x,distanceZ.y,p.y));
      gl_Position = vec4(frame.x * 2. - 1., 1. - frame.y * 2., z, 1.);
    }`)
  shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform sampler2D tex;
    uniform sampler2D sunny;
    uniform sampler2D ground;
    uniform highp int surface;
    uniform vec2 viewport;
    uniform vec4 view;
    uniform float daylight;
    uniform vec4 meteor;
    in vec2 uv;
    in vec2 frame;
    in vec3 terrain;
    flat in vec3 shade;
    out vec4 result;
    void main() {
      vec4 c;
      if (surface == 1) {
        vec3 normal = normalize(vec3(-terrain.x,1.,-terrain.y));
        float light = dot(normal,normalize(vec3(.64,.77,.25)));
        vec3 fine = texture(ground, uv*.25).rgb;
        vec3 grass = texture(ground, mat2(.8,.6,-.6,.8)*uv/1.8).rgb;
        float cover = texture(ground, uv/18.).g;
        vec3 color = mix(fine,grass,.29) * (1.04 + .74*(cover-.3));
        color *= (1.03+.74*(light-.72));
        vec3 night = color * vec3(.19,.36,.52) + vec3(.003,.017,.041);
        vec3 day = color * vec3(1.16,1.13,1.05);
        vec3 haze = mix(vec3(.038,.088,.123),vec3(.31,.53,.45),daylight);
        vec3 land = mix(mix(night,day,daylight),haze,smoothstep(10.,75.,terrain.z)*.65);
        vec2 corner = gl_FragCoord.xy / viewport - .5;
        result = vec4(land * (1.-mix(.47,.23,daylight)*dot(corner,corner)),1.);
        return;
      }
      if (surface == 0) {
        if (daylight == 1.) c = texture(sunny, uv);
        else if (daylight == 0.) c = texture(tex, uv);
        else c = mix(texture(tex,uv), texture(sunny,uv), daylight);
        if (meteor.w > 0.) {
          vec2 pos = (frame - vec2(.5,0.)) * vec2(view.w,1.) - meteor.xy;
          vec2 dir = normalize(vec2(meteor.z,.30));
          float s = clamp(-dot(pos,dir),0.,.19);
          float width = length(pos + dir * s);
          float tail = (1.-s/.19) * (1.-s/.19);
          float glow = (exp(-width*1450.) * 1.9 + exp(-width*290.)*.28) * tail;
          c.rgb += meteor.w * vec3(.74,.85,1.) * (glow + 1.6*exp(-length(pos)*295.));
        }
      } else if (shade.z > 31.5) {
        c = vec4(mix(vec3(.085,.21,.169),vec3(.38,.51,.19),daylight)*shade.x,1.)*shade.y;
      } else {
        float detail = shade.z < 22. ? -.53 : -.08;
        if (shade.z >= 26. && shade.z < 30.) detail = -1.12;
        c = texture(tex,uv,detail);
        if (c.a < .012) discard;
        if (shade.z < 22.) {
          vec3 moon = c.rgb * vec3(.93,.975,1.06);
          vec3 warm = c.rgb * vec3(1.055,1.03,.96);
          c.rgb = mix(moon,warm,daylight) * shade.x;
          c.rgb += mix(vec3(.051,.094,.185),vec3(.34,.46,.49),daylight) * max(0.,1.-shade.x) * c.a;
        } else if (shade.z < 30.) {
          vec3 ambient = shade.z < 26. ? vec3(.51,.68,.91) : vec3(.27,.445,.64);
          c.rgb *= mix(ambient,vec3(1.3,1.27,1.),daylight) * shade.x;
        } else {
          c.rgb *= shade.x;
        }
        c *= shade.y;
      }
      vec2 d = frame - .5;
      c.rgb *= 1. - mix(.55,.28,daylight) * dot(d,d);
      result = c;
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  function texture(mipmap) {
    const map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, map)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mipmap ? gl.CLAMP_TO_EDGE : gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return map
  }
  function upload(image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  }
  const plants = texture(true)
  upload(atlas)
  gl.generateMipmap(gl.TEXTURE_2D)
  const sky = texture(false)
  const sun = texture(false)
  gl.activeTexture(gl.TEXTURE2)
  const ground = texture(true)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT)
  upload(turf)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  gl.uniform1i(gl.getUniformLocation(program, 'ground'), 2)
  const camera = gl.getUniformLocation(program,'camera')
  const angle = gl.getUniformLocation(program,'angle')
  gl.uniform1i(gl.getUniformLocation(program, 'sunny'), 1)
  const day = gl.getUniformLocation(program, 'daylight')
  const streak = gl.getUniformLocation(program, 'meteor')
  const view = gl.getUniformLocation(program, 'view')
  const pass = gl.getUniformLocation(program, 'surface')
  const viewport = gl.getUniformLocation(program, 'viewport')
  const triangles = new Uint16Array(160*160*6)
  let t = 0
  for (let iz = 0; iz < 160; iz++) {
    for (let ix = 0; ix < 160; ix++) {
      const a = iz*161+ix
      triangles[t++] = a
      triangles[t++] = a+161
      triangles[t++] = a+1
      triangles[t++] = a+1
      triangles[t++] = a+161
      triangles[t++] = a+162
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  for (let i = 0; i < 3; i++) {
    gl.vertexAttribPointer(i, i===2 ? 2 : 4, gl.FLOAT, false, 40, i * 16)
    gl.vertexAttribDivisor(i, 1)
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    limit: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    sky(image, sunny) {
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, sun)
      upload(sunny)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, sky)
      upload(image)
    },
    paint(data, count, left, top, range, sunlight, meteor, x, z, height, pan, pitch, focal) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(viewport,canvas.width,canvas.height)
      gl.uniform4f(view, left, top, range, canvas.width / canvas.height)
      gl.uniform1f(day, sunlight)
      gl.uniform4fv(streak, meteor)
      gl.uniform4f(camera,x,z,height,pan)
      gl.uniform2f(angle,pitch,focal)
      gl.disable(gl.BLEND)
      gl.disable(gl.DEPTH_TEST)
      gl.depthMask(true)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform1i(pass, 0)
      gl.bindTexture(gl.TEXTURE_2D, sky)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.enable(gl.DEPTH_TEST)
      gl.uniform1i(pass,1)
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.uniform1i(pass,2)
      gl.bindTexture(gl.TEXTURE_2D, plants)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW, 0, Math.max(10, count * 10))
      gl.enableVertexAttribArray(0)
      gl.enableVertexAttribArray(1)
      gl.enableVertexAttribArray(2)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      gl.disableVertexAttribArray(0)
      gl.disableVertexAttribArray(1)
      gl.disableVertexAttribArray(2)
    }
  }
}

function elevation(x, z) {
  const k = Math.PI / 36
  const ridge = 1 - Math.cos(x * k * 2 + .34 * Math.sin(z * k * 2))
  return ridge * (1.42 + .24 * Math.sin(k * (z * 4 - x))) +
    .17 * Math.sin(k * (x * 4 + z * 2)) + .095 * Math.sin(k * (z * 5 - x * 2)) +
    .057 * Math.sin(k * (x * 8 + z * 6))
}

function drawHills(ctx, turf, x, z, y, pan, pitch, focal, day) {
  const {width:w, height:h} = ctx.canvas
  const sx = Math.sin(pan), cx = Math.cos(pan)
  const sy = Math.sin(pitch), cy = Math.cos(pitch)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0,h)
  for (let column = 0; column <= w+4; column += 4) {
    const side = (column-w/2)/(h*focal)
    let rim = h
    for (let d=1; d<64; d+=.44+d*.023) {
      const u = x+d*(sx*cy+cx*side), v = z+d*(cx*cy-sx*side)
      const level = elevation(u,v) + .05 + .22*Math.min(1,d/25) - y
      const forward = d*cy
      const depth = forward*cy+level*sy
      if (depth > .2) rim = Math.min(rim,(.519-(level*cy-forward*sy)*focal/depth)*h)
    }
    ctx.lineTo(column,rim)
  }
  ctx.lineTo(w,h)
  ctx.clip()
  ctx.fillStyle = ctx.createPattern(turf,'repeat')
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle = day>.5 ? '#346d4c30' : '#001229b8'
  ctx.fillRect(0,0,w,h)
  ctx.restore()
}

function makeField(basic) {
  const rand = randomSource(1129)
  const grid = Array.from({ length: 144 }, () => [])
  const cells = Array.from({ length: 240 * 240 }, () => [])
  const firstView = []
  function plant(x,z,tile,h,diameter,light) {
    const cell = Math.floor((z + 36) / 6) * 12 + Math.floor((x + 36) / 6)
    grid[cell].push(x,z,elevation(x,z),tile,h,diameter,light,rand()*6.28,1.3*x+.67*z)
  }
  function place(x,z,h,size) {
    const ix = Math.floor((x+36) / .3)
    const iz = Math.floor((z+36) / .3)
    for (let b = -1; b <= 1; b++) {
      for (let a = -1; a <= 1; a++) {
        const cell = cells[(iz+b+240)%240 * 240 + (ix+a+240)%240]
        for (let p = 0; p < cell.length; p += 2) {
          const dx = Math.abs(x-cell[p]), dz = Math.abs(z-cell[p+1])
          if (Math.min(dx,72-dx)**2 + Math.min(dz,72-dz)**2 < .293**2) return false
        }
      }
    }
    if (z > .6 && z < 5 && Math.abs(x) < z*1.6) {
      const px = x/z, py = (1.52-elevation(x,z)-h)/z
      const r = size*.38/z
      for (let i=0; i<firstView.length; i+=3) {
        if ((px-firstView[i])**2 + (py-firstView[i+1])**2 < (r+firstView[i+2])**2) return false
      }
      firstView.push(px,py,r)
    }
    cells[iz * 240 + ix].push(x,z)
    return true
  }
  const total = basic ? 42000 : 94000
  for (let i = 0; i < total; i++) {
    const x = (rand() - .5) * 72, z = (rand() - .5) * 72
    const patch = Math.cos(.96 * x - .69 * z) * Math.sin(.85 * z + .34 * x)
    if (rand() < .22 - patch * .61) continue
    const h = .562 + rand() * .368 + patch * .054
    const size = .166 + rand() * .084
    if (!place(x,z,h,size)) continue
    plant(x,z,Math.floor(rand()*22),h,size,.86+rand()*.28)
  }
  const rows = basic ? 164 : 225
  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < rows; ix++) {
      const x = (ix+rand()*.87)*72/rows-36
      const z = (iz+rand()*.87)*72/rows-36
      plant(x,z,26+Math.floor(rand()*4),.364+rand()*.194,.82+rand()*.29,.7+rand()*.52)
    }
  }
  for (let i = 0; i < 435; i++) {
    plant(rand()*72-36,rand()*72-36,30,1+rand()*1.7,.12+rand()*.19,1.2)
  }
  return grid.map(cell => new Float32Array(cell))
}

function startMeadow(canvas, state, look) {
  const { reduce } = state
  const atlas = makePlants()
  let renderer = createRenderer(canvas, atlas)
  const field = makeField(renderer.basic)
  const packed = new Float32Array(64000 * 10)
  const visible = new Float32Array(packed.length)
  const previous = new Int32Array(packed.length / 10)
  const buckets = new Int32Array(8192)
  const damp = (a,b,speed,dt) => a+(b-a)*(1-Math.exp(-dt*speed))
  const wrap = v => v-72*Math.floor((v+36)/72)
  const saturate = a => Math.max(0, Math.min(1, a))
  const meteor = new Float32Array(4)
  let distance = 0, flight = 0, nextStar = 6 + Math.random() * 5
  let origin = 0, altitude = 0
  let aspect, sky, sun, skyWidth
  let time = 0, step = 0, last = 0, vx = 0, vz = 0, x = 0, z = 0, yaw = 0, pitch = 0
  let jump = 0, verticalSpeed = 0, daylight = Number(state.day)
  let loop, resized = false, previousFrame = 0, n = 0

  function resize() {
    const mobile = state.mobile
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(Math.max(1.15, devicePixelRatio || 1), mobile ? 2 : 1.65,
      Math.sqrt((mobile ? 1650000 : 3750000) / (w*h)))
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    aspect = w/h
    skyWidth = Math.min(aspect, 2.66)
    if (!sky || Math.abs(skyWidth - sky.aspect) > .14) {
      sky = makeSky(skyWidth, mobile, renderer.limit)
      sun = makeSky(skyWidth, mobile, renderer.limit, true)
      sky.aspect = skyWidth
      renderer.sky(sky,sun)
    }
    resized = false
  }

  function sprite(screen,bottom,w,h,tile,wind,light,alpha,d,depth=d,baseDepth=depth) {
    if (bottom < 0 || bottom - h > 1 || Math.abs(screen) > aspect*.5 + w*.5 + Math.abs(wind)) return
    if (n >= visible.length) return
    visible[n] = screen
    visible[n+1] = bottom
    visible[n+2] = w
    visible[n+3] = h
    visible[n+4] = tile
    visible[n+5] = wind
    visible[n+6] = light
    visible[n+7] = alpha
    visible[n+8] = depth
    visible[n+9] = baseDepth
    const bucket = Math.max(0,Math.floor(d*128))
    previous[n / 10] = buckets[bucket]
    buckets[bucket] = n
    n += 10
  }

  function nightLights(left,top) {
    meteor[3] = 0
    if (daylight >= 1 || reduce) return
    for (let i = 0; i < sky.stars.length; i++) {
      const star = sky.stars[i]
      const dx = (star[0]-left) - 4*Math.floor((star[0]-left)/4)
      if (dx > skyWidth) continue
      const t = time * (1.2 + i%13 * .174) + i * 4.13
      const pulse = .5 + .5*Math.sin(t + .57*Math.sin(t*.43))
      const size = star[2] * (.009 + .014*pulse*pulse)
      const glow = (1-daylight)*star[3] * (.16+.84*pulse)
      sprite((dx/skyWidth-.5)*aspect,star[1]-top+size/2,size,size,31,0,1.56,glow,63)
    }
    if (time >= nextStar) {
      flight = time
      nextStar = time + 19 + Math.random()*29
      distance = Math.min(.61,aspect*.58)
      meteor[2] = Math.random() < .5 ? 1 : -1
      origin = (Math.random()-.5) * (aspect-distance)*.76 - meteor[2]*distance*.5 + left
      altitude = .44 + Math.random()*.071
    }
    const progress = (time-flight)/1.08
    if (flight && progress < 1) {
      meteor[0] = origin - left + progress*distance*meteor[2]
      meteor[1] = altitude - top + progress*distance*.3
      meteor[3] = (1-daylight) * Math.sin(progress * Math.PI)
    }
  }

  function draw(dt) {
    const speed = (state.sprint ? 6.85 : 3.65) / Math.max(1, Math.hypot(state.x,state.z))
    const stroll = state.mobile && !reduce && !state.paused
    const target = Number(state.day)
    daylight = reduce ? target : damp(daylight,target,5.5,dt)
    if (Math.abs(daylight-target)<.003) daylight = target
    if (!state.paused) {
      yaw = damp(yaw,look.yaw,state.mobile ? 7 : 18,dt)
      pitch = damp(pitch,look.pitch,state.mobile ? 7 : 18,dt)
    }
    if (state.jump) {
      if (!state.mobile && !state.paused && jump === 0) verticalSpeed = 4.34
      state.jump = false
    }
    if (jump || verticalSpeed) {
      jump = Math.max(0,jump + verticalSpeed*dt - 6.7*dt*dt)
      verticalSpeed = jump ? verticalSpeed-13.4*dt : 0
    }
    const c = Math.cos(yaw), s = Math.sin(yaw)
    vx = damp(vx,(state.x*c + state.z*s)*speed,12,dt)
    vz = damp(vz,stroll ? .52 : (state.z*c - state.x*s)*speed,12,dt)
    x = wrap(x+vx*dt)
    z = wrap(z+vz*dt)
    const pace = Math.hypot(vx,vz)
    step += Math.min(16,pace*3.47)*dt
    time += reduce ? 0 : dt
    const bob = reduce ? 0 : Math.min(1,pace/2) * Math.max(0,1-jump*3)
    const sway = .028*Math.sin(step)*bob
    const cameraX = x + sway*c
    const cameraZ = z - sway*s
    const cameraY = elevation(x,z)+1.52+jump+.029*Math.sin(step*2)*bob+.009*Math.sin(time*1.07)
    const tilt = pitch+.003*Math.sin(.85*time)-.014*bob
    const sy = Math.sin(tilt), cy = Math.cos(tilt)
    const focal = aspect < .85 ? .74 : .865
    const far = renderer.basic ? 30 : (state.mobile ? 42 : 51)
    const horizon = .519
    const left = 2 - skyWidth/2 + yaw*(2/Math.PI) + .022*Math.sin(x*Math.PI/36)
    const top = .4 - tilt*focal
    n = 0
    buckets.fill(-1)
    nightLights(left,top)
    const x0 = Math.floor((cameraX + 36 - far) / 6)
    const z0 = Math.floor((cameraZ + 36 - far) / 6)
    const x1 = Math.floor((cameraX + 36 + far) / 6)
    const z1 = Math.floor((cameraZ + 36 + far) / 6)
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const cx = ix*6-33-cameraX, cz = iz*6-33-cameraZ
        const forward = cx*s + cz*c
        if (forward < -4.5 || forward > far+4.5 || cx*cx+cz*cz > (far+4.5)**2) continue
        if (Math.abs(cx*c-cz*s) > (forward+6)*aspect*.79+6) continue
        const gx = (ix+12)%12, gz = (iz+12)%12
        const row = field[gz*12+gx]
        const ox = (ix-gx)*6-cameraX, oz = (iz-gz)*6-cameraZ
        for (let i=0; i<row.length; i+=9) {
          const dx = row[i]+ox, dz = row[i+1]+oz
          const d = dx*s + dz*c
          const tile = row[i+3]
          if (d < .1 || d > far || (tile===30 && d > 17)) continue
          const tuft = tile >= 26 && tile < 30
          const tall = tuft && row[i+7] < (renderer.basic ? 1.25 : 1.02)
          if (tuft && !tall && d > 20) continue
          const side = dx*c-dz*s
          if (Math.abs(side) > d*aspect*.74 + 1.5) continue
          const radius = Math.sqrt(dx*dx+dz*dz)
          if (radius > far) continue
          const farGrass = tall ? saturate((radius-10)/11) : 0
          const h = row[i+4]+.18*farGrass, seed = row[i+7]
          const y = row[i+2]-cameraY
          const head = y+h
          const depth = d*cy + head*sy
          if (depth < .16) continue
          const k = focal/depth
          const v = horizon-(head*cy-d*sy)*k
          if (v > 1+k*.35) continue
          const light = row[i+6]
          if (tile === 30) {
            if (daylight === 1) continue
            const alpha = (1-daylight)*(.55+.45*Math.sin(time*1.3+seed))*saturate((d-.4)*1.3)*saturate((17-d)*.23)
            const size = k*row[i+5]
            sprite((side+.27*Math.sin(.78*time+seed))*k,v+.16*k*Math.sin(seed+time),size,size,tile,0,light,alpha,d,depth)
            continue
          }
          const wave = radius > 22 ? 0 : (.008*Math.sin(time*1.55+seed) + .023*Math.sin(time*1.14+row[i+8])) * h * saturate((22-radius)*.22)
          const bx = (side+wave)*k
          const fade = saturate((far-radius)*.115)
          if (tile < 22) {
            const spread = 1+.29*saturate((radius-7)/23)
            const width = row[i+5]*k*spread
            const fog = 1-.45*saturate(radius/42)
            sprite(bx,v+width*.5,width,width,tile,0,light*fog,fade,d*.84,depth)
          }
          const baseDepth = Math.max(.17,d*cy+y*sy)
          const base = horizon-(y*cy-d*sy)*focal/baseDepth
          const sx = side*focal/baseDepth
          const alpha = saturate((20-radius)*.19)
          if (tile < 22) {
            if (alpha > 0) sprite(sx,base,.31*k,base-v,22+(tile%4),bx-sx,light,alpha*fade,d,depth,baseDepth)
            if (alpha < 1) {
              const thickness = Math.max(.009*k, .82/canvas.height)
              sprite(sx,base,thickness,base-v,32,bx-sx,light,fade*(1-alpha)*.89,d,depth,baseDepth)
            }
          } else {
            const opacity = tall ? fade : alpha
            if (opacity > 0) sprite(sx,base,row[i+5]*k*(1+farGrass*.67),base-v,tile,bx-sx,light,opacity,d+.24,depth,baseDepth)
          }
        }
      }
    }
    let dst = 0
    for (let i = buckets.length-1; i>=0; i--) {
      for (let k = buckets[i]; k !== -1; k = previous[k / 10]) {
        for (let j = 0; j<10; j++) packed[dst++] = visible[k+j]
      }
    }
    renderer.paint(packed,n/10,left,top,skyWidth,daylight,meteor,cameraX,cameraZ,cameraY,yaw,tilt,focal)
  }

  function animate(now) {
    loop = requestAnimationFrame(animate)
    if (resized) resize()
    if (!aspect) return
    if ((state.mobile || renderer.basic) && now - previousFrame < 1000 / 32) return
    if (reduce && !state.jump && !jump && daylight === Number(state.day) && !state.x && !state.z && !vx && !vz &&
        Math.abs(yaw-look.yaw)+Math.abs(pitch-look.pitch) < .001 && previousFrame) return
    const dt = last ? Math.min((now-last)*.001,.075) : 0
    last = previousFrame = now
    if (Math.abs(vx)+Math.abs(vz)<.001) vx = vz = 0
    draw(dt)
  }

  window.addEventListener('resize',()=>{ resized = true; previousFrame = 0 })
  document.addEventListener('visibilitychange',()=>{ last = 0 })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    cancelAnimationFrame(loop)
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    renderer = createRenderer(canvas, atlas)
    renderer.sky(sky,sun)
    last = previousFrame = 0
    loop = requestAnimationFrame(animate)
  })
  resize()
  loop = requestAnimationFrame(animate)
}
