// Cloudflare Worker：同域统计上报 (/api/e) + 内置漏斗看板 (/stats, /api/stats)
// 数据写入 Workers Analytics Engine (env.STATS)，查询通过原生 Analytics SQL binding (env.ANALYTICS_SQL)

const DATASET = 'echo_sea_stats';
const MAX_BODY_BYTES = 2048;
const ALLOWED_EVENTS = new Set([
  'pv', 'boot_ok', 'boot_fail', 'dive', 'tour', 'free_calf',
  'echo_1', 'echo_2', 'echo_3', 'echo_4', 'echo_5',
  'finale_start', 'finale_done',
]);

const FUNNEL_STEPS = [
  { id: 'pv', label: '访问页面 (PV)' },
  { id: 'boot_ok', label: '3D 启动完成' },
  { id: 'dive', label: '开始下潜' },
  { id: 'free_calf', label: '救出小鲸噗噜' },
  { id: 'echo_1', label: '找回第 1 段回声' },
  { id: 'echo_2', label: '找回第 2 段回声' },
  { id: 'echo_3', label: '找回第 3 段回声' },
  { id: 'echo_4', label: '找回第 4 段回声' },
  { id: 'echo_5', label: '找回第 5 段回声' },
  { id: 'finale_start', label: '潜入蓝洞触发结局' },
  { id: 'finale_done', label: '看完结局正式通关' },
];

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/e') return await handleIngest(request, env, url);
      if (url.pathname === '/api/stats') return await handleStatsApi(request, env, url);
      if (url.pathname === '/stats') return handleStatsPage();
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return new Response('Not Found', { status: 404 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(JSON.stringify({ message: 'worker_error', path: url.pathname, error: msg }));
      return Response.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE });
    }
  },
};

// ── 1. 同域事件上报 POST /api/e ──
async function handleIngest(request, env, url) {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { ...NO_STORE, Allow: 'POST' } });
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') {
    return new Response(null, { status: 403, headers: NO_STORE });
  }
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) {
    return new Response(null, { status: 403, headers: NO_STORE });
  }

  const body = await readLimitedJson(request, MAX_BODY_BYTES);
  if (!body || typeof body !== 'object') {
    return new Response(null, { status: 400, headers: NO_STORE });
  }

  const ev = typeof body.ev === 'string' ? body.ev : '';
  if (!ALLOWED_EVENTS.has(ev)) {
    return new Response(null, { status: 400, headers: NO_STORE });
  }

  const data = body.d && typeof body.d === 'object' ? body.d : {};
  const ua = request.headers.get('user-agent') || '';
  const ip = request.headers.get('cf-connecting-ip') || '';
  const country = cleanText(request.cf?.country || request.headers.get('cf-ipcountry') || 'XX', 8).toUpperCase() || 'XX';
  const day = new Date().toISOString().slice(0, 10);
  const rawSid = typeof body.sid === 'string' ? body.sid.slice(0, 64) : '';
  const vidSeed = rawSid ? `s:${rawSid}` : `n:${ip}|${ua.slice(0, 120)}`;
  const vid = await shortHash(`${vidSeed}|${day}|${env.STATS_KEY || url.hostname}`);

  const ref = parseReferrerHost(data.ref, url.hostname);
  const device = data.touch === 1 || data.touch === true
    ? 'mobile'
    : data.touch === 0 || data.touch === false
      ? 'desktop'
      : /Mobile|Android|iPhone|iPad|iPod/i.test(ua) ? 'mobile' : 'desktop';
  const lang = data.lang === 'zh' || data.lang === 'en' ? data.lang : '';
  const detail = pickDetail(ev, data);
  const [d1, d2, d3] = pickDoubles(ev, data);

  if (env.STATS) {
    // writeDataPoint 为非阻塞写入，不拖慢响应
    env.STATS.writeDataPoint({
      indexes: [ev],
      blobs: [ev, vid, ref, country, device, lang, detail, url.hostname.slice(0, 64)],
      doubles: [d1, d2, d3],
    });
  }

  return new Response(null, { status: 204, headers: NO_STORE });
}

// ── 2. 统计聚合查询 GET /api/stats?days=7 ──
async function handleStatsApi(request, env, url) {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { ...NO_STORE, Allow: 'GET' } });
  }
  if (!env.STATS_KEY) {
    return Response.json(
      { error: 'unconfigured', message: '尚未配置 STATS_KEY，请在 Cloudflare 后台 Worker → Settings → Variables and Secrets 中添加名为 STATS_KEY 的 Secret 密码。' },
      { status: 503, headers: NO_STORE },
    );
  }
  const provided = request.headers.get('x-stats-key') || '';
  if (!provided || !(await timingSafeMatch(provided, env.STATS_KEY))) {
    return Response.json({ error: 'unauthorized' }, { status: 401, headers: NO_STORE });
  }
  if (!env.ANALYTICS_SQL) {
    return Response.json(
      { error: 'missing_binding', message: '缺少 ANALYTICS_SQL 绑定，请确认已使用最新的 wrangler.jsonc 完成部署。' },
      { status: 500, headers: NO_STORE },
    );
  }

  const rawDays = Number(url.searchParams.get('days') || 7);
  const days = [1, 7, 30, 90].includes(rawDays) ? rawDays : 7;
  const start = new Date(Date.now() - days * 86400_000).toISOString();
  const tbl = `events.analyticsEngine.${DATASET}`;

  try {
    const [eventsRes, dailyRes, refRes, countryRes, bootRes, echoRes, detailRes, finaleRes] = await Promise.all([
      env.ANALYTICS_SQL.query({
        query: `SELECT blob1 AS event, COUNT(*) AS total, COUNT(DISTINCT blob2) AS uv
                FROM ${tbl}
                WHERE timestamp >= $start
                GROUP BY blob1
                LIMIT 30`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day,
                       COUNT(*) AS pv, COUNT(DISTINCT blob2) AS uv
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 = 'pv'
                GROUP BY day
                ORDER BY day ASC
                LIMIT 95`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT blob3 AS ref, COUNT(*) AS pv, COUNT(DISTINCT blob2) AS uv
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 = 'pv'
                GROUP BY blob3
                ORDER BY uv DESC
                LIMIT 15`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT blob4 AS country, COUNT(*) AS pv, COUNT(DISTINCT blob2) AS uv
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 = 'pv'
                GROUP BY blob4
                ORDER BY uv DESC
                LIMIT 15`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT blob5 AS device, blob6 AS lang, blob7 AS quality,
                       COUNT(*) AS total, COUNT(DISTINCT blob2) AS uv,
                       AVG(double1) AS avg_boot_ms
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 = 'boot_ok'
                GROUP BY blob5, blob6, blob7
                LIMIT 50`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT blob7 AS region, COUNT(*) AS total, COUNT(DISTINCT blob2) AS uv,
                       AVG(double1) AS avg_play_s
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 IN ('echo_1','echo_2','echo_3','echo_4','echo_5')
                GROUP BY blob7
                ORDER BY uv DESC
                LIMIT 10`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT blob1 AS event, blob7 AS detail, COUNT(*) AS total, COUNT(DISTINCT blob2) AS uv
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 IN ('dive','boot_fail')
                GROUP BY blob1, blob7
                ORDER BY total DESC
                LIMIT 20`,
        params: { start },
      }),
      env.ANALYTICS_SQL.query({
        query: `SELECT COUNT(*) AS total, COUNT(DISTINCT blob2) AS uv,
                       AVG(double1) AS avg_letters, AVG(double2) AS avg_pearls, AVG(double3) AS avg_species
                FROM ${tbl}
                WHERE timestamp >= $start AND blob1 = 'finale_done'`,
        params: { start },
      }),
    ]);

    const evMap = Object.create(null);
    for (const r of eventsRes.data || []) {
      evMap[r.event] = { total: num(r.total), uv: num(r.uv) };
    }

    const funnel = FUNNEL_STEPS.map(s => ({
      id: s.id,
      label: s.label,
      total: evMap[s.id]?.total || 0,
      uv: evMap[s.id]?.uv || 0,
    }));

    return Response.json({
      days,
      generatedAt: new Date().toISOString(),
      summary: {
        pv: evMap.pv?.total || 0,
        uv: evMap.pv?.uv || 0,
        bootOk: evMap.boot_ok?.uv || 0,
        bootFail: evMap.boot_fail?.uv || 0,
        dive: evMap.dive?.uv || 0,
        tour: evMap.tour?.uv || 0,
        finaleDone: evMap.finale_done?.uv || 0,
      },
      funnel,
      daily: (dailyRes.data || []).map(r => ({ day: (r.day instanceof Date ? r.day.toISOString() : String(r.day || '')).slice(0, 10), pv: num(r.pv), uv: num(r.uv) })),
      referrers: (refRes.data || []).map(r => ({ ref: r.ref || 'direct', pv: num(r.pv), uv: num(r.uv) })),
      countries: (countryRes.data || []).map(r => ({ country: r.country || 'XX', pv: num(r.pv), uv: num(r.uv) })),
      bootBreakdown: (bootRes.data || []).map(r => ({
        device: r.device || 'unknown',
        lang: r.lang || 'unknown',
        quality: r.quality || 'unknown',
        total: num(r.total),
        uv: num(r.uv),
        avgBootMs: Math.round(num(r.avg_boot_ms)),
      })),
      echoes: (echoRes.data || []).map(r => ({
        region: r.region || 'unknown',
        total: num(r.total),
        uv: num(r.uv),
        avgPlayS: Math.round(num(r.avg_play_s)),
      })),
      details: (detailRes.data || []).map(r => ({
        event: r.event,
        detail: r.detail || 'unknown',
        total: num(r.total),
        uv: num(r.uv),
      })),
      finale: (finaleRes.data && finaleRes.data[0]) ? {
        total: num(finaleRes.data[0].total),
        uv: num(finaleRes.data[0].uv),
        avgLetters: round1(num(finaleRes.data[0].avg_letters)),
        avgPearls: round1(num(finaleRes.data[0].avg_pearls)),
        avgSpecies: round1(num(finaleRes.data[0].avg_species)),
      } : { total: 0, uv: 0, avgLetters: 0, avgPearls: 0, avgSpecies: 0 },
    }, { headers: NO_STORE });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/not found|does not exist|unknown table|no such table/i.test(msg)) {
      return Response.json({ empty: true, days, generatedAt: new Date().toISOString() }, { headers: NO_STORE });
    }
    console.error(JSON.stringify({ message: 'analytics_sql_error', error: msg }));
    return Response.json({ error: 'query_failed', message: msg }, { status: 500, headers: NO_STORE });
  }
}

// ── 工具函数 ──
async function readLimitedJson(request, limit) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > limit) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(merged));
  } catch {
    return null;
  }
}

async function shortHash(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const bytes = new Uint8Array(buf);
  let hex = '';
  for (let i = 0; i < 8; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex;
}

async function timingSafeMatch(provided, expected) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(provided)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function parseReferrerHost(raw, selfHost) {
  if (typeof raw !== 'string' || !raw) return 'direct';
  try {
    const h = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
    if (!h || h === selfHost.toLowerCase().replace(/^www\./, '')) return 'direct';
    return h.slice(0, 64);
  } catch {
    return 'direct';
  }
}

function cleanText(v, maxLen) {
  return String(v || '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, maxLen);
}

function pickDetail(ev, d) {
  if (ev === 'dive') return cleanText(d.mode, 24);
  if (ev === 'tour') return 'tour';
  if (ev === 'boot_ok') return cleanText(d.quality, 16);
  if (ev === 'boot_fail') return cleanText(d.reason, 24);
  if (ev.startsWith('echo_')) return cleanText(d.echo, 24);
  return '';
}

function pickDoubles(ev, d) {
  const pos = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e7 ? v : 0);
  if (ev === 'boot_ok') return [pos(d.boot_ms), d.has_save ? 1 : 0, 0];
  if (ev === 'free_calf' || ev === 'finale_start' || ev.startsWith('echo_')) return [pos(d.play_s), 0, 0];
  if (ev === 'finale_done') return [pos(d.letters), pos(d.pearls), pos(d.species)];
  return [1, 0, 0];
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

// ── 3. 内置统计看板页面 GET /stats ──
function handleStatsPage() {
  return new Response(STATS_HTML, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', ...NO_STORE },
  });
}

const STATS_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>回声之海 · 统计看板</title>
<style>
:root{--bg:#061a29;--card:#0c2a40;--line:#1a4766;--txt:#e7f4fb;--mut:#8db4cc;--acc:#ffd27a;--cyan:#5fd4ff;--ok:#6be3a8;--warn:#ff8a6b}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 20% 0%,#0d3857,var(--bg) 55%);color:var(--txt);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;min-height:100vh}
.wrap{max-width:1080px;margin:0 auto;padding:24px 18px 48px}
header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:20px}
h1{margin:0;font-size:20px;font-weight:700;letter-spacing:.3px}
.sub{color:var(--mut);font-size:12px}
.bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button,.seg button{background:var(--card);color:var(--txt);border:1px solid var(--line);border-radius:8px;padding:6px 12px;cursor:pointer;font-size:13px}
button:hover{border-color:var(--cyan)}
button.on{background:#124468;border-color:var(--acc);color:var(--acc)}
.login{max-width:380px;margin:12vh auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:24px}
.login h2{margin:0 0 8px;font-size:18px}
.login p{margin:0 0 16px;color:var(--mut);font-size:13px}
.login input{width:100%;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:#072033;color:var(--txt);font-size:14px;margin-bottom:12px}
.login button{width:100%;padding:10px;background:#16547e;border-color:var(--cyan);font-weight:600}
.err{color:var(--warn);font-size:13px;margin-top:10px;white-space:pre-wrap}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.card .k{color:var(--mut);font-size:12px;margin-bottom:4px}
.card .v{font-size:26px;font-weight:700;line-height:1.15}
.card .s{color:var(--mut);font-size:12px;margin-top:4px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
@media(max-width:780px){.grid{grid-template-columns:1fr}}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin-bottom:16px}
.box h3{margin:0 0 12px;font-size:15px;display:flex;justify-content:space-between;align-items:center}
.box h3 small{color:var(--mut);font-weight:400;font-size:12px}
.frow{display:grid;grid-template-columns:150px 1fr 145px;gap:10px;align-items:center;margin:7px 0}
@media(max-width:600px){.frow{grid-template-columns:120px 1fr 110px;font-size:12px}}
.track{background:#071f31;height:20px;border-radius:6px;overflow:hidden}
.fill{height:100%;background:linear-gradient(90deg,#2d9fd8,var(--cyan));border-radius:6px;min-width:2px}
.fill.gold{background:linear-gradient(90deg,#e09b3d,var(--acc))}
.num{text-align:right;font-variant-numeric:tabular-nums;color:var(--mut)}
.num b{color:var(--txt)}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.06);text-align:left}
th{color:var(--mut);font-weight:500}
td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}
.bars{display:flex;align-items:flex-end;gap:4px;height:120px;padding-top:12px}
.bcol{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.bbar{width:100%;background:linear-gradient(180deg,var(--cyan),#196694);border-radius:4px 4px 0 0;min-height:2px}
.blbl{font-size:10px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.empty{text-align:center;padding:36px 16px;color:var(--mut)}
[hidden]{display:none!important}
</style>
</head>
<body>
<div class="wrap">
  <div id="auth" class="login" hidden>
    <h2>回声之海 · 统计看板</h2>
    <p>请输入在 Cloudflare Worker 里设置的 <code>STATS_KEY</code> 密码</p>
    <form id="f"><input id="pw" type="password" placeholder="STATS_KEY" autocomplete="current-password" required><button type="submit">进入看板</button></form>
    <div id="aerr" class="err"></div>
  </div>

  <div id="app" hidden>
    <header>
      <div><h1>回声之海 · 原生统计看板</h1><div class="sub" id="meta">Cloudflare Workers Analytics Engine</div></div>
      <div class="bar">
        <span class="seg" id="rng">
          <button data-d="1">24小时</button>
          <button data-d="7" class="on">7天</button>
          <button data-d="30">30天</button>
          <button data-d="90">90天</button>
        </span>
        <button id="ref">刷新</button>
        <button id="out">退出</button>
      </div>
    </header>
    <div id="msg" class="box empty" hidden></div>
    <div id="main" hidden>
      <div class="cards" id="cards"></div>
      <div class="box"><h3>游玩漏斗（按独立访客 UV）<small id="fsub"></small></h3><div id="funnel"></div></div>
      <div class="grid">
        <div class="box"><h3>五片海域回声对比<small>UV / 平均耗时</small></h3><div id="echoes"></div></div>
        <div class="box"><h3>每日访问趋势<small>柱高 = UV，悬停看 PV</small></h3><div id="daily"></div></div>
      </div>
      <div class="grid">
        <div class="box"><h3>来源域名 Top 15</h3><div id="refs"></div></div>
        <div class="box"><h3>国家 / 地区 Top 15</h3><div id="ctry"></div></div>
      </div>
      <div class="grid">
        <div class="box"><h3>设备 · 语言 · 画质</h3><div id="env"></div></div>
        <div class="box"><h3>开局方式 · 失败原因 · 通关收集</h3><div id="extra"></div></div>
      </div>
    </div>
  </div>
</div>
<script>
const $=s=>document.querySelector(s),REG={coral:'珊瑚花园',kelp:'巨藻森林',wreck:'沉船湾',city:'沉没之城',glow:'荧光谷'};
const MODE={new:'新开局',resume:'继续下潜',restart:'从头开始',from_tour:'漂流接管',webgl2:'不支持 WebGL2',stream:'不支持解压流',error:'运行时异常'};
let days=7,key=sessionStorage.getItem('echo_stats_key')||'';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(a,b)=>b?((a/b)*100).toFixed(1)+'%':'—';
const dur=s=>s>=60?Math.floor(s/60)+'分'+(s%60)+'秒':s+'秒';

async function load(){
  if(!key){$('#auth').hidden=false;$('#app').hidden=true;return;}
  $('#auth').hidden=true;$('#app').hidden=false;$('#msg').hidden=false;$('#msg').textContent='正在查询 Cloudflare Analytics Engine…';$('#main').hidden=true;
  try{
    const r=await fetch('/api/stats?days='+days,{headers:{'X-Stats-Key':key}});
    const j=await r.json();
    if(r.status===401){sessionStorage.removeItem('echo_stats_key');key='';$('#auth').hidden=false;$('#app').hidden=true;$('#aerr').textContent='密码不正确，请重试';return;}
    if(!r.ok){$('#msg').textContent=j.message||j.error||('查询失败 HTTP '+r.status);return;}
    $('#meta').textContent='Cloudflare Workers Analytics Engine · 更新于 '+new Date(j.generatedAt).toLocaleString();
    if(j.empty){$('#msg').textContent='暂无统计数据：数据集会在首批线上访客进入 echo-sea.backfromthe.top 后自动创建。';return;}
    $('#msg').hidden=true;$('#main').hidden=false;render(j);
  }catch(e){$('#msg').textContent='网络异常：'+e.message;}
}

function render(j){
  const s=j.summary,bootTot=s.bootOk+s.bootFail;
  let bSum=0,bCnt=0;for(const x of j.bootBreakdown){bSum+=x.avgBootMs*x.total;bCnt+=x.total;}
  const avgBoot=bCnt?Math.round(bSum/bCnt):0;
  $('#cards').innerHTML=[
    ['访问量 PV',s.pv,'独立访客 UV '+s.uv],
    ['3D 启动成功',s.bootOk,'成功率 '+pct(s.bootOk,bootTot)+(s.bootFail?'（失败 '+s.bootFail+'）':'')],
    ['开始下潜 UV',s.dive,'占启动 '+pct(s.dive,s.bootOk)+(s.tour?' · 漂流 '+s.tour:'')],
    ['完整通关 UV',s.finaleDone,'占下潜 '+pct(s.finaleDone,s.dive)],
    ['平均加载耗时',avgBoot?(avgBoot/1000).toFixed(1)+'s':'—','从打开到标题页出现'],
  ].map(([k,v,sub])=>'<div class="card"><div class="k">'+k+'</div><div class="v">'+v+'</div><div class="s">'+sub+'</div></div>').join('');

  const topUv=Math.max(1,...j.funnel.map(x=>x.uv));
  $('#fsub').textContent='步间转化 / 相对首步转化';
  $('#funnel').innerHTML=j.funnel.map((x,i)=>{
    const prev=i?j.funnel[i-1].uv:x.uv;
    const stepP=i?pct(x.uv,prev):'100%';
    const allP=pct(x.uv,j.funnel[0].uv);
    return '<div class="frow"><div>'+esc(x.label)+'</div><div class="track"><div class="fill" style="width:'+(x.uv/topUv*100).toFixed(1)+'%"></div></div><div class="num"><b>'+x.uv+'</b> ('+stepP+' / '+allP+')</div></div>';
  }).join('');

  const eMax=Math.max(1,...j.echoes.map(x=>x.uv));
  $('#echoes').innerHTML=j.echoes.length?j.echoes.map(x=>'<div class="frow"><div>'+esc(REG[x.region]||x.region)+'</div><div class="track"><div class="fill gold" style="width:'+(x.uv/eMax*100).toFixed(1)+'%"></div></div><div class="num"><b>'+x.uv+'</b> · '+dur(x.avgPlayS)+'</div></div>').join(''):'<div class="empty">暂无回声记录</div>';

  if(j.daily.length){
    const dMax=Math.max(1,...j.daily.map(x=>x.uv));
    $('#daily').innerHTML='<div class="bars">'+j.daily.map(x=>'<div class="bcol" title="'+esc(x.day)+'  UV:'+x.uv+'  PV:'+x.pv+'"><div class="bbar" style="height:'+Math.max(3,Math.round(x.uv/dMax*96))+'px"></div><div class="blbl">'+esc(x.day.slice(5))+'</div></div>').join('')+'</div>';
  }else $('#daily').innerHTML='<div class="empty">暂无趋势数据</div>';

  const tbl=(rows,k,empty)=>rows.length?'<table><tr><th>项目</th><th class="r">UV</th><th class="r">PV</th></tr>'+rows.map(r=>'<tr><td>'+esc(r[k])+'</td><td class="r">'+r.uv+'</td><td class="r">'+r.pv+'</td></tr>').join('')+'</table>':'<div class="empty">'+empty+'</div>';
  $('#refs').innerHTML=tbl(j.referrers,'ref','暂无来源数据');
  $('#ctry').innerHTML=tbl(j.countries,'country','暂无地区数据');

  const agg=(prop,map)=>{const m={};for(const x of j.bootBreakdown){const k=map[x[prop]]||x[prop];m[k]=(m[k]||0)+x.uv;}return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
  const mini=(title,arr)=>'<p style="margin:6px 0 4px;color:var(--mut);font-size:12px">'+title+'</p>'+(arr.length?'<table>'+arr.map(([k,v])=>'<tr><td>'+esc(k)+'</td><td class="r">'+v+'</td></tr>').join('')+'</table>':'<div class="sub">暂无</div>');
  $('#env').innerHTML=mini('设备类型',agg('device',{desktop:'桌面端',mobile:'移动端 / 触屏'}))+mini('界面语言',agg('lang',{en:'English',zh:'中文'}))+mini('自动画质档位',agg('quality',{high:'高画质',mid:'中画质',low:'低画质',lite:'极简画质'}));

  const dives=j.details.filter(x=>x.event==='dive').map(x=>[MODE[x.detail]||x.detail,x.total+' 次（'+x.uv+' 人）']);
  const fails=j.details.filter(x=>x.event==='boot_fail').map(x=>[MODE[x.detail]||x.detail,x.total+' 次（'+x.uv+' 人）']);
  const fin=j.finale;
  $('#extra').innerHTML=mini('下潜方式',dives)+mini('启动失败原因',fails)+mini('通关玩家平均收集',fin.uv?[['漂流瓶（共 8 封）',fin.avgLetters],['珍珠',fin.avgPearls],['生物图鉴（共 29 种）',fin.avgSpecies]]:[]);
}

$('#f').onsubmit=e=>{e.preventDefault();key=$('#pw').value.trim();if(!key)return;sessionStorage.setItem('echo_stats_key',key);$('#aerr').textContent='';load();};
$('#rng').onclick=e=>{const b=e.target.closest('button[data-d]');if(!b)return;days=Number(b.dataset.d);document.querySelectorAll('#rng button').forEach(x=>x.classList.toggle('on',x===b));load();};
$('#ref').onclick=load;
$('#out').onclick=()=>{sessionStorage.removeItem('echo_stats_key');key='';$('#pw').value='';load();};
load();
</script>
</body>
</html>`;
