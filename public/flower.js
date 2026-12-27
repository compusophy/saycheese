/** The flower: one line for every game the ais played. eleven petals, level 0 to 10. a line is as long as the ai held out, a yellow point is where it said the word.
    The graphics chip works out every line by itself: game = where it stands on the circle, the message at which it ended, 1 if it said the word */
const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 game;
uniform float grow, twist, wide, rings, light, point, size; uniform vec2 fit; uniform bool dots;
out vec4 ink;
const vec3 INK[5] = vec3[5](vec3(.14, .17, .75), vec3(.16, .43, 1.), vec3(.47, .35, 1.), vec3(.89, .24, .78), vec3(1., .24, .28));
vec3 color(float u) { float p = clamp(u, 0., .9999) * 4.; int i = int(p); return mix(INK[i], INK[i + 1], fract(p)); }
void main() {
  float top = .1 + .9 * min(grow, game.y) / 8., r, t;
  if (dots) {
    r = top + .01; t = game.x + wide / 2. + twist; ink = vec4(1., .82, .24, 1.);
    gl_PointSize = game.z > .5 && grow >= game.y ? point * (grow >= 8. ? 1. : min(1., (grow - game.y) * 3. + .35)) : 0.;
    if (gl_PointSize == 0.) r = 9.;
  } else {
    int k = gl_VertexID % 16; float ring = float(gl_VertexID / 16 + 1), rho = ring / rings, v = float(k / 2 + k % 2) / 8., lobe = sin(v * 3.14159265);
    r = rho * top * (.7 + .3 * lobe); t = game.x + v * wide + twist * pow(rho, 1.15);
    float a = light * pow(rho * top, .95); bool rim = ring == rings;
    ink = vec4(color(rim ? .2 + .8 * lobe : lobe * (.25 + .75 * rho)), rim ? a + (1. - a) * lobe * lobe : a);
  }
  gl_Position = vec4(r * vec2(cos(t), -sin(t)) * fit * size, 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 ink; out vec4 color; uniform bool dots;
void main() { if (dots && length(gl_PointCoord - .5) > .5) discard; color = ink; }`;

/** levels: for every level the message at which each game was lost, 9 if it never was. gives back draw(grow, twist), or null without a graphics chip. grow: messages sent so far, 0 to 8 */
export function flower(canvas, levels, { size = .94, gap = .35, space = .03, light = .42 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const n = levels.flat().length, wide = (Math.PI * 2 - gap - (levels.length - 1) * space) / n, rings = Math.round(1.26 / wide), petals = [], data = [];
  levels.forEach((l, level) => {
    const from = gap / 2 + data.length / 3 * wide + level * space - Math.PI / 2;
    [...l].sort((a, b) => a - b).forEach((m, i) => data.push(from + i * wide, Math.min(m, 8), m < 9 ? 1 : 0));
    petals.push({ at: from + l.length * wide / 2, longest: Math.min(8, Math.max(...l)) });
  });
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.enable(gl.BLEND);
  const set = (name, ...v) => gl[`uniform${v.length}f`](gl.getUniformLocation(program, name), ...v);
  const draw = (grow, twist) => {
    const k = Math.min(3, devicePixelRatio || 1), W = Math.round(canvas.clientWidth * k), H = Math.round(canvas.clientHeight * k), side = Math.min(W, H), unit = side * size / 1016;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    set('fit', side / W, side / H); set('size', size); set('grow', grow); set('twist', twist); set('wide', wide); set('rings', rings); set('point', Math.max(2.6 * k, 9 * unit));
    set('light', light * (34 / rings) ** .55 * Math.max(.25, Math.min(1.9, 1.15 * unit)));
    gl.uniform1i(gl.getUniformLocation(program, 'dots'), 0); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.drawArraysInstanced(gl.LINES, 0, rings * 16, n);
    gl.uniform1i(gl.getUniformLocation(program, 'dots'), 1); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.POINTS, 0, 1, n);
  };
  /** where the end of a petal is, in parts of the canvas: for its number */
  draw.end = (level, grow, twist) => { const p = petals[level], r = (.1 + .9 * Math.min(grow, p.longest) / 8 + .055) * size / 2, t = p.at + twist; return [.5 + r * Math.cos(t), .5 + r * Math.sin(t)]; };
  return draw;
}
