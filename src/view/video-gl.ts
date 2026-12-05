/* City Map Studio — Images de la vidéo en boucle (H5, #169, bloc D, D16). Un rayon de lumière balaie l'affiche en 4 s avec une légère
 * inclinaison 3D (±6°), sur un fond (mur clair, mur sombre, papier kraft). Tout est périodique : le rayon entre et sort hors cadre, donc
 * l'image 0 et l'image N (= 4 s) sont identiques et la boucle est sans couture. Rendu WebGL hors écran, image par image (plus vite que le
 * temps réel). Fonctions de paramètres pures (testées sous Node). */

import {LOOP, LOOP_FRAMES, VIDEO_SIZES, loopParams, neonFlicker, quadCorners, type VideoFormat} from '../core/light.js';
export {LOOP, LOOP_FRAMES, VIDEO_SIZES, loopParams, quadCorners, type VideoFormat};

const VS = `attribute vec2 p; attribute vec2 t; varying vec2 uv; varying vec2 sp; void main(){ uv=t; sp=p; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
const FS = `precision mediump float; varying vec2 uv; varying vec2 sp; uniform sampler2D uPoster, uOff; uniform float uMode, uFlick; uniform vec3 uWall;
uniform float uBeam, uInt; uniform vec2 uDir;
void main(){
  if(uMode < .5){   // fond : mur uni, léger dégradé
    float v = 1. - .18 * dot(sp, sp) * .5; gl_FragColor = vec4(uWall * v, 1.); return;
  }
  if(uMode < 1.5){   // ombre : tache douce sous l'affiche
    vec2 e = abs(uv - .5) * 2.; float a = (1. - smoothstep(.55, 1., max(e.x, e.y))) * .38; gl_FragColor = vec4(0., 0., 0., a); return;
  }
  vec3 c = mix(texture2D(uOff, uv).rgb, texture2D(uPoster, uv).rgb, uFlick);   // néon qui clignote (#187, lot 22) : affiche « éteinte » ↔ allumée
  float d = dot((uv - .5) * vec2(1., 1.), uDir) - uBeam;
  float band = exp(-d * d * 26.);   // rayon : bande diagonale douce
  c += vec3(1., .94, .8) * band * uInt * .42;
  gl_FragColor = vec4(c, 1.);
}`;
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/** Rendu des images : un canevas hors écran de la taille de la vidéo */
export class LoopRenderer {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas; private gl: WebGLRenderingContext; private prog: WebGLProgram; private buf: WebGLBuffer; private tex: WebGLTexture;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private off: WebGLTexture | null = null;
  /** off : la même affiche, néon éteint (#187, lot 22) ; sans elle, l'affiche ne clignote pas */
  constructor(readonly w: number, readonly h: number, poster: HTMLCanvasElement, wall: string, off?: HTMLCanvasElement | null) {
    const cv = this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), {width: w, height: h});
    const gl = (cv as HTMLCanvasElement).getContext('webgl', {antialias: true, alpha: false, preserveDrawingBuffer: true}) as WebGLRenderingContext | null;
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl; this.ar = poster.width / poster.height;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader : ' + gl.getShaderInfoLog(s)); return s; };
    const prog = this.prog = gl.createProgram()!; gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    this.buf = gl.createBuffer()!;
    for (const n of ['uPoster', 'uOff', 'uMode', 'uFlick', 'uWall', 'uBeam', 'uInt', 'uDir']) this.u[n] = gl.getUniformLocation(prog, n);
    const upload = (src: HTMLCanvasElement, unit: number) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.tex = upload(poster, 0); this.off = off ? upload(off, 1) : null;
    gl.uniform1i(this.u.uPoster, 0); gl.uniform1i(this.u.uOff, this.off ? 1 : 0); gl.uniform3f(this.u.uWall, ...(hex(wall) as [number, number, number]));
    gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  private ar: number;
  private quad(c: number[][]) {
    const gl = this.gl, uvs = [[0, 0], [1, 0], [0, 1], [1, 1]], data = new Float32Array(c.flatMap((q, i) => [q[0], q[1], uvs[i][0], uvs[i][1]]));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const lp = gl.getAttribLocation(this.prog, 'p'), lt = gl.getAttribLocation(this.prog, 't');
    gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(lt); gl.vertexAttribPointer(lt, 2, gl.FLOAT, false, 16, 8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** Dessine l'image de l'instant t (fraction de la boucle) */
  frame(t: number) {
    const gl = this.gl, u = this.u, p = loopParams(t), fr = this.w / this.h;
    gl.uniform1f(u.uMode, 0); this.quad([[-1, -1], [1, -1], [-1, 1], [1, 1]]);
    const c = quadCorners(p, this.ar, fr), sh = quadCorners({tiltX: p.tiltX, tiltY: p.tiltY}, this.ar, fr, 0.83).map(q => [q[0] + 0.015, q[1] + 0.03]);
    gl.uniform1f(u.uMode, 1); this.quad(sh);
    gl.uniform1f(u.uMode, 2); gl.uniform1f(u.uBeam, p.beamPos); gl.uniform1f(u.uInt, p.intensity); gl.uniform2f(u.uDir, 0.7071, 0.7071);
    gl.uniform1f(u.uFlick, this.off ? neonFlicker(t) : 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); this.quad(c);
  }
  dispose() { this.gl.deleteTexture(this.tex); if (this.off) this.gl.deleteTexture(this.off); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
