// ───────────────────────── 基础：数学、颜色、随机、参数 ─────────────────────────
const { sin, cos, tan, abs, max, min, PI, floor, ceil, round, sqrt, pow, exp, hypot, atan2, sign, asin, acos } = Math;
const TAU = PI * 2, DEG = PI / 180;
THREE.ColorManagement.enabled = false;
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));          // 与帧率无关的缓动
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
// #rrggbb → 线性空间颜色
const LIN = h => { const n = typeof h == 'number' ? h : parseInt(h.slice(1), 16), f = c => { c /= 255; return c <= .04045 ? c / 12.92 : pow((c + .055) / 1.055, 2.4); }; return new THREE.Color(f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)); };
const LV = (h, k = 1) => { const c = LIN(h); return V3(c.r * k, c.g * k, c.b * k); };
function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (lo, hi) => lo + (hi - lo) * f(); f.pick = a => a[floor(f() * a.length)]; return f; }
const R0 = rng(20261222);
// 平滑一维噪声（镜头晃动、游动用）
const n1 = (x, s = 0) => { const i = floor(x), f = x - i, h = k => { const v = sin((k + s * 57.3) * 127.1) * 43758.5453; return (v - floor(v)) * 2 - 1; }; return mix(h(i), h(i + 1), f * f * (3 - 2 * f)); };
const QS = new URLSearchParams(location.search);
const TOUCH = QS.has('touch') || matchMedia('(pointer:coarse)').matches, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const store = { get(k, d) { try { const v = localStorage.getItem('echo-sea.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('echo-sea.' + k, JSON.stringify(v)); } catch (e) { /* 隐私模式下写不进去也无妨 */ } } };
const _v = V3(), _w = V3(), _u = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), UP = V3(0, 1, 0);
// 由偏航、俯仰得到前向量（模型一律 +Z 朝前）
const fwd = (yaw, pit, o = V3()) => o.set(sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit));
