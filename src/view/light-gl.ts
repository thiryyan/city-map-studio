/* City Map Studio — Lumière, palier 2 : WebGL (H5, #169, bloc B ; décision de la maquette #168 : palier WebGL).
 * Un quad, quatre textures : affiche (jour), variante nuit, masques réunis (R dorure, G eau, B lumières) et hauteur du papier (R relief,
 * G phase de scintillement). Éclairage Blinn-Phong sur la normale du papier ; la dorure ne reflète que dans son masque, l'eau ondule et
 * reflète dans le sien, les lumières de la ville scintillent la nuit, le jour et la nuit se fondent. Repli sur le palier 1 (CSS) si WebGL
 * manque ou si le contexte est perdu (onLost). */
import type {LightEffect, LightLayers} from './light-layers.js';
import {packMasks} from './light-layers.js';

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv=vec2(p.x*.5+.5,.5-p.y*.5); gl_Position=vec4(p,0.,1.); }`;
const FS = `precision mediump float; varying vec2 uv;
uniform sampler2D uPoster,uNight,uMask,uPaper;
uniform vec2 uLight, uTexel, uPaperScale; uniform float uTime, uNightT, uStill;
uniform vec4 uFx;   // x dorure, y eau, z lumières, w jour et nuit
void main(){
  vec4 m = texture2D(uMask, uv);
  vec2 ps = uv * uPaperScale;
  float hx = texture2D(uPaper, ps + vec2(.004,0.)).r - texture2D(uPaper, ps - vec2(.004,0.)).r;
  float hy = texture2D(uPaper, ps + vec2(0.,.004)).r - texture2D(uPaper, ps - vec2(0.,.004)).r;
  vec3 n = normalize(vec3(-hx * 5.5, -hy * 5.5, 1.));
  float t = uTime * (1. - uStill);
  // eau : l'image ondule dans son masque, la surface reflète
  float w = uFx.y * m.g;
  vec2 d = vec2(sin(uv.y*58.+t*1.3) + sin(uv.x*41.-t*.9), cos(uv.x*49.+t*1.1) + cos(uv.y*35.-t*.7)) * .0016 * w;
  vec3 wn = normalize(vec3(-d.x*90., -d.y*90., 1.));
  vec3 day = texture2D(uPoster, uv + d).rgb;
  float k = uFx.w * uNightT;
  vec3 col = mix(day, texture2D(uNight, uv + d).rgb, k);
  vec3 L = normalize(vec3(uLight - uv, .42)), Hh = normalize(L + vec3(0.,0.,1.));
  // lumières de la ville : points chauds qui scintillent, plus vifs la nuit
  float ph = texture2D(uPaper, ps).g * 6.2832, tw = .62 + .38 * sin(t * 2.6 + ph);
  col += vec3(1., .74, .38) * m.b * uFx.z * (.18 + .82 * k) * tw * .85;
  // dorure : reflet spéculaire serré sur le relief du papier, limité au masque
  col += vec3(1., .86, .55) * pow(max(dot(n, Hh), 0.), 46.) * m.r * uFx.x * 1.35;
  col += vec3(1., .9, .7) * pow(max(dot(n, Hh), 0.), 12.) * m.r * uFx.x * .22;
  // eau : reflet mouvant
  col += vec3(.9, .96, 1.) * pow(max(dot(normalize(n + wn - vec3(0.,0.,1.)), Hh), 0.), 60.) * m.g * uFx.y * .9;
  // grain du papier : léger éclat de surface, partout
  col += vec3(1.,.97,.9) * pow(max(dot(n, Hh), 0.), 18.) * .035;
  gl_FragColor = vec4(col, 1.);
}`;

export type LightState = {x: number; y: number; night: number; fx: Record<LightEffect, boolean>};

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
    for (const n of ['uPoster', 'uNight', 'uMask', 'uPaper', 'uLight', 'uTexel', 'uPaperScale', 'uTime', 'uNightT', 'uStill', 'uFx']) this.u[n] = gl.getUniformLocation(prog, n);
    const upload = (src: TexImageSource, unit: number, repeat: boolean) => {
      const t = gl.createTexture()!; this.tex.push(t); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    };
    const masks = packMasks(L);
    upload(L.poster, 0, false); upload(L.night || L.poster, 1, false); upload(masks, 2, false); upload(L.paper, 3, true);
    masks.width = masks.height = 0;
    gl.uniform1i(this.u.uPoster, 0); gl.uniform1i(this.u.uNight, 1); gl.uniform1i(this.u.uMask, 2); gl.uniform1i(this.u.uPaper, 3);
    gl.uniform2f(this.u.uTexel, 1 / L.W, 1 / L.H); gl.uniform2f(this.u.uPaperScale, L.W / 256 * 0.5, L.H / 256 * 0.5);
  }
  /** Image fixe : le temps ne s'écoule plus (prefers-reduced-motion) */
  setStill(v: boolean) { this.still = v; }
  resize(w: number, h: number) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } this.gl.viewport(0, 0, w, h); }
  /** Dessine une image : lumière en (x, y) dans 0..1 de l'affiche, temps en secondes */
  draw(s: LightState, time: number) {
    if (this.lost) return; const gl = this.gl, u = this.u;
    gl.uniform2f(u.uLight, s.x, s.y); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uNightT, s.night); gl.uniform1f(u.uStill, this.still ? 1 : 0);
    const on = (e: LightEffect, layer: unknown) => s.fx[e] && layer ? 1 : 0;
    gl.uniform4f(u.uFx, on('foil', this.L.foil), on('water', this.L.water), on('lights', this.L.lights), s.fx.night ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  dispose() {
    const gl = this.gl; for (const t of this.tex) gl.deleteTexture(t); this.tex = [];
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
