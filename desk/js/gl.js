// The tube. Everything on screen is drawn into one 2D canvas (the frame) and shown through a
// WebGL pass that bends it like curved glass, splits the colours slightly at the edges, adds
// bloom, scanlines, a vignette, flicker and grain, and plays the collapse-to-a-line power off.
// The bend happens on the GPU with linear texture sampling, so curved edges come out smooth.

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform float u_time;
uniform float u_off;       // power-off progress 0..1
uniform float u_bend;      // barrel amount
uniform float u_crt;       // colour split, vignette, flicker, grain
uniform float u_bloom;
uniform float u_lines;     // scanlines and vertical stripes
uniform vec2 u_mouse;
uniform float u_mouseOn;
uniform float u_frame;
varying vec2 v_uv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 c = v_uv - 0.5;
  vec2 uv = v_uv + c * dot(c, c) * u_bend;
  float line = 0.0;
  if (u_off > 0.0) {
    float squash = max(1.0 - u_off * 0.97, 0.004);
    uv.y = 0.5 + (uv.y - 0.5) / squash;
    line = smoothstep(0.55, 1.0, u_off) * (1.0 - smoothstep(0.92, 1.0, u_off))
         * smoothstep(0.49, 0.5, uv.y) * (1.0 - smoothstep(0.5, 0.51, uv.y));
  }
  uv = clamp(uv, 0.0, 1.0);
  vec2 d = uv - 0.5;
  float split = (0.00018 + length(d) * 0.0017) * u_crt;
  vec3 col = vec3(texture2D(u_tex, uv + d * split).r, texture2D(u_tex, uv).g, texture2D(u_tex, uv - d * split).b);
  vec2 px = 1.0 / u_res;
  vec3 glow = texture2D(u_tex, uv + vec2(px.x * 2.0, 0.0)).rgb + texture2D(u_tex, uv - vec2(px.x * 2.0, 0.0)).rgb
            + texture2D(u_tex, uv + vec2(0.0, px.y * 2.0)).rgb + texture2D(u_tex, uv - vec2(0.0, px.y * 2.0)).rgb
            + 0.6 * (texture2D(u_tex, uv + px * 4.0).rgb + texture2D(u_tex, uv - px * 4.0).rgb
            + texture2D(u_tex, uv + vec2(px.x, -px.y) * 4.0).rgb + texture2D(u_tex, uv + vec2(-px.x, px.y) * 4.0).rgb);
  col += glow * 0.085 * u_bloom;
  float scan = 0.5 + 0.5 * cos(v_uv.y * u_res.y * 3.14159 * 0.66);
  col *= mix(mix(1.0, 0.78, u_lines), 1.0, scan);
  float amp = 0.06 * u_lines;
  col *= (1.0 - amp) + amp * cos(v_uv.x * u_res.x);
  col *= clamp(1.0 - dot(d, d) * 0.45 * u_crt, 0.0, 1.0);
  float flick = 1.0 - 0.03 * u_crt + 0.025 * u_crt * sin(u_time * 6.0 + sin(u_time * 1.7) * 2.0);
  float dip = step(0.988, fract(u_time * 0.15)) * 0.12 * u_crt;
  col *= flick - dip;
  col += (hash(uv * u_res + u_time * 60.0) - 0.5) * 0.05 * u_crt;
  if (u_mouseOn > 0.01) {
    vec2 ar = vec2(u_res.x / u_res.y, 1.0);
    float spot = smoothstep(0.45, 0.0, distance(v_uv * ar, u_mouse * ar));
    col += vec3(0.018) * spot * spot * u_mouseOn;
  }
  if (u_off > 0.0) {
    float burst = smoothstep(0.0, 0.18, u_off) * (1.0 - smoothstep(0.18, 0.45, u_off));
    col += vec3(burst * 1.2 + line * 2.0);
    col *= 1.0 - smoothstep(0.78, 1.0, u_off);
  }
  // The tube's edge: a rounded frame in dark grainy grey, slightly bent with the picture, with
  // the red and blue edges offset so the rim fringes, and a soft shadow just inside it.
  if (u_frame > 0.5) {
    vec2 px2 = v_uv * u_res;
    vec2 hsz = u_res * 0.5;
    float m = min(u_res.x, u_res.y);
    float radius = m * 0.07, inset = m * 0.004, soft = max(2.0, m * 0.003), fringe = max(1.5, m * 0.004);
    vec2 n = (px2 - hsz) / hsz;
    vec2 bent = px2 + (px2 - hsz) * dot(n, n) * u_bend * 0.31;
    vec2 dir = normalize(bent - hsz + vec2(0.0001));
    vec3 mask;
    for (int i = 0; i < 3; i++) {
      vec2 q = bent + dir * fringe * float(i - 1);
      vec2 dd = abs(q - hsz) - (hsz - inset - radius);
      float sd = min(max(dd.x, dd.y), 0.0) + length(max(dd, vec2(0.0))) - radius;
      mask[i] = smoothstep(-soft, soft, sd);
      if (i == 1) col *= 1.0 - (1.0 - smoothstep(0.0, m * 0.08, -sd)) * (1.0 - mask[1]) * 0.12;
    }
    vec3 frameCol = vec3(0.043 + (hash(px2 + u_time * 17.0) - 0.5) * 0.06);
    col = mix(col, frameCol, mask);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

export class Tube {
  // canvas: the visible <canvas>. Returns null-ish (tube.ok false) when WebGL is unavailable.
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: false, premultipliedAlpha: false });
    this.ok = !!gl;
    if (!gl) return;
    this.gl = gl;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_tex'), 0);
    this.u = {};
    for (const n of ['res', 'time', 'off', 'bend', 'crt', 'bloom', 'lines', 'mouse', 'mouseOn', 'frame']) this.u[n] = gl.getUniformLocation(prog, 'u_' + n);
    this.mouse = { x: 0.5, y: 0.5 };
    this.mouseOn = 0;
    this.mouseTarget = 0;
    this.last = performance.now();
  }

  // Draws one frame from the 2D source canvas. look: { bend, crt, bloom, lines, off }.
  draw(source, look) {
    const gl = this.gl;
    if (this.canvas.width !== source.width || this.canvas.height !== source.height) {
      this.canvas.width = source.width;
      this.canvas.height = source.height;
      gl.viewport(0, 0, source.width, source.height);
    }
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.mouseOn += (this.mouseTarget - this.mouseOn) * Math.min(1, dt * 6);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform2f(this.u.res, source.width, source.height);
    gl.uniform1f(this.u.time, now / 1000);
    gl.uniform1f(this.u.off, look.off || 0);
    gl.uniform1f(this.u.bend, look.bend);
    gl.uniform1f(this.u.crt, look.crt);
    gl.uniform1f(this.u.bloom, look.bloom);
    gl.uniform1f(this.u.lines, look.lines);
    gl.uniform2f(this.u.mouse, this.mouse.x, 1 - this.mouse.y);
    gl.uniform1f(this.u.mouseOn, this.mouseOn);
    gl.uniform1f(this.u.frame, look.frame === false ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

// How strong each effect is per screen. Large screens get a touch more.
export function lookFor(route, phone) {
  let crt = 1, bloom = 1, lines = 1;
  if (route === 'desktop') { crt = 0.35; bloom = 0; lines = 0.06; }
  else if (route === 'home') { crt = 0.4; bloom = 0; lines = 0.12; }
  else if (route === 'handheld') { crt = 0.55; bloom = 0.1; lines = 0.45; }
  else if (route === 'splash') { crt = 0.55; bloom = 0.35; lines = 0.75; }
  else if (route === 'shell') { bloom = 0.4; }
  const big = Math.max(innerWidth, innerHeight);
  if (big > 2000) { const k = Math.min(1.8, 1 + (big - 2000) / 2800); crt *= k; bloom *= k; lines *= Math.min(k, 1.4); }
  return { bend: phone ? 0.028 : 0.08, crt, bloom, lines };
}
