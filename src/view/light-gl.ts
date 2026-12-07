/* City Map Studio — Lumière, palier 2 : WebGL (H5, #169, bloc B ; décision de la maquette #168 : palier WebGL).
 * Un quad, trois textures : affiche (jour), variante nuit (affiche claire seulement) et masques réunis (G eau, B lumières de la ville).
 * L'eau ondule dans son masque et reflète la source ; les lumières de la ville scintillent (plus vives sur fond sombre ou la nuit) ; la
 * source lumineuse éclaire l'affiche en douceur (multiplication de l'image : elle ne la délave pas) ; « assombrir » fond l'affiche vers sa
 * nuit, « éclaircir » relève un fond sombre. Pas de grain ajouté : l'image garde la netteté de l'affiche. Repli sur le palier 1 (CSS)
 * si WebGL manque ou si le contexte est perdu (onLost). */
import type {LightEffect, LightLayers} from './light-layers.js';
import {packMasks} from './light-layers.js';

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv=vec2(p.x*.5+.5,.5-p.y*.5); gl_Position=vec4(p,0.,1.); }`;
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D uPoster,uNight,uMask;
uniform vec2 uLight; uniform float uTime, uNightT, uStill, uDark, uLift, uAr;
uniform vec3 uFx;   // x eau, y lumières de la ville, z nuit
void main(){
  vec4 m = texture2D(uMask, uv);
  float t = uTime * (1. - uStill);
  // eau : l'image ondule dans son masque (bord net : pas de flou hors de l'eau)
  float w = uFx.x * smoothstep(.25, .75, m.g);
  vec2 d = vec2(sin(uv.y*58.+t*1.3) + sin(uv.x*41.-t*.9), cos(uv.x*49.+t*1.1) + cos(uv.y*35.-t*.7)) * .0016 * w;
  float k = uFx.z * uNightT;
  vec3 col = mix(texture2D(uPoster, uv + d).rgb, texture2D(uNight, uv + d).rgb, k);
  col = mix(col, 1. - (1. - col) * (1. - col), uLift * .7);
  // la source éclaire : halo doux qui renforce les clairs de l'image (multiplicatif, sans voile)
  vec2 q = (uv - uLight) * vec2(uAr, 1.);
  float spot = exp(-dot(q, q) * 6.5);
  col *= 1. + spot * .30;
  col += vec3(1., .88, .66) * spot * .035;
  // lumières de la ville : points chauds qui scintillent, plus vifs sur fond sombre ou la nuit
  float gain = max(k, uDark), ph = fract(sin(dot(floor(uv * vec2(uAr, 1.) * 150.), vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
  col += vec3(1., .74, .38) * m.b * uFx.y * (.35 + .65 * gain) * (.62 + .38 * sin(t * 2.6 + ph)) * 1.5;
  // eau : reflet mouvant de la source
  vec3 wn = normalize(vec3(-d.x * 190., -d.y * 190., 1.)), Hh = normalize(normalize(vec3(uLight - uv, .42)) + vec3(0., 0., 1.));
  col += vec3(.9, .96, 1.) * pow(max(dot(wn, Hh), 0.), 60.) * m.g * uFx.x * 1.2;
  gl_FragColor = vec4(col, 1.);
}`;

/** x, y : position de la source (0..1) ; night : fondu vers la variante nuit (0..1) ; lift : éclaircissement d'un fond sombre (0..1) */
export type LightState = {x: number; y: number; night: number; lift: number; fx: Record<LightEffect, boolean>};

export class LightGL {
  readonly gl: WebGLRenderingContext; private u: Record<string, WebGLUniformLocation | null> = {};
  private tex: WebGLTexture[] = []; lost = false; private still = false;
  constructor(readonly canvas: HTMLCanvasElement, private L: LightLayers, onLost: () => void) {
    const gl = canvas.getContext('webgl', {antialias: false, alpha: false, preserveDrawingBuffer: false});
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; onLost(); });
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader : ' + gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('programme : ' + gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uPoster', 'uNight', 'uMask', 'uLight', 'uTime', 'uNightT', 'uStill', 'uDark', 'uLift', 'uAr', 'uFx']) this.u[n] = gl.getUniformLocation(prog, n);
    const upload = (src: TexImageSource, unit: number, repeat: boolean) => {
      const t = gl.createTexture()!; this.tex.push(t); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    };
    const masks = packMasks(L);
    upload(L.poster, 0, false); upload(L.night || L.poster, 1, false); upload(masks, 2, false);
    masks.width = masks.height = 0;
    gl.uniform1i(this.u.uPoster, 0); gl.uniform1i(this.u.uNight, 1); gl.uniform1i(this.u.uMask, 2);
    gl.uniform1f(this.u.uDark, L.dark ? 1 : 0); gl.uniform1f(this.u.uAr, L.W / L.H);
  }
  /** Image fixe : le temps ne s'écoule plus (prefers-reduced-motion) */
  setStill(v: boolean) { this.still = v; }
  resize(w: number, h: number) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } this.gl.viewport(0, 0, w, h); }
  /** Dessine une image : lumière en (x, y) dans 0..1 de l'affiche, temps en secondes */
  draw(s: LightState, time: number) {
    if (this.lost) return; const gl = this.gl, u = this.u;
    gl.uniform2f(u.uLight, s.x, s.y); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uNightT, s.night); gl.uniform1f(u.uLift, s.lift); gl.uniform1f(u.uStill, this.still ? 1 : 0);
    const on = (e: LightEffect, layer: unknown) => s.fx[e] && layer ? 1 : 0;
    gl.uniform3f(u.uFx, on('water', this.L.water), on('lights', this.L.lights), s.fx.night && this.L.night ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  dispose() {
    const gl = this.gl; for (const t of this.tex) gl.deleteTexture(t); this.tex = [];
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
