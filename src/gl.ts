// A small WebGL2 renderer: textured sprites plus thousands of bendable fur strands.
export type Mat = [number, number, number, number, number, number];
export const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const apply = (m: Mat, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const invert = (m: Mat): Mat => {
  const d = 1 / (m[0] * m[3] - m[1] * m[2]);
  return [m[3] * d, -m[1] * d, -m[2] * d, m[0] * d, (m[2] * m[5] - m[3] * m[4]) * d, (m[1] * m[4] - m[0] * m[5]) * d];
};
/** Rotation and scale around a pivot, then a move. */
export const pose = (px: number, py: number, rot = 0, sx = 1, sy = 1, dx = 0, dy = 0): Mat => {
  const c = Math.cos(rot), s = Math.sin(rot);
  const a = c * sx, b = s * sx, e = -s * sy, f = c * sy;
  return [a, b, e, f, px + dx - a * px - e * py, py + dy - b * px - f * py];
};

const SPRITE_VS = `#version 300 es
in vec2 p; in vec2 uv; in vec4 c; uniform vec4 view; out vec2 u; out vec4 k;
void main(){ u=uv; k=c; gl_Position=vec4(p*view.xy+view.zw,0,1); }`;
const SPRITE_FS = `#version 300 es
precision mediump float; in vec2 u; in vec4 k; uniform sampler2D t; out vec4 o;
void main(){ vec4 c=texture(t,u); o=vec4(c.rgb*k.rgb,c.a)*k.a; }`;

/** Bends per hair: curls need more, straight hair looks the same with fewer. */
const segments = (curl: number) => curl > .06 ? 9 : 5;
const FUR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a;   // root xy, direction xy
layout(location=1) in vec4 b;   // clump offset xy, shade, random
layout(location=2) in vec4 d;   // length, bend xy, wet
layout(location=3) in vec4 col; // rgb, tangle
uniform vec4 view; uniform vec4 m0; uniform vec2 m1; uniform float seg; uniform vec4 fur; // width, curl, curl turns, droop
out float vt; out float side; out vec3 c; out float wet; out float deep;
vec2 at(float t){
  float L=d.x, w=d.w, q=col.a;
  vec2 n=vec2(-a.w,a.z), o=a.zw*t*(1.-w*.12);
  o.y+=fur.w*t*t*(.3+w*.7);
  o+=d.yz*t*t;
  float k=t*fur.z+b.w*6.28; o+=(n*(sin(k)-sin(b.w*6.28))+a.zw*(cos(k)-cos(b.w*6.28))*.8)*fur.y*min(1.,t*3.)*(1.-w*.8);
  o+=n*sin(t*8.+b.w*40.)*q*.3*t+vec2(b.w-.5,fract(b.w*7.)-.5)*q*.9*t;
  return a.xy+o*L+b.xy*t*max(w*.95,q*.8)*min(1.,L/30.);
}
void main(){
  float t=float(gl_VertexID/2)/seg; side=float(gl_VertexID%2)*2.-1.;
  vec2 p=at(t), g=at(t+.03)-at(t-.01); g=normalize(g+vec2(1e-4,0));
  float w=fur.x*(1.-.8*t*t)*mix(1.,.8,d.w);
  p+=vec2(-g.y,g.x)*side*w*.5;
  p=vec2(m0.x*p.x+m0.z*p.y,m0.y*p.x+m0.w*p.y)+m1;
  gl_Position=vec4(p*view.xy+view.zw,0,1);
  deep=smoothstep(8.,42.,d.x); vt=t; wet=d.w; c=col.rgb*mix(vec3(b.z*1.02,b.z*.97,b.z*.95),vec3(b.z),smoothstep(.7,1.,b.z));
}`;
const FUR_FS = `#version 300 es
precision mediump float; in float vt; in float side; in vec3 c; in float wet; in float deep; out vec4 o;
void main(){
  float s=abs(side);
  float f=mix(mix(.93,.74,deep),1.07,smoothstep(0.,.7,vt))*(1.02-.1*s*s);
  vec3 k=c*mix(vec3(f*.98,f*.93,f*.92),vec3(f),smoothstep(.75,1.05,f));
  k=mix(k,k*k*.55+k*.24,wet);
  k+=wet*.32*smoothstep(.55,0.,s)*smoothstep(.2,.45,vt)*smoothstep(.85,.5,vt)*(.35+c);
  float al=smoothstep(1.,.55,s);
  o=vec4(k*al,al);
}`;

export type Tex = { t: WebGLTexture; w: number; h: number };
export type FurLook = { width: number; curl: number; turns: number; droop: number };

export class Renderer {
  gl: WebGL2RenderingContext;
  view = new Float32Array(4);
  private sp: WebGLProgram; private fp: WebGLProgram;
  private vao: WebGLVertexArrayObject; private vbo: WebGLBuffer;
  private buf = new Float32Array(48 * 3000); private n = 0; private cur?: WebGLTexture;
  private su: WebGLUniformLocation; private fu: Record<string, WebGLUniformLocation> = {};
  canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.sp = this.program(SPRITE_VS, SPRITE_FS); this.fp = this.program(FUR_VS, FUR_FS);
    this.su = gl.getUniformLocation(this.sp, 'view')!;
    for (const n of ['view', 'm0', 'm1', 'fur', 'seg']) this.fu[n] = gl.getUniformLocation(this.fp, n)!;
    this.vao = gl.createVertexArray()!; this.vbo = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.buf.byteLength, gl.DYNAMIC_DRAW);

    const st = 32;
    for (const [name, size, off] of [['p', 2, 0], ['uv', 2, 8], ['c', 4, 16]] as const) {
      const l = gl.getAttribLocation(this.sp, name);
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, st, off);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  private program(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  }
  texture(src: HTMLImageElement | HTMLCanvasElement | ImageBitmap): Tex {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w: src.width, h: src.height };
  }
  /** Shows the world point (cx, cy) at screen fraction (fx, fy) with `scale` pixels per unit. */
  begin(cx: number, cy: number, fx: number, fy: number, scale: number) {
    const { gl, canvas } = this, sx = 2 * scale / canvas.width, sy = -2 * scale / canvas.height;
    this.view.set([sx, sy, fx * 2 - 1 - cx * sx, 1 - fy * 2 - cy * sy]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.93, 0.88, 0.78, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /** Centered sprite. Tint channels are 0..1. */
  sprite(tex: Tex, x: number, y: number, w: number, h: number, o: { rot?: number; alpha?: number; tint?: readonly number[]; m?: Mat; flip?: boolean } = {}) {
    const max = this.buf.length / 48;
    if (this.cur !== tex.t || this.n >= max - 1) { this.flush(); this.cur = tex.t; }
    const c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0), al = o.alpha ?? 1, t = o.tint ?? [1, 1, 1];
    let k = this.n++ * 48;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const lx = i * w / 2, ly = j * h / 2;
      let px = x + lx * c - ly * s, py = y + lx * s + ly * c;
      if (o.m) [px, py] = apply(o.m, px, py);
      const b = this.buf;
      b[k++] = px; b[k++] = py; b[k++] = (o.flip ? 1 - i : 1 + i) / 2; b[k++] = (1 + j) / 2;
      b[k++] = t[0]; b[k++] = t[1]; b[k++] = t[2]; b[k++] = al;
    }
  }
  flush() {
    if (!this.n) return;
    const gl = this.gl;
    gl.useProgram(this.sp); gl.uniform4fv(this.su, this.view);
    gl.bindVertexArray(this.vao); gl.bindTexture(gl.TEXTURE_2D, this.cur!);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.buf, 0, this.n * 48);
    gl.drawArrays(gl.TRIANGLES, 0, this.n * 6);
    this.n = 0;
  }
  fur(count: number, fixed: Float32Array) {
    const gl = this.gl, vao = gl.createVertexArray()!, s = gl.createBuffer()!, d = gl.createBuffer()!, c = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, s); gl.bufferData(gl.ARRAY_BUFFER, fixed, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, d); gl.bufferData(gl.ARRAY_BUFFER, count * 16, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.bufferData(gl.ARRAY_BUFFER, count * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    return {
      upload: (dyn: Float32Array, col: Uint8Array) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, d); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);
        gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.bufferSubData(gl.ARRAY_BUFFER, 0, col);
      },
      draw: (from: number, n: number, m: Mat, look: FurLook) => {
        if (!n) return;
        this.flush();
        gl.useProgram(this.fp); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, s);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, from * 32);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, from * 32 + 16);
        gl.bindBuffer(gl.ARRAY_BUFFER, d); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, from * 16);
        gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 4, from * 4);
        gl.uniform4fv(this.fu.view, this.view);
        gl.uniform4f(this.fu.m0, m[0], m[1], m[2], m[3]); gl.uniform2f(this.fu.m1, m[4], m[5]);
        gl.uniform4f(this.fu.fur, look.width, look.curl, look.turns, look.droop);
        const seg = segments(look.curl); gl.uniform1f(this.fu.seg, seg);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, seg * 2 + 2, n);
      },
      free: () => { for (const b of [s, d, c]) gl.deleteBuffer(b); gl.deleteVertexArray(vao); },
    };
  }
}
export type FurMesh = ReturnType<Renderer['fur']>;
