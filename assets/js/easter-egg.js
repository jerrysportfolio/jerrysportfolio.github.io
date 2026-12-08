// Easter egg: clicking the name on the home page plays an impact-frame strike with sound, then the
// home cards fall under gravity and can be dragged. Shader and sound adapted from a teammate's "Cinder" study.
(function () {
  var STEP = 120, END = 19, WORD = 'JERRY';
  // The lettering font, loaded here so no page needs its own tag for it.
  var font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,900&display=swap';
  font.onload = function () { if (document.fonts) document.fonts.load('900 expanded 100px Archivo'); };
  document.head.appendChild(font);

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 R,P;uniform float K;uniform sampler2D ph,lo,lg;',
    'const vec3 BONE=vec3(.875,.851,.8),INK=vec3(.129,.118,.102),FIRE=vec3(.878,.329,.11),GOLD=vec3(.949,.702,.239),HOT=vec3(1.,.953,.839),W=vec3(.299,.587,.114);',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float wedge(vec2 q,float seed){float a=atan(q.y,q.x)/6.2831853+.5,n=64.,s=floor(a*n),f=fract(a*n)-.5,h=hash(vec2(s,seed)),h2=hash(vec2(s+11.,seed)),r=length(q),r0=.3+h2*1.1;return step(.6,h)*step(abs(f),.5*clamp((r-r0)/1.4,0.,1.)*(.35+h2*.65));}',
    'float ht(float L){float a=.5;vec2 g=mat2(cos(a),-sin(a),sin(a),cos(a))*gl_FragCoord.xy;float cs=max(6.,R.y/100.);return step(length(fract(g/cs)-.5),sqrt(clamp(1.-L*1.12,0.,1.))*.72);}',
    'void main(){',
    ' vec2 p=(gl_FragCoord.xy-.5*R)/R.y*2.,uv=gl_FragCoord.xy/R;uv.y=1.-uv.y;',
    ' vec3 real=texture2D(ph,uv).rgb,col=real;float L=dot(real,W),Lb=dot(texture2D(lo,uv).rgb,W);',
    ' vec2 q=p-P;float r=length(q),Lh=mix(Lb,L,.55),tt=step(.42,Lh);vec3 prn=mix(BONE,INK,ht(Lh));',
    ' float bd=r*(1.+1.2*(Lb-.45)+.18*(L-Lb))+(vn(p*3.+7.)-.5)*.1,wg=wedge(q,floor(K*.5)+3.);',
    ' if(K<2.){col=INK;if(wedge(q,1.)>0.)col=BONE;if(r<.16)col=FIRE;if(r<.07)col=HOT;}',
    ' else{float nb=clamp(K-5.,0.,4.);',
    '  if(K<6.){float RR=K<3.?.3:K<4.?.7:K<5.?1.25:2.1;if(r<RR)col=prn;if(r<RR&&r>RR-.11)col=FIRE;if(r>RR&&r<RR+.012)col=INK;if(r<.06)col=HOT;}',
    '  else if(K<10.){col=prn;if(K>=7.&&wg>0.)col=INK;}',
    '  else{col=FIRE;if(wedge(q,3.)>0.)col=INK;nb=0.;}',
    '  if(nb>=4.&&bd<.6)col=INK;if(nb>=4.&&bd<.57)col=BONE;if(nb>=3.&&bd<.4)col=FIRE;if(nb>=2.&&bd<.25)col=GOLD;if(nb>=1.&&bd<.12)col=HOT;',
    '  if(K>=10.&&texture2D(lg,vec2(gl_FragCoord.x/R.x,1.-gl_FragCoord.y/R.y)).r>.5)col=real;',
    ' }',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  // Sound: all synthesised, from the same artifact.
  var ac = null, noise = null;
  function audio() {
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (!ac) {
      ac = new A();
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      var d = noise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    ac.resume();
  }
  function fade(node, g, dur) {
    var a = ac.createGain(), t = ac.currentTime;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur);
    node.connect(a); a.connect(ac.destination);
  }
  function hit(freq, q, g, dur, type) {
    var n = ac.createBufferSource(), f = ac.createBiquadFilter();
    n.buffer = noise; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    n.connect(f); n.start(ac.currentTime, Math.random()); fade(f, g, dur);
    n.stop(ac.currentTime + dur + .05);
  }
  function thump(f0, f1, g, dur) {
    var o = ac.createOscillator(), t = ac.currentTime;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.start(t);
    var a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(a); a.connect(ac.destination); o.stop(t + dur + .05);
  }
  function snd(k) {
    if (!ac) return;
    if (k === 0) { thump(120, 32, .9, .7); hit(900, .6, .6, .18); }
    else if (k >= 2 && k < 6) hit(700 + k * 420, 5, .32, .07);
    else if (k >= 6 && k < 10) hit(2600 - k * 210, 7, .26, .06);
    else if (k === 10) { thump(70, 40, .8, .9); thump(210, 205, .18, .7); hit(300, .5, .5, .5, 'lowpass'); }
    else if (k > 10 && k < 18 && k % 2 === 0) hit(9000, 2, .07, .03, 'highpass');
    else if (k === END) for (var i = 0; i < 12; i++)
      setTimeout(function () { hit(2500 + Math.random() * 5000, 3, .05 + Math.random() * .08, .03); }, Math.random() * 900);
  }

  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function run(img, x, y, onDone) {
    var dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    var cv = canvas(W, H);
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9999;transition:opacity .6s';
    var gl = cv.getContext('webgl', { alpha: false });
    if (!gl) return onDone();

    // Whole photo, framed as in the polaroid, over a blurred full-screen copy of itself.
    var photo = canvas(W, H), pc = photo.getContext('2d');
    var draw = function (ctx, w, h, fit) {
      var s = fit(w / img.width, h / img.height);
      ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
    };
    var blur = canvas(32, Math.max(1, Math.round(32 * H / W)));
    draw(blur.getContext('2d'), blur.width, blur.height, Math.max);
    pc.imageSmoothingQuality = 'high';
    pc.drawImage(blur, 0, 0, W, H);
    draw(pc, W, H, Math.min);
    var soft = canvas(Math.ceil(W / 12), Math.ceil(H / 12));
    soft.getContext('2d').drawImage(photo, 0, 0, soft.width, soft.height);

    var word = canvas(W, H), c = word.getContext('2d');
    var font = function (n) { c.font = '900 expanded ' + n + 'px Archivo, "Arial Black", sans-serif'; };
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center';
    var lines = W > H * 1.05 ? [WORD] : ['JER', 'RY'];
    var size = Math.min.apply(null, lines.map(function (l) { font(100); return 100 * W * .96 / c.measureText(l).width; }));
    size = Math.min(size, H * .9 / lines.length);
    lines.forEach(function (l, i) {
      font(size); c.save();
      c.translate(W / 2, H / 2 - size * .76 * (lines.length - 1) / 2 + size * .36 + i * size * .76);
      c.scale(W * .96 / c.measureText(l).width, 1); c.fillText(l, 0, 0); c.restore();
    });

    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (d) {
      var o = gl.createShader(d[0]); gl.shaderSource(o, d[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
      gl.attachShader(pr, o);
    });
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    [['ph', photo], ['lo', soft], ['lg', word]].forEach(function (t, i) {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t[1]);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(pr, t[0]), i);
    });
    gl.uniform2f(gl.getUniformLocation(pr, 'R'), W, H);
    gl.uniform2f(gl.getUniformLocation(pr, 'P'), (x * dpr - W / 2) / H * 2, -(y * dpr - H / 2) / H * 2);
    var uK = gl.getUniformLocation(pr, 'K'), last = -1, start = performance.now();
    document.body.appendChild(cv);
    (function frame(now) {
      var k = Math.max(0, Math.floor((now - start) / STEP));
      if (k !== last) { last = k; snd(Math.min(k, END)); }
      gl.uniform1f(uK, Math.min(k, END)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (k < END) return requestAnimationFrame(frame);
      cv.style.opacity = 0; cv.style.pointerEvents = 'none';
      setTimeout(function () { cv.remove(); var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }, 650);
      onDone();
    })(start);
  }

  // ---------- gravity ----------
  var BLOCKS = '.cell-latest, .cell-hero, .cell-intro, .cell-spotlight, .cell-older, .home-featured > .bento-cell';
  var matter = null, loose = false, busy = false;

  // iOS only hands out motion data if asked during a tap.
  function askTilt() {
    var D = window.DeviceOrientationEvent;
    if (D && D.requestPermission) D.requestPermission().catch(function () { });
  }

  function loadMatter() {
    return matter || (matter = new Promise(function (ok, fail) {
      var t = document.createElement('script');
      t.src = 'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js';
      t.onload = function () { ok(window.Matter); };
      t.onerror = function () { matter = null; fail(); };
      document.head.appendChild(t);
    }));
  }

  function drop(M) {
    var els = [].slice.call(document.querySelectorAll(BLOCKS));
    if (!els.length) return;
    loose = true;
    scrollTo(0, 0);
    var width = document.documentElement.clientWidth, height = innerHeight;
    var engine = M.Engine.create({ positionIterations: 10, velocityIterations: 8 });
    // Single-column layout: shrink the blocks so the whole pile fits in the window.
    var narrow = matchMedia('(max-width: 980px)').matches;
    var rects = els.map(function (el) { return el.getBoundingClientRect(); });
    var area = rects.reduce(function (sum, r) { return sum + r.width * r.height; }, 0);
    var widest = Math.max.apply(null, rects.map(function (r) { return r.width; }));
    var scale = narrow ? Math.min(1, Math.sqrt(.5 * width * height / area), .7 * width / widest) : 1;
    var above = 0;
    var blocks = els.map(function (el, i) {
      var r = rects[i], w = r.width * scale, h = r.height * scale;
      var x = r.left + r.width / 2, y = r.top + r.height / 2, startX = x, startY = y;
      // On narrow screens, blocks below the fold drop in from above instead.
      if (narrow && y + h / 2 > height) {
        startX = i % 2 ? width - w / 2 - 4 : w / 2 + 4;
        above += h + 12;
        startY = -above + h / 2;
      }
      var body = M.Bodies.rectangle(startX, startY, w, h,
        { restitution: .2, friction: .5, chamfer: { radius: 10 * scale } });
      M.Body.setAngularVelocity(body, (i % 2 ? 1 : -1) * .01);
      return { el: el, body: body, x: x, y: y, css: el.getAttribute('style') };
    });
    // Blocks below the fold start inside the page, so the floor begins under them and rises to the window edge.
    var bottom = Math.max.apply(null, rects.map(function (r) { return r.bottom; }));
    var floorY = narrow ? height : Math.max(height, bottom), T = 400;
    var wall = function (x, y, w, h) { return M.Bodies.rectangle(x, y, w, h, { isStatic: true }); };
    var floor = wall(width / 2, floorY + T / 2, 12000, T);
    var left = wall(-T / 2, 0, T, 24000), right = wall(width + T / 2, 0, T, 24000), ceiling = null;
    M.Composite.add(engine.world, blocks.map(function (b) { return b.body; }).concat(
      floor, left, right));

    blocks.forEach(function (b, i) {
      var size = rects[i];
      b.el.style.boxSizing = 'border-box';
      b.el.style.width = size.width + 'px'; b.el.style.height = size.height + 'px';
      if (getComputedStyle(b.el).position === 'static') b.el.style.position = 'relative';
      b.el.style.zIndex = 5; b.el.style.scale = scale; b.el.style.touchAction = 'none'; b.el.style.userSelect = 'none'; b.el.style.webkitUserSelect = 'none';
    });
    document.documentElement.style.overflow = 'hidden';

    var grab = null, dragged = false, off = new AbortController(), opt = { capture: true, signal: off.signal };
    addEventListener('pointerdown', function (e) {
      dragged = false;
      if (e.button) return;
      var b = blocks.filter(function (b) { return b.el.contains(e.target); })[0];
      if (b) grab = { b: b, x: e.clientX, y: e.clientY, id: e.pointerId, link: null };
    }, opt);
    addEventListener('pointermove', function (e) {
      if (!grab || e.pointerId !== grab.id) return;
      if (!grab.link) {
        if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return;
        var body = grab.b.body;
        grab.link = M.Constraint.create({
          pointA: { x: grab.x, y: grab.y }, bodyB: body,
          pointB: { x: grab.x - body.position.x, y: grab.y - body.position.y },
          length: 0, stiffness: .15, damping: .1
        });
        M.Composite.add(engine.world, grab.link);
        dragged = true;
      }
      grab.link.pointA = { x: e.clientX, y: e.clientY };
    }, opt);
    var release = function () {
      if (grab && grab.link) M.Composite.remove(engine.world, grab.link);
      grab = null;
      setTimeout(function () { dragged = false; }, 0);
    };
    addEventListener('pointerup', release, opt);
    addEventListener('pointercancel', release, opt);
    addEventListener('click', function (e) { if (dragged) { e.preventDefault(); e.stopImmediatePropagation(); } }, opt);
    addEventListener('dragstart', function (e) { e.preventDefault(); }, opt);

    // Tilt: gravity follows the real "down". Devices without a sensor never send angles.
    addEventListener('deviceorientation', function (e) {
      if (e.beta === null || e.gamma === null) return;
      var b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
      var x = Math.cos(b) * Math.sin(g), y = Math.sin(b);
      var turn = ((screen.orientation ? screen.orientation.angle : window.orientation || 0) + 360) % 360;
      engine.gravity.x = turn === 90 ? y : turn === 270 ? -y : turn === 180 ? -x : x;
      engine.gravity.y = turn === 90 ? -x : turn === 270 ? x : turn === 180 ? -y : y;
      // A lid, so tipping the phone over can't lose the cards off the top. Added once the rain-in is done.
      if (!ceiling && performance.now() - dropped > 2500) {
        ceiling = wall(width / 2, -T / 2, 12000, T);
        M.Composite.add(engine.world, ceiling);
        blocks.forEach(function (b) { keepInside(b.body); });
      }
    }, opt);

    function keepInside(body) {
      var p = body.position;
      if (p.x < 0 || p.x > width || p.y < 0 || p.y > height) {
        M.Body.setPosition(body, { x: width / 2, y: height / 3 });
        M.Body.setVelocity(body, { x: 0, y: 0 });
      }
    }

    // Rotating a phone keeps the cards loose and refits the walls. A resized desktop window resets.
    addEventListener('resize', function () {
      var w = document.documentElement.clientWidth;
      if (!loose || w === width) return;
      if (!matchMedia('(pointer: coarse)').matches) return stop();
      width = w; height = floorY = innerHeight;
      scrollTo(0, 0);
      blocks.forEach(function (b) {
        b.el.style.translate = b.el.style.rotate = b.el.style.scale = 'none';
        var r = b.el.getBoundingClientRect();
        b.x = r.left + r.width / 2; b.y = r.top + r.height / 2;
        b.el.style.scale = scale;
      });
      M.Body.setPosition(floor, { x: width / 2, y: height + T / 2 });
      M.Body.setPosition(right, { x: width + T / 2, y: 0 });
      if (ceiling) M.Body.setPosition(ceiling, { x: width / 2, y: -T / 2 });
      blocks.forEach(function (b) { keepInside(b.body); });
    }, opt);

    function stop() {
      loose = false; off.abort();
      document.documentElement.style.overflow = '';
      blocks.forEach(function (b) {
        if (b.css === null) b.el.removeAttribute('style'); else b.el.setAttribute('style', b.css);
      });
    }

    var dropped = performance.now(), then = dropped, acc = 0;
    (function tick(now) {
      if (!loose) return;
      if (!els[0].isConnected) return stop();
      acc += Math.min(50, now - then); then = now;
      for (; acc >= 1000 / 120; acc -= 1000 / 120) {
        if (floorY > height) {
          var rise = Math.min(3, floorY - height);
          floorY -= rise;
          M.Body.setPosition(floor, { x: floor.position.x, y: floorY + T / 2 });
        }
        M.Engine.update(engine, 1000 / 120);
        blocks.forEach(function (b) {
          var v = b.body.velocity, speed = Math.hypot(v.x, v.y);
          if (speed > 30) M.Body.setVelocity(b.body, { x: v.x * 30 / speed, y: v.y * 30 / speed });
          if (b.body.position.y > floorY + 100 || (ceiling && b.body.position.y < -100)) M.Body.setPosition(b.body, { x: width / 2, y: 0 });
        });
      }
      blocks.forEach(function (b) {
        b.el.style.translate = (b.body.position.x - b.x) + 'px ' + (b.body.position.y - b.y) + 'px';
        b.el.style.rotate = b.body.angle + 'rad';
      });
      requestAnimationFrame(tick);
    })(then);
  }

  // ---------- trigger: the name on the home page ----------
  var cached = null;
  function photo() {
    var hero = document.querySelector('#hero-photo'), src = hero && hero.getAttribute('src');
    if (!src) return null;
    if (cached && cached.from === src) return cached.img;
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src.replace('w=720', 'w=1800') + (src.indexOf('?') > -1 ? '&' : '?') + 'fx=1';
    cached = { from: src, img: img };
    return img;
  }
  addEventListener('load', function () {
    if (!document.querySelector('.cell-intro h1 a')) return;
    photo(); loadMatter().catch(function () { });
  });

  document.addEventListener('click', function (e) {
    var name = e.target.closest && e.target.closest('.cell-intro h1 a');
    if (!name || loose || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); e.stopPropagation();
    if (busy) return;
    busy = true;
    audio(); askTilt();
    var x = e.clientX, y = e.clientY, img = photo();
    var fall = function () { loadMatter().then(function (M) { busy = false; drop(M); }, function () { busy = false; }); };
    if (!img) return fall();
    img.decode().then(function () { run(img, x, y, fall); }, fall);
  }, true);
})();
