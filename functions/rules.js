/* 《逐鹿》共用規則引擎
 * 伺服器（Cloud Functions）與本機示範模式跑的是同一份邏輯，數值只改這裡。
 * 純函式：不碰網路、不碰畫面。所有時間都是毫秒時間戳。 */
(function (root) {
  const R = {};
  R.VERSION = 3;

  /* ================= 基本工具 ================= */
  R.Err = class extends Error { constructor(msg) { super(msg); this.user = true; } };
  const fail = m => { throw new R.Err(m); };
  R.rng = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  R.hash = hash;
  const RES = R.RES = ['糧', '木', '鐵', '石'];
  const HOUR = 3600000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ================= 地圖 =================
   * 66×48 格，照真的地理排：山脈和大河走不過去，要繞山口、關隘或從渡口過。
   * 每格一個字：p 平原 f 農田 w 森林 h 丘陵 m 山地 r 河岸 b 渡口 C 城｜走不到：X 峻嶺 ~ 大河 S 海 L 湖 */
  R.COLS = 66; R.ROWS = 48;
  const WORLD = [
    'ppwpwppfppwwwwppphmmmhmmmmwmmhfpfppwpwppffpppppfhhhwhwwffSSSSSSSSS',
    'ppppppppwwwwwwphmXXXXXXXXXXXXmppppwpwppppppphhhmhhhhhhhfSSSSSSSSSS',
    'pppffpwwwwwwwwwwhmmhmmmmrmmmmmfpppppppppppppphXXXphmmwmhmSSSSSSSSS',
    'pppwfwwwwwwfpwwwprr~~b~~~~rfhhfppwpppppppppmffpwXXXXXXXXSSSSSSSSSS',
    'ppppfwwwwwpppwwwr~~~rrrprr~rffpppppwppppppphXXmhmppmmmhmSSSSSSSSSS',
    'hppppwwfwwwwppr~~rrrfppppr~rffppppwwpppwhpXXwffffwwhCfhSSSSSSSSSSS',
    'mmhpppwwfwwwwwr~rrfwCffwpfr~rhppppwhwfpphpXfmfCfffppfpSSSSSSSSSSSS',
    'Xmmhpwwwwwwwwrbrphfwfwwhhfr~whhpwwwwwfhhXXfpffpffwpwSSSSSSSSSSSSSS',
    'mXXhhhwwwwppwr~rphhwffwfhpr~mXmhwpwwhwmmXwfhfpppffpSSSSSSSSSSSSSSS',
    'mmXXmmppppppr~rphhwwwppfprbrwXmwpffhhmXXmffwfwffrrSSSSSSSSSSSSSSSS',
    'wwhmXXhhppprr~rfffwwpppppr~rhXhrfffhmhXhmfppwffCrppSSSSSSSSSSSSSSS',
    'ppfmhXmfppr~~rffffwwpppppr~mXmhrCfhmXXhhfwwwrrrrrrr~SSSSSSSSSSSSSS',
    'ppfChhmwprr~rwwpffffpppwwr~mXhhrfwhhXmwfpwwwrprr~~~~rSSSSSSpSSSSSS',
    'pffpfwpfr~~rppppfwffppppr~rmXmrpfhmXmfffpprrpf~brrrrwwSfphhhpphhSS',
    'pwpffffrr~rrhppppwwwwwpppr~rXmrffhwXmfffwrrpwr~CrfffwfwfwwppppppSS',
    'rrrrrrrb~rwppphppwwwffppr~rmXrffhmXmrrrrrprrb~rhmmhwfwCfpppfpppSSS',
    '~~~~~r~~rrwppmmhfpffhpffwr~mXrhfChXhhffCfrr~~rfXXXmwhhfpppfffSSSSS',
    'rrrr~~rrhpphmXhhpfffffwwr~rmrhhhhXmhffffr~~rppmmmXXXhhfppfpSSSSSSS',
    'pppprrrppppppmXmhCffppwwwrbrrpphmXhhfprr~~rwppphhhmwmhppffSSSSSSSS',
    'mpppppppppffpmXmffwwwpwwp~rprrrhmmrrr~b~rCfpprppwwfhCffffSSSSSSSSS',
    'mmpppppfpffmmmXmhwfpffffpp~~~b~~~~b~~~rrrffpffrrwwwfffppSSSSSSSSSS',
    'mphppphwrrrrrrhhhhwwfffrrrfrrrrrrrCrrrfffffffCfrwpffwfppSSSSSSSSSS',
    'pphmhpmhmmmCmmrrrrrrrrrrfhCfhfwfCpffffpfCwhwwffhrrfCffpppSSSSSSSSS',
    'phhXmpXXXXXXXXXXXXXmmCmmhmmhmhpfffffCpfffwphwffwprpfpfppppSSSSSSSS',
    'pphmXmmhmhmmwmhhmmhXXXXXXXXXXhfpfwwhffffffwhppffffrpprrrrrrSSSSSSS',
    'ffmXwhwwwhhrhrfhfhhmmmmmhmmmCffffffhpfffffppfffhffrrrphhwpppSSSSSS',
    'ffhwXhwwwhhwrmrrCrrrrrrrrrrrfhffCffhfppCfppffpprrrrpfphpwwwwpSSSSS',
    'whmXmrwwhXXXrhmfwhmmmhphhffrrhfffCrrrrrrrrrrrrCfpfffrrrrrrrrwSSSSS',
    'wwmXmhrfpfmpCXXXXXXXXmhmChfphrrfffffhwhhmphwfpffffpfr~~~~~b~rrrSSS',
    'ppmXphrfffCfrhmmmmmmXXXXmfpfhhCrfffhXXXXhmhmfpffCfrrbCrrrrr~~~~SSS',
    'pfhXwhrwfwffhrphphfwmrmCmfrpfhwfrhppmhhmXXXXhhmmrrr~~rfffpLrrrrrSS',
    'hhmXpprfwffpprpphphrr~~~b~~rwrwfrrrfffhhmhpXmmmr~b~rrpppwLLChwfwSS',
    'whmXphprCfpfprpprrr~~~rrrrr~~~rrffwrrrCrrphhrrr~~rmrfhfffpLfffwSSS',
    'whXhpfrfwfppwrfr~~~rrrfmXwrrrb~Crrrr~~~~rrrr~b~rphXXpmfffpfffwSSSS',
    'ppmXhpprfwfwwrr~brrrwwhhXmhfprr~~b~~~rrrb~~~~rrrhhphXXXfhhfCffwpSS',
    'pmXmppfrwwwrr~~rrpppphmXmwhfpprrrrrprpprrrCrrphhhhhhhhmppfffpwwwSS',
    'phhXpwpfrrrr~~rCpfwpphhXhhppfpfwLLffphhfwwffLLLhhwwhpppwpppfpppwSS',
    'hmXmpppr~~b~rwfffwwwpmXmhpffCwwLLLppmmwwwfffLLphhphwhpwwppppppwSSS',
    'wmXmpwwp~rrrrfffpwwwwhhXhhwfffffhrffmXhhwffCrphhhmmmXhpwpppppwwpSS',
    'hwwhffhrrppwwfhffppwpmXhphhhwfffrCfhmXmwpfrfphhmmXXXmfffpppppwSSSS',
    'pppphmmmppmhwphhhhpwwwmXmhwfwhhhrfhhmXmhwprpfmXXXXmmmffpfhpppwSSSS',
    'fpppmXXXXXffmhwphhwwwwmhpwwwfhrrhhhhmXmwwrmppmmmhhhwfwffhhffSSSSSS',
    'ffppphmwmmXXXmhphhfwwwwwhpwwffrhhhpfmXmhwrpwppwwwhwfCfffwhhSSSSSSS',
    'ffpppffhpmmmmhpfhfffpwwwppwwCrfhhffpmXmprwwpwwpphhhffffwwwSSSSSSSS',
    'ffpppwffpphphppffffppppwwwwhrhfhwfffhmmhrhfpwwwphhhhfffwpSSSSSSSSS',
    'ppwpppCfhppfpppfppffpphhwwhhmmhmmhChhmhrmppwwwwppppppwwwSSSSSSSSSS',
    'wwwppppfhpwwfwfwpppfwwphhmXXXXXXXmfhhmXXXwppwwpwwpppwwwSSSSSSSSSSS',
    'wppppfwhwwwwwfwwppppwwphhmhhhhhhXXXXXXhmmppppwwpwppwwSSSSSSSSSSSSS'].join('');
  R.CITIES = [
    { name: '洛陽', c: 32, r: 22, lv: 3 }, { name: '長安', c: 21, r: 23, lv: 2 }, { name: '鄴城', c: 39, r: 16, lv: 2 },
    { name: '許昌', c: 36, r: 23, lv: 2 }, { name: '成都', c: 8, r: 32, lv: 2 }, { name: '襄陽', c: 30, r: 29, lv: 2 },
    { name: '建業', c: 53, r: 29, lv: 2 }, { name: '晉陽', c: 32, r: 11, lv: 2 }, { name: '壽春', c: 46, r: 27, lv: 2 },
    { name: '江州', c: 15, r: 36, lv: 2 }, { name: '薊城', c: 46, r: 6, lv: 2 }, { name: '下邳', c: 51, r: 22, lv: 2 },
    { name: '長沙', c: 33, r: 39, lv: 2 }, { name: '虎牢關', c: 34, r: 21, lv: 1, gate: 1 }, { name: '潼關', c: 26, r: 22, lv: 1, gate: 1 },
    { name: '武關', c: 28, r: 25, lv: 1, gate: 1 }, { name: '劍閣', c: 12, r: 28, lv: 1, gate: 1 }, { name: '漢中', c: 16, r: 26, lv: 1 },
    { name: '天水', c: 11, r: 22, lv: 1 }, { name: '安定', c: 17, r: 18, lv: 1 }, { name: '武威', c: 3, r: 12, lv: 1 },
    { name: '梓潼', c: 10, r: 29, lv: 1 }, { name: '永安', c: 23, r: 30, lv: 1 }, { name: '建寧', c: 6, r: 45, lv: 1 },
    { name: '江陵', c: 31, r: 33, lv: 1 }, { name: '宛城', c: 32, r: 26, lv: 1 }, { name: '濮陽', c: 41, r: 19, lv: 1 },
    { name: '陳留', c: 40, r: 22, lv: 1 }, { name: '南皮', c: 47, r: 10, lv: 1 }, { name: '平原', c: 47, r: 14, lv: 1 },
    { name: '北海', c: 54, r: 15, lv: 1 }, { name: '琅琊', c: 52, r: 19, lv: 1 }, { name: '小沛', c: 45, r: 21, lv: 1 },
    { name: '汝南', c: 39, r: 26, lv: 1 }, { name: '新野', c: 33, r: 27, lv: 1 }, { name: '合肥', c: 48, r: 29, lv: 1 },
    { name: '柴桑', c: 42, r: 35, lv: 1 }, { name: '夏口', c: 38, r: 32, lv: 1 }, { name: '豫章', c: 43, r: 38, lv: 1 },
    { name: '吳郡', c: 59, r: 31, lv: 1 }, { name: '會稽', c: 59, r: 34, lv: 1 }, { name: '建安', c: 52, r: 42, lv: 1 },
    { name: '武陵', c: 28, r: 37, lv: 1 }, { name: '零陵', c: 28, r: 43, lv: 1 }, { name: '桂陽', c: 34, r: 45, lv: 1 },
    { name: '上黨', c: 32, r: 16, lv: 1 }, { name: '北平', c: 52, r: 5, lv: 1 }, { name: '上庸', c: 24, r: 28, lv: 1 },
    { name: '朔方', c: 20, r: 6, lv: 1 }];
  R.CAPITALS = { wei: [46, 9], shu: [9, 34], wu: [56, 33] };
  /** 地圖上的特別地點 */
  R.POI = {v: [[40, 13], [35, 37], [14, 1], [6, 9], [17, 39], [61, 14], [44, 2], [56, 17], [54, 38], [43, 7], [25, 8], [50, 7], [25, 42], [2, 19], [33, 8], [14, 44], [48, 23], [1, 24], [8, 43], [37, 18], [11, 9], [43, 41], [21, 11], [28, 34]], g: [[31, 2], [2, 44], [9, 17], [38, 5], [2, 2], [12, 31], [53, 25], [44, 17], [51, 46], [21, 16], [60, 26], [42, 23], [7, 38], [5, 23]], t: [[4, 29], [62, 36], [46, 46], [14, 14], [34, 42], [1, 34], [42, 31], [20, 45], [49, 37]]};
  /** 戰爭迷霧：0＝整張地圖都看得到，1＝只看得到自己國家附近 */
  R.FOG = 0;
  /** 地圖版本：伺服器看到舊版的地圖就自動搬家 */
  R.MAPV = 2; R.EPOCH = 1;      // EPOCH：全服歸零的版本，加一就會在下一分鐘備份、全部重來一次
  R.POI_D = { v: { n: '村落', d: '產量 ×3。第一次佔領送招募令 ×2' }, g: { n: '古戰場', d: '第一次佔領，一定挖到一件精品以上的兵器' }, t: { n: '古寺', d: '佔著的時候，出征的部隊開戰士氣 +3（最多算 2 座）' } };
  R.FAC_NAME = { wei: '魏國', shu: '蜀國', wu: '吳國', qun: '群雄' };
  const TN = { p: '平原', f: '農田', w: '森林', h: '丘陵', m: '山地', r: '河岸', b: '河岸', C: '平原', X: '峻嶺', '~': '大河', S: '海', L: '湖泊' };
  const TERR_RES = { 平原: '糧', 農田: '糧', 河岸: '糧', 森林: '木', 山地: '鐵', 丘陵: '石' };
  R.key = (c, r) => c + ',' + r;
  R.unkey = k => k.split(',').map(Number);
  const cube = (c, r) => { const x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; };
  R.hd = (a, b) => { const p = cube(a[0], a[1]), q = cube(b[0], b[1]); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };
  /** 走不過去的格子（峻嶺、大河、湖、海） */
  R.wall = (c, r) => c < 0 || r < 0 || c >= R.COLS || r >= R.ROWS || 'X~SL'.includes(WORLD[r * R.COLS + c]);
  R.nbrs = (c, r) => ((r & 1) ? [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]] : [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]])
    .map(([dc, dr]) => [c + dc, r + dr]).filter(([x, y]) => x >= 0 && y >= 0 && x < R.COLS && y < R.ROWS);
  const LUO = R.CITIES[0], cityAt = {}, poiAt = {}; R.CITIES.forEach(k => cityAt[R.key(k.c, k.r)] = k); for (const k in R.POI) R.POI[k].forEach(h => poiAt[R.key(...h)] = k);
  /* 從三國的起點往外走幾步（只算走得到的路），出生區和土地等級都看它 */
  /* 從某一格走到每一格要幾步（山河走不過去，要繞路）。算過的記著，最多記 90 個起點 */
  const FL = new Map(), DX = [[[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]], [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]]];
  const flood = a => {
    const id = a[1] * R.COLS + a[0]; let d = FL.get(id); if (d) return d; d = new Int16Array(R.COLS * R.ROWS).fill(999); d[id] = 0; let q = [id];
    for (let n = 1; q.length; n++) { const z = []; for (const h of q) { const r = (h / R.COLS) | 0, c = h - r * R.COLS; for (const [x, y] of DX[r & 1]) { const u = c + x, v = r + y, k = v * R.COLS + u; if (u >= 0 && v >= 0 && u < R.COLS && v < R.ROWS && d[k] === 999 && !R.wall(u, v)) { d[k] = n; z.push(k); } } } q = z; }
    if (FL.size > 90) FL.delete(FL.keys().next().value); FL.set(id, d); return d;
  };
  /** 實際要走幾格 */
  R.way = (a, b) => { const n = flood(a)[b[1] * R.COLS + b[0]]; return n < 999 ? n : R.hd(a, b); };
  /** 走過哪些格子（畫行軍路線用）：一樣近的時候挑比較直的 */
  R.road = (a, b) => {
    const d = flood(a), P = h => [h[0] + 0.5 * (h[1] & 1), h[1] * 0.866], A = P(a), B = P(b), len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let at = b, n = d[b[1] * R.COLS + b[0]]; if (n >= 999) return [a, b]; const out = [b];
    while (n-- > 0) { let best = null, bs = 1e9; for (const x of R.nbrs(...at)) if (d[x[1] * R.COLS + x[0]] === n) { const p = P(x), off = Math.abs((B[0] - A[0]) * (A[1] - p[1]) - (A[0] - p[0]) * (B[1] - A[1])) / len; if (off < bs) { bs = off; best = x; } } if (!best) break; out.push(best); at = best; }
    return out.reverse();
  };
  const STEP = {}, ZN = 9; for (const f in R.CAPITALS) STEP[f] = flood(R.CAPITALS[f]);
  /* 等級：越靠洛陽越高，郡城附近也高；三國老家低，偏遠的角落中等 */
  const LV = new Uint8Array(R.COLS * R.ROWS); for (let r = 0; r < R.ROWS; r++) for (let c = 0; c < R.COLS; c++) {
    const i = r * R.COLS + c, n = hash(c, r) - 0.5, near = Math.min(STEP.wei[i], STEP.shu[i], STEP.wu[i]); let v = 9.4 - R.hd([c, r], [LUO.c, LUO.r]) * 0.29;
    for (const k of R.CITIES) if (k.lv > 1) v = Math.max(v, 6.6 - R.hd([c, r], [k.c, k.r]) * 0.75); v = Math.min(Math.max(v, Math.min(3.7, 0.8 + near * 0.26)), 1 + near * 0.36);
    LV[i] = clamp(Math.round(v + n * 1.9), 1, 9);
  }
  /** 格子的固定屬性（每個人算出來都一樣）。no＝走不過去 */
  R.tile = (c, r) => {
    const i = r * R.COLS + c, ch = WORLD[i], city = cityAt[R.key(c, r)] || null, terr = city && city.gate ? '山地' : TN[ch], t = { c, r, lv: city ? Math.max(LV[i], [0, 6, 7, 9][city.lv]) : LV[i], terr, city, res: TERR_RES[terr] || '糧' };
    if (R.wall(c, r)) t.no = 1; if (ch === 'b') t.pier = 1; const k = poiAt[R.key(c, r)]; if (k) t.poi = k; return t;
  };
  /* 地圖存檔的壓縮格式：每格一個字元記是誰的，其他資訊另外放。整張不到 10KB，讀取和流量都很省 */
  const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-/:;<=>?@[]^_`{|}';
  R.packMap = m => {
    const who = [], id = {}, x = {}, a = new Array(R.COLS * R.ROWS).fill('.');
    for (const k in m.t || {}) { const o = m.t[k], [c, r] = R.unkey(k); let n = id[o.o]; if (n == null) { n = id[o.o] = who.length; who.push({ o: o.o, f: o.f, a: o.a }); } if (n >= AB.length || c < 0 || r < 0 || c >= R.COLS || r >= R.ROWS) { x[k] = o; continue; } a[r * R.COLS + c] = AB[n]; const e = {}; let any = 0; for (const z in o) if (z !== 'o' && z !== 'f' && z !== 'a') { e[z] = o[z]; any = 1; } if (o.f !== who[n].f) { e.f = o.f; any = 1; } if (o.a !== who[n].a) { e.a = o.a; any = 1; } if (any) x[k] = e; }
    return { z: 2, rev: m.rev || 0, who, m: a.join('').replace(/\.{4,}/g, s => '~' + s.length + '~'), x };
  };
  R.unpackMap = d => {
    if (!d || d.z !== 2) return d; const t = {}, s = d.m.replace(/~(\d+)~/g, (_, n) => '.'.repeat(+n)); for (let i = 0; i < s.length; i++) if (s[i] !== '.') { const w = d.who[AB.indexOf(s[i])]; if (w) t[R.key(i % R.COLS, Math.floor(i / R.COLS))] = { o: w.o, f: w.f, a: w.a }; }
    for (const k in d.x || {}) t[k] = Object.assign(t[k] || {}, d.x[k]); return { rev: d.rev, t };
  };
  /** 各國的起始勢力範圍（新玩家出生的區域） */
  R.zone = (c, r) => { const i = r * R.COLS + c; let fac = null, best = ZN + 0.5; for (const f in STEP) if (STEP[f][i] < best) { best = STEP[f][i]; fac = f; } return fac; };
  /** 佔領一格每小時的產出。平原四種都產一點（all＝1，n 是每一種的量）；山地、丘陵、森林比較少，所以產得多；城池加倍 */
  const TK = { 平原: .35, 農田: 1.15, 河岸: .9, 森林: 1.4, 丘陵: 1.5, 山地: 2 };
  R.tileProd = t => { const b = (30 + t.lv * 18) * (t.poi === 'v' ? 3 : 1) * (t.city ? 1 + t.city.lv : 1) * (TK[t.terr] || 0), o = { res: t.res, n: Math.round(b) }; if (t.terr === '平原') o.all = 1; return o; };

  /* ================= 攻城時段（台灣時間） =================
   * 縣城天天能打，郡城一週四個晚上，洛陽只有週六晚上。w＝星期幾（0＝日）、h＝幾點 */
  R.SIEGE = [null,
    { n: '縣城', t: '每天 17:00～22:00，週末 10:00 起', ok: (w, h) => h < 22 && h >= (w === 0 || w === 6 ? 10 : 17) },
    { n: '郡城', t: '週三、五、六、日 20:00～22:00', ok: (w, h) => (w === 0 || w === 3 || w >= 5) && h >= 20 && h < 22 },
    { n: '洛陽', t: '週六 20:30～22:00', ok: (w, h) => w === 6 && h >= 20.5 && h < 22 }];
  R.siegeOpen = (now, season, lv) => {
    if (season && season.siegeAlways) return true;
    const d = new Date(now + 8 * HOUR), w = d.getUTCDay(), h = d.getUTCHours() + d.getUTCMinutes() / 60;
    return lv ? R.SIEGE[lv].ok(w, h) : [1, 2, 3].some(l => R.SIEGE[l].ok(w, h));
  };
  /** 下一次開放是什麼時候（15 分鐘一格往後找，最多找一週） */
  R.siegeNext = (now, lv) => { for (let i = 0, t = Math.ceil(now / 9e5) * 9e5; i < 680; i++, t += 9e5) if (R.siegeOpen(t, null, lv)) return t; return 0; };

  /* ================= 打其他主公的規矩 =================
   * 宵禁、新手保護、敵襲預警、劫掠上限：可以很兇，但不能讓人玩不下去 */
  R.isAI = uid => typeof uid === 'string' && uid.startsWith('ai_');
  const tw = now => new Date(now + 8 * HOUR);
  R.curfew = now => tw(now).getUTCHours() < 7;                 // 00:00～07:00 不能打其他主公
  /** 國定假日（週末不用寫）：不算上課日 */
  R.HOLI = ['2026-12-25', '2027-01-01'];
  R.dayOff = (now, season) => { if (season && season.cls === false) return true; const d = tw(now), w = d.getUTCDay(); return w === 0 || w === 6 || R.HOLI.includes(d.toISOString().slice(0, 10)); };
  /** 上課時段（平日 08:00～12:00、13:00～17:00）；放寒暑假時在後台關掉 */
  R.inClass = (now, season) => { if (R.dayOff(now, season)) return false; const h = tw(now).getUTCHours(); return (h >= 8 && h < 12) || (h >= 13 && h < 17); };
  R.NEWBIE_MS = 48 * HOUR;      // 新手保護
  R.RAID_PALACE = 4;            // 主城府幾級才能劫掠
  R.RAID_REACH = 3;             // 領地推進到對方主城幾格內才能劫掠
  R.RAID_TAKE = 0.1;            // 搶走倉庫保護量以上的 10%
  R.RAID_SAFE = 4 * HOUR;       // 被搶之後的保護時間
  R.RAID_DAY = 3;               // 一天最多被搶幾次
  R.RAID_OUT = 5;               // 一天最多出去搶幾次
  R.raidKeep = p => Math.min(R.cap(p), Math.round(R.cap(p) * .4 * (1 + R.po(p, 'kp'))));                 // 倉庫保護量：上限的四成，這個數字以下搶不走
  /** 打其他主公最少要走多久，讓對方有時間反應（毫秒）。目標是真人比較久，主城又比土地久 */
  R.warnMs = (ai, home, season) => season && season.warn != null ? season.warn * 1000 * (home ? 2 : 1) : (home ? (ai ? 4 : 10) : (ai ? 2 : 5)) * 60e3;
  /** 某位主公的主城那一格：{ k, o, f, a, np 新手保護到, rs 劫掠保護到 } */
  R.homeOf = (map, uid) => { const t = (map && map.t) || {}; for (const k in t) if (t[k].h && t[k].o === uid) return Object.assign({ k }, t[k]); return null; };
  const hm = t => { const d = tw(t); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  R.hm = hm;
  /** 今天已經出去搶過幾次 */
  R.raidsOut = (p, now) => p.rd && p.rd.d === R.day(now) ? p.rd.n : 0;
  /** 為什麼現在不能打這位主公的這一格（可以打就回傳空字串） */
  R.whyNot = (p, map, k, now, season) => {
    const own = ((map && map.t) || {})[k]; if (!own || own.o === p.uid) return '';
    if (own.f === p.fac) return '不能攻擊同國的盟友';
    if (R.allied(map, own.f, p.fac)) return `和${R.FAC_NAME[own.f]}結盟中，不能動手`;
    if (R.curfew(now)) return '宵禁中（00:00～07:00），不能攻打其他主公';
    const h = R.homeOf(map, own.o);
    if (h && h.np > now) return `${own.a} 還在新手保護期（到 ${R.dm(h.np)}）`;
    if (own.h) {
      if ((p.bld || {}).palace < R.RAID_PALACE) return `主城府 Lv${R.RAID_PALACE} 開放劫掠`;
      if (own.rs > now) return `${own.a} 剛被劫掠過，保護到 ${hm(own.rs)}`;
      if (R.raidsOut(p, now) >= R.RAID_OUT) return `今天已經劫掠 ${R.RAID_OUT} 次了，明天再來`;
      if (!R.raidReach(p, map).has(k)) return `太遠了。先把領地推進到對方主城 ${R.RAID_REACH} 格以內`;
    }
    return '';
  };
  R.dm = t => { const d = tw(t); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${hm(t)}`; };

  /* ================= 建築 ================= */
  R.BLD = {
    palace: { name: '主城府' }, farm: { name: '農田', res: '糧' }, lumber: { name: '伐木場', res: '木' },
    mine: { name: '礦場', res: '鐵' }, quarry: { name: '採石場', res: '石' }, store: { name: '倉庫' },
    barracks: { name: '兵營' }, drill: { name: '校場', max: 5 }, wall: { name: '城牆' },
    strat: { name: '軍機處' }, relay: { name: '驛站' }, spy: { name: '密探所' }
  };
  /* ================= 內政官 =================
   * 沒編在部隊裡的武將可以派去管一棟建築，政治越高效果越好。p.of＝{ 建築 id: 武將 id } */
  R.OF_PALACE = 5;
  R.POL = { guanyu: 62, zhugeliang: 95, liubei: 90, caocao: 94, simayi: 88, sunquan: 88, zhouyu: 82, lubu: 10, zhangliao: 48, zhaoyun: 60, ganning: 30, diaochan: 72, xiahoudun: 64, zhangfei: 22, taishici: 50, huangzhong: 52, yuejin: 40, liaohua: 58, lingtong: 36, zhangjiao: 70, yujin: 54, zhoucang: 20, dingfeng: 50, huaxiong: 18, sunce: 72, machao: 30, guojia: 84, dianwei: 20, xuchu: 18, weiyan: 40, jiangwei: 66, luxun: 86, lumeng: 70, dongzhuo: 30, xuhuang: 48, pangde: 36, madai: 44, guanping: 52, huanggai: 56, chengpu: 66, yanliang: 30, sunshangxiang: 60, caoren: 60, zhanghe: 58, huangyueying: 80, yuanshao: 80, huatuo: 70, wenchou: 28, guanxing: 50, zhoutai: 40, xiahouyuan: 36, zhenji: 74, pangtong: 86, xushu: 80, lusu: 94, xiaoqiao: 68 };
  /** 每棟建築派人管的好處：k＝政治 100 的時候加多少 */
  R.OF = {
    palace: { k: 0.25, t: x => `蓋房子快 ${x}%` }, farm: { k: 0.8, t: x => `農田產量 +${x}%` }, lumber: { k: 0.8, t: x => `伐木場產量 +${x}%` }, mine: { k: 0.8, t: x => `礦場產量 +${x}%` }, quarry: { k: 0.8, t: x => `採石場產量 +${x}%` },
    store: { k: 0.3, t: x => `倉庫容量、保護量 +${x}%` }, barracks: { k: 0.3, t: x => `補兵花費 -${x}%` }, drill: { k: 0.4, t: x => `出征武將經驗 +${x}%` }, wall: { k: 0.6, t: x => `主城守軍的城牆加成 +${x}%` }, strat: { k: 0.35, t: x => `錦囊寫得快 ${x}%` }, relay: { k: 0.18, t: x => `行軍快 ${x}%` }, spy: { k: 0.1, t: x => `用計成功率 +${x}%` }
  };
  /** 一位武將的政治：本身的底子，加上等級和突破 */
  R.polOf = (p, id) => { const g = (p.gens || {})[id]; return g ? Math.min(120, (R.POL[id] || 30) + Math.floor(R.genLv(g.exp) / 5) + (g.up || 0) * 2) : 0; };
  /** 這棟建築的內政官加成（0 表示沒有派人） */
  R.ofc = (p, b) => { const id = (p.of || {})[b]; return id ? R.OF[b].k * R.polOf(p, id) / 100 : 0; };
  R.PAL_MAX = 25;               // 主城府 21～25 級：其他建築還是最高 20 級，多的是土地、統御
  R.bldMax = (p, id) => id === 'palace' ? R.PAL_MAX : Math.min(R.BLD[id].max || 20, p.bld.palace);
  /* 花費、時間、倉庫上限都用表格寫死（第幾格＝現在幾級）。test/rules.test.js 會檢查：每一棟、每一級，跟主城府同級的倉庫一定裝得下。
   * 數字是照「那個階段大概一小時產多少」排的：主城府 5 級升 6 級約半小時產量，10 級約 4 小時，14 級約 9 小時，19 級約一天 */
  const CO = R.CO = [0, 400, 1200, 3000, 7500, 18000, 36000, 65000, 110000, 170000, 260000, 380000, 540000, 750000, 1000000, 1350000, 1800000, 2400000, 3100000, 4000000, 4500000, 4900000, 5300000, 5700000, 6100000];
  /* 主城府升級要幾秒（賽季倍速 20 的時候的真實時間）：前五級十幾分鐘，10 級半天，15 級三天，20 級兩個多禮拜 */
  const BT = R.BT = [3, 8, 45, 180, 480, 1200, 2700, 5400, 9000, 14400, 21600, 30600, 43200, 57600, 79200, 108000, 144000, 194400, 259200, 345600, 388800, 432000, 475200, 518400, 561600];
  R.CAPS = [6000, 20000, 40000, 75000, 120000, 180000, 250000, 340000, 450000, 580000, 740000, 930000, 1150000, 1400000, 1700000, 2100000, 2600000, 3300000, 4200000, 5200000, 6200000];
  /* 每棟建築吃的東西不一樣：[糧, 木, 鐵, 石] */
  const CK = { palace: [.9, 1, .8, .8], farm: [.3, .6, .3, .4], lumber: [.4, .35, .4, .45], mine: [.4, .6, .25, .4], quarry: [.4, .55, .45, .25], store: [.3, .6, .3, .6], barracks: [.5, .5, .6, .3], drill: [.5, .5, .6, .4], wall: [.3, .4, .4, .7], strat: [.45, .6, .35, .35], relay: [.5, .6, .3, .35], spy: [.4, .5, .5, .3] };
  const nice = x => { if (x < 100) return Math.round(x / 10) * 10; const k = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / k) * k; };
  R.bldCost = (id, lv) => { const n = CO[Math.min(lv, id === 'palace' ? 24 : 19)] || (id === 'palace' ? 0 : 300), k = CK[id] || CK.farm; return { 糧: nice(n * k[0]), 木: nice(n * k[1]), 鐵: nice(n * k[2]), 石: nice(n * k[3]) }; };
  /** 升級需要的「遊戲秒數」（真實時間 = 遊戲秒數 ÷ 賽季倍速） */
  R.bldSec = (id, lv, p, now) => Math.round(BT[Math.min(lv, id === 'palace' ? 24 : 19)] * 20 * (id === 'palace' ? 1 : .6) * (p ? (1 - R.ofc(p, 'palace')) * (1 - R.po(p, 'bl')) : 1) * R.tr(now, 'build'));
  R.cap = p => Math.round(R.CAPS[clamp(p.bld.store, 0, 20)] * (1 + R.ofc(p, 'store')));
  /** 倉庫要幾級才裝得下這個花費（0＝現在就裝得下，21＝再高也裝不下，測試會保證不會發生） */
  R.storeFor = (p, cost) => { const mx = Math.max(...RES.map(r => cost[r] || 0)); if (mx <= R.cap(p)) return 0; for (let l = 0; l <= 20; l++) if (R.CAPS[l] >= mx) return l; return 21; };
  R.troopCap = p => Math.round((2000 + p.bld.barracks * 1000) * (1 + R.po(p, 'tc')) / 10) * 10;
  R.nx = () => 0; R.troopCapG = p => R.troopCap(p); R.squadCap = (p, i) => R.troopCap(p) * p.squads[i].g.filter(Boolean).length; R.drSkills = () => null; R.drKill = () => 0;      // 養兵：真的內容在 drill.js
  R.squadSlots = p => clamp(p.bld.drill, 1, 5);
  /* 一個人最多佔幾塊地，看主城府等級。地圖有 2,441 塊能走的地，原本照 25 個人算；實際上只有 10～15 個人在玩，
   * 一國四、五個人把上限佔滿也只從首都往外 8～10 步，三國碰不到一起（魏吳隔 26 步、蜀國離兩邊都 50 步），所以加倍。
   * 人變多的話把 LAND_K 調回來就好（1＝25 人左右） */
  R.LAND_K = 2;
  R.landMax = p => { const l = Math.min(20, p.bld.palace); return Math.round((3 + l * 2.2 + l * l * .34) * R.LAND_K) + Math.max(0, p.bld.palace - 20) * 8; };      // 1 級 11 塊、5 級 45、8 級 85、10 級 118、14 級 201、20 級 366
  /** 佔了幾塊地（城池不算在上限裡） */
  R.landN = p => (p.land || []).filter(k => !R.tile(...R.unkey(k)).city).length;
  /* 換地：地佔滿了還是可以打別國的地。打贏的那塊變成自己的，同時放掉自己後面最低級的一塊，總數不變。
   * 只能打別國的（空地不行），一天最多 SWAP_DAY 塊；對方剩不到 SWAP_KEEP 塊就不能用換的打他，免得弱的人被清光 */
  R.SWAP_DAY = 10; R.SWAP_KEEP = 20;
  R.swapLeft = (p, now) => Math.max(0, R.SWAP_DAY - (p.sw && p.sw.d === R.day(now) ? p.sw.n : 0));
  /** 會放掉哪一塊：等級最低的；一樣低的話，先放沒有貼著別國的（不然那邊就打不過去了），再挑離剛打下那塊（k）最遠的。
   * 有部隊駐守的不放；主城旁邊那一圈，還有村落、古戰場這種特別的地，最後才放 */
  R.swapOut = (p, k, map) => {
    const at = R.unkey(k), m = (map && map.t) || {}, busy = new Set(p.squads.filter(s => s.st === 'gar').map(s => s.at)); let best = null, bs = null;
    for (const x of p.land || []) { if (x === k || busy.has(x)) continue; const c = R.unkey(x), t = R.tile(...c); if (t.city) continue; const v = [(t.poi ? 2 : 0) + (p.home && R.hd(p.home, c) < 2 ? 1 : 0), t.lv, R.nbrs(...c).some(n => { const o = m[R.key(...n)]; return o && o.f !== p.fac && R.key(...n) !== k; }) ? 1 : 0, -R.hd(at, c)], i = bs ? v.findIndex((y, j) => y !== bs[j]) : 0; if (!bs || (i >= 0 && v[i] < bs[i])) { best = x; bs = v; } }
    return best;
  };
  /** 地佔滿的人能不能打這一格（可以就回傳空字串）。own：這一格現在的主人，n：他有幾塊地 */
  R.fullWhy = (p, own, n, now) => !own ? `土地已達上限 ${R.landMax(p)} 格。滿了只能打別國的地來換，或先升級主城府` : R.swapLeft(p, now) < 1 ? `今天已經換了 ${R.SWAP_DAY} 塊地，明天再換，或先升級主城府` : n < R.SWAP_KEEP ? `${own.a} 剩不到 ${R.SWAP_KEEP} 塊地，不能用換的打他` : '';
  /** 地圖上這個人有幾塊地（城池、主城不算） */
  R.landOn = (map, uid) => { let n = 0; const t = (map && map.t) || {}; for (const k in t) if (t[k].o === uid && !t[k].h && !R.tile(...R.unkey(k)).city) n++; return n; };
  R.QUEUE = 2;
  /* 一層一層打開，新手才不會一次看到太多東西 */
  R.FORGE_PALACE = 4;           // 鍛造坊、戰功商店
  R.opn = (p, k) => !!(p.opn && p.opn[k]);     // 管理員在後台直接幫他開的功能：day、auc、arena、boss、asura
  R.dayOpen = p => R.opn(p, 'day') || R.trialTop(p) >= 3 || p.bld.palace >= 6;     // 每日戰局：通過試煉第 3 關，或主城府 Lv6

  /* ================= 糧草 ================= */
  R.UPKEEP = 0.01;      // 每 1 兵每小時吃 0.01 糧（遊戲時間；賽季倍速 20 的話，10,000 兵實際上一小時吃 2,000）
  R.MARCH_GRAIN = 0.05; // 出征：每 1 兵每走 1 格（從主城算）吃 0.05 糧
  R.REFILL = { 糧: 0.5, 木: 0.3 }; // 補 1 兵的花費
  R.STARVE = 0.7;       // 斷糧時戰力只剩 70%
  /** 全部的兵：各隊的，加上留在兵營裡的（p.brk：把武將換下來，他的兵就回到兵營，照樣要吃糧） */
  R.troopsOf = p => p.squads.reduce((a, s) => a + s.tr.reduce((x, y) => x + y, 0), 0) + (p.brk || 0);
  R.upkeep = p => R.troopsOf(p) * R.UPKEEP + p.squads.reduce((a, s) => a + (s.st === 'gar' && s.amb ? s.tr.reduce((x, y) => x + y, 0) * R.UPKEEP * (R.AMB_UPKEEP - 1) : 0), 0);
  /** 每小時產量（還沒扣軍糧） */
  R.BLD_PROD = 200;     // 農田、伐木場、礦場、採石場：每一級每小時多產多少（遊戲時間）
  R.po = () => 0; R.npUse = () => {};      // 國策的效果，真的內容在 policy.js
  R.prod = p => {
    const o = { 糧: 200, 木: 200, 鐵: 200, 石: 200 };
    for (const id of ['farm', 'lumber', 'mine', 'quarry']) o[R.BLD[id].res] += Math.round(p.bld[id] * R.BLD_PROD * (1 + R.ofc(p, id)));
    for (const k of p.land || []) { if (p.fi && p.fi[k]) continue; const tp = R.tileProd(R.tile(...R.unkey(k))); if (tp.all) for (const r of RES) o[r] += tp.n; else o[tp.res] += tp.n; }
    const po = R.po(p, 'pr'); if (po) for (const r of RES) o[r] = Math.round(o[r] * (1 + po));      // 國策「屯田」
    return o;
  };
  R.rates = p => { const o = R.prod(p); o.糧 -= R.upkeep(p); return o; };
  R.dblAt = () => null; R.dblEdges = () => [];      // 限時雙倍資源，真的內容在 fun.js
  /** 某一刻的淨產量：雙倍時段裡產的加倍，軍糧照吃 */
  R.ratesAt = (p, t) => { const o = R.rates(p); if (R.dblAt(t)) { const x = R.prod(p); for (const k of RES) o[k] += x[k]; } return o; };

  /** 舊版角色補上新系統的欄位 */
  R.migrate = p => {
    p.tac = p.tac || {}; if (p.tp == null) p.tp = 80;
    p.forms = p.forms || ['fangyuan', 'fengshi']; p.trial = p.trial || { s: {} }; p.rev = p.rev || 0;
    for (const id in p.gens) { const g = p.gens[id]; if (!g.t) g.t = [null, null]; if (!g.pt) g.pt = [0, 0, 0, 0]; if (!g.il) g.il = 1; }
    p.squads.forEach(s => { if (s.fm === undefined) s.fm = 'fangyuan'; });
    if (!p.gear) { p.gear = {}; p.gn = 0; p.xt = 30; p.bp = 10; for (const b of ['c2', 'c8', 'c14', 'c20', 'c3']) R.addGear(p, b); }      // 兵器庫開張：送幾件入門的
    p.v = R.VERSION; return p;
  };

  /** 把玩家狀態推進到 now：資源產出、軍糧消耗、建築完工、部隊回城 */
  R.settle = (p, now, speed) => {
    speed = speed || 1;
    if ((p.v || 1) < R.VERSION) R.migrate(p);
    p.queue = p.queue || [];
    const finish = t => { for (let i = p.queue.length - 1; i >= 0; i--) { const q = p.queue[i]; if (q.end <= t) { p.bld[q.id] = q.to; p.queue.splice(i, 1); (p.done = p.done || []).push({ id: q.id, to: q.to, t: q.end }); } } };
    if (!p.last || now <= p.last) { p.last = Math.max(p.last || 0, now); finish(p.last); return p; }
    let t = p.last;
    const cool = x => { for (const k in p.fi || {}) if (p.fi[k] <= x || !(p.land || []).includes(k)) delete p.fi[k]; };    // 火滅了
    cool(t);
    while (t < now) {
      const nx = p.queue.map(q => q.end).concat(Object.values(p.fi || {}), R.dblEdges(t, now)).filter(x => x > t && x <= now).sort((a, b) => a - b)[0] || now;
      const h = (nx - t) / HOUR * speed, cap = R.cap(p), rt = R.ratesAt(p, t);
      for (const k of RES) {
        const v = p.res[k], d = rt[k] * h;
        p.res[k] = d >= 0 ? (v >= cap ? v : Math.min(cap, v + d)) : Math.max(0, v + d);
      }
      t = nx;
      finish(t); cool(t);
    }
    if (R.plotGrow) R.plotGrow(p, now);
    p.done = (p.done || []).slice(-6);
    for (const s of p.squads) if (s.st === 'out' && s.ok && s.back && s.back <= now) { s.st = 'home'; s.m = null; s.back = 0; s.ok = false; }
    // 駐守的地已經不是自己的（例如還在路上時就被搶走）：自動撤回
    for (const s of p.squads) if (s.st === 'gar' && !(p.land || []).includes(s.at)) R.sendHome(p, s, now, 60e3);
    p.starve = p.res.糧 <= 0 && R.rates(p).糧 < 0;
    p.last = now;
    return p;
  };

  /* ================= 武將 ================= */
  // st：武力、智力、統率、速度
  R.GEN = {
    guanyu: { n: '關羽', s: 5, f: 'shu', tp: 'cav', st: [98, 75, 95, 82] },
    zhugeliang: { n: '諸葛亮', s: 5, f: 'shu', tp: 'arc', st: [38, 100, 96, 74] },
    liubei: { n: '劉備', s: 5, f: 'shu', tp: 'inf', st: [73, 78, 88, 72] },
    caocao: { n: '曹操', s: 5, f: 'wei', tp: 'cav', st: [72, 91, 99, 70] },
    simayi: { n: '司馬懿', s: 5, f: 'wei', tp: 'inf', st: [62, 98, 93, 60] },
    sunquan: { n: '孫權', s: 5, f: 'wu', tp: 'arc', st: [76, 80, 92, 78] },
    zhouyu: { n: '周瑜', s: 5, f: 'wu', tp: 'arc', st: [71, 97, 92, 85] },
    lubu: { n: '呂布', s: 5, f: 'qun', tp: 'cav', st: [100, 26, 80, 95] },
    zhangliao: { n: '張遼', s: 4, f: 'wei', tp: 'cav', st: [92, 70, 90, 80] },
    zhaoyun: { n: '趙雲', s: 4, f: 'shu', tp: 'cav', st: [94, 72, 86, 88] },
    ganning: { n: '甘寧', s: 4, f: 'wu', tp: 'inf', st: [91, 62, 82, 86] },
    diaochan: { n: '貂蟬', s: 4, f: 'qun', tp: 'arc', st: [26, 86, 70, 90] },
    xiahoudun: { n: '夏侯惇', s: 4, f: 'wei', tp: 'cav', st: [90, 58, 88, 72] },
    zhangfei: { n: '張飛', s: 4, f: 'shu', tp: 'inf', st: [97, 40, 84, 76] },
    taishici: { n: '太史慈', s: 4, f: 'wu', tp: 'arc', st: [90, 66, 84, 80] },
    huangzhong: { n: '黃忠', s: 4, f: 'shu', tp: 'arc', st: [93, 60, 82, 64] },
    yuejin: { n: '樂進', s: 3, f: 'wei', tp: 'inf', st: [80, 50, 74, 66] },
    liaohua: { n: '廖化', s: 3, f: 'shu', tp: 'inf', st: [74, 62, 72, 64] },
    lingtong: { n: '凌統', s: 3, f: 'wu', tp: 'inf', st: [82, 52, 70, 78] },
    zhangjiao: { n: '張角', s: 3, f: 'qun', tp: 'arc', st: [40, 84, 68, 62] },
    yujin: { n: '于禁', s: 3, f: 'wei', tp: 'inf', st: [76, 64, 80, 58] },
    zhoucang: { n: '周倉', s: 3, f: 'shu', tp: 'inf', st: [81, 38, 66, 70] },
    dingfeng: { n: '丁奉', s: 3, f: 'wu', tp: 'arc', st: [78, 66, 76, 68] },
    huaxiong: { n: '華雄', s: 3, f: 'qun', tp: 'cav', st: [86, 30, 70, 72] },
    sunce: { n: '孫策', s: 5, f: 'wu', tp: 'cav', st: [95, 70, 92, 90] },
    machao: { n: '馬超', s: 5, f: 'shu', tp: 'cav', st: [97, 44, 86, 92] },
    guojia: { n: '郭嘉', s: 5, f: 'wei', tp: 'arc', st: [18, 98, 80, 74] },
    dianwei: { n: '典韋', s: 4, f: 'wei', tp: 'inf', st: [95, 35, 80, 62] },
    xuchu: { n: '許褚', s: 4, f: 'wei', tp: 'inf', st: [96, 30, 78, 64] },
    weiyan: { n: '魏延', s: 4, f: 'shu', tp: 'inf', st: [92, 64, 84, 76] },
    jiangwei: { n: '姜維', s: 4, f: 'shu', tp: 'cav', st: [88, 88, 90, 80] },
    luxun: { n: '陸遜', s: 4, f: 'wu', tp: 'arc', st: [64, 95, 90, 78] },
    lumeng: { n: '呂蒙', s: 4, f: 'wu', tp: 'inf', st: [84, 86, 88, 74] },
    dongzhuo: { n: '董卓', s: 4, f: 'qun', tp: 'cav', st: [86, 70, 82, 58] },
    xuhuang: { n: '徐晃', s: 3, f: 'wei', tp: 'inf', st: [84, 58, 80, 66] },
    pangde: { n: '龐德', s: 3, f: 'wei', tp: 'cav', st: [87, 50, 74, 72] },
    madai: { n: '馬岱', s: 3, f: 'shu', tp: 'cav', st: [80, 60, 72, 78] },
    guanping: { n: '關平', s: 3, f: 'shu', tp: 'inf', st: [82, 62, 74, 70] },
    huanggai: { n: '黃蓋', s: 3, f: 'wu', tp: 'inf', st: [80, 68, 76, 60] },
    chengpu: { n: '程普', s: 3, f: 'wu', tp: 'cav', st: [78, 70, 82, 64] },
    yanliang: { n: '顏良', s: 3, f: 'qun', tp: 'cav', st: [90, 40, 74, 70] },
    sunshangxiang: { n: '孫尚香', s: 5, f: 'wu', tp: 'arc', st: [86, 72, 78, 94] },
    caoren: { n: '曹仁', s: 4, f: 'wei', tp: 'inf', st: [84, 62, 94, 58] },
    zhanghe: { n: '張郃', s: 4, f: 'wei', tp: 'cav', st: [89, 72, 86, 84] },
    huangyueying: { n: '黃月英', s: 4, f: 'shu', tp: 'arc', st: [52, 90, 76, 70] },
    yuanshao: { n: '袁紹', s: 4, f: 'qun', tp: 'arc', st: [72, 74, 86, 62] },
    huatuo: { n: '華佗', s: 4, f: 'qun', tp: 'arc', st: [20, 92, 72, 66] },
    wenchou: { n: '文醜', s: 3, f: 'qun', tp: 'cav', st: [89, 36, 72, 74] },
    guanxing: { n: '關興', s: 3, f: 'shu', tp: 'cav', st: [82, 60, 72, 74] },
    zhoutai: { n: '周泰', s: 3, f: 'wu', tp: 'inf', st: [84, 44, 82, 62] },
    xiahouyuan: { n: '夏侯淵', s: 4, f: 'wei', tp: 'arc', st: [90, 46, 76, 97] },
    zhenji: { n: '甄姬', s: 5, f: 'wei', tp: 'arc', st: [26, 95, 78, 84] },
    pangtong: { n: '龐統', s: 5, f: 'shu', tp: 'arc', st: [36, 97, 80, 72] },
    xushu: { n: '徐庶', s: 4, f: 'shu', tp: 'inf', st: [78, 87, 80, 76] },
    lusu: { n: '魯肅', s: 4, f: 'wu', tp: 'inf', st: [54, 88, 90, 62] },
    xiaoqiao: { n: '小喬', s: 5, f: 'wu', tp: 'arc', st: [28, 93, 74, 92] }
  };
  R.BONDS = [
    { name: '桃園結義', need: ['liubei', 'guanyu', 'zhangfei'], all: 0.1 },
    { name: '三顧茅廬', need: ['liubei', 'zhugeliang'], int: 0.12 },
    { name: '五子良將', need: ['zhangliao', 'yujin', 'yuejin'], def: 0.1 },
    { name: '魏之霸業', need: ['caocao', 'simayi'], dmg: 0.08 },
    { name: '江東君臣', need: ['sunquan', 'zhouyu'], spd: 10 },
    { name: '江東雙璧', need: ['sunce', 'zhouyu'], dmg: 0.1 },
    { name: '虎衛', need: ['dianwei', 'xuchu'], def: 0.12 },
    { name: '江東都督', need: ['luxun', 'lumeng'], int: 0.12 },
    { name: '臥龍傳人', need: ['zhugeliang', 'jiangwei'], int: 0.1 },
    { name: '父子', need: ['guanyu', 'guanping'], all: 0.08 },
    { name: '孫劉聯姻', need: ['liubei', 'sunshangxiang'], spd: 10 },
    { name: '河北雙雄', need: ['yanliang', 'wenchou'], dmg: 0.1 },
    { name: '臥龍伉儷', need: ['zhugeliang', 'huangyueying'], int: 0.12 },
    { name: '虎子', need: ['guanping', 'guanxing'], all: 0.06 },
    { name: '孫氏', need: ['sunce', 'sunquan', 'sunshangxiang'], all: 0.1 },
    { name: '西涼鐵騎', need: ['machao', 'madai', 'pangde'], dmg: 0.1 },
    { name: '四世三公', need: ['yuanshao', 'yanliang', 'wenchou'], def: 0.08 },
    { name: '連環計', need: ['diaochan', 'lubu', 'dongzhuo'], dmg: 0.08 },
    { name: '長沙雙將', need: ['huangzhong', 'weiyan'], dmg: 0.08 },
    { name: '忠肝義膽', need: ['guanyu', 'zhoucang'], def: 0.08 },
    { name: '曹氏宗親', need: ['caocao', 'caoren', 'xiahoudun'], def: 0.1 },
    { name: '冰釋前嫌', need: ['ganning', 'lingtong'], spd: 10 },
    { name: '巾幗英雄', need: ['sunshangxiang', 'huangyueying', 'diaochan'], int: 0.12 },
    { name: '漢室餘暉', need: ['jiangwei', 'liaohua'], def: 0.08 },
    { name: '江表虎臣', need: ['chengpu', 'huanggai', 'zhoutai'], def: 0.1 },
    { name: '臥龍鳳雛', need: ['zhugeliang', 'pangtong'], int: 0.12 },
    { name: '琴瑟和鳴', need: ['zhouyu', 'xiaoqiao'], all: 0.08 },
    { name: '走馬薦賢', need: ['liubei', 'xushu'], int: 0.1 },
    { name: '榻上定策', need: ['sunquan', 'lusu'], def: 0.1 },
    { name: '夏侯兄弟', need: ['xiahoudun', 'xiahouyuan'], dmg: 0.1 },
    { name: '洛神舊夢', need: ['caocao', 'zhenji'], int: 0.1 }
  ];
  /** 羈絆圖鑑：湊齊就領一次獎（五星每位 3 張招募令、四星 2、三星 1）。只能往後加，順序不能動 */
  R.BQ = R.BONDS.map((b, i) => ({ id: 'b_' + i, n: b.name, need: b.need.length, cur: p => b.need.filter(id => p.gens[id]).length, r: { tp: b.need.length * 10 } }));
  /* 統御值：一隊三位武將加起來不能超過上限，所以沒辦法三位五星隨便塞 */
  const COST = { guanyu: 7, lubu: 7, zhugeliang: 7, caocao: 7, simayi: 7, zhouyu: 7, liubei: 6, sunquan: 6, sunce: 6, machao: 6, guojia: 6, sunshangxiang: 6, zhenji: 6, pangtong: 7, xiaoqiao: 6, xiahouyuan: 5, xushu: 5, lusu: 5,
    zhangliao: 5, zhaoyun: 5, zhangfei: 5, luxun: 5, jiangwei: 5, dianwei: 5, lumeng: 5, xuchu: 5, huangzhong: 5, taishici: 5,
    liaohua: 2, zhoucang: 2, dingfeng: 2, madai: 2, guanping: 2, guanxing: 2, yuejin: 2 };
  const POL = { guanyu: 62, zhugeliang: 95, liubei: 90, caocao: 94, simayi: 88, sunquan: 88, zhouyu: 82, lubu: 10, zhangliao: 48, zhaoyun: 60, ganning: 30, diaochan: 72, xiahoudun: 64, zhangfei: 22, taishici: 50, huangzhong: 52,
    yuejin: 40, liaohua: 58, lingtong: 36, zhangjiao: 70, yujin: 54, zhoucang: 20, dingfeng: 50, huaxiong: 18, sunce: 72, machao: 30, guojia: 84, dianwei: 20, xuchu: 18, weiyan: 40, jiangwei: 66, luxun: 86, lumeng: 70, dongzhuo: 30,
    xuhuang: 48, pangde: 36, madai: 44, guanping: 52, huanggai: 56, chengpu: 66, yanliang: 30, sunshangxiang: 60, caoren: 60, zhanghe: 58, huangyueying: 80, yuanshao: 80, huatuo: 70, wenchou: 28, guanxing: 50, zhoutai: 40, xiahouyuan: 36, zhenji: 74, pangtong: 86, xushu: 80, lusu: 94, xiaoqiao: 68 };
  for (const id in R.GEN) { const g = R.GEN[id]; g.cost = COST[id] || (g.s === 4 ? 4 : 3); g.pol = POL[id] || 50; }
  /** 一隊的統御上限：主城府越高越能帶強將 */
  R.costMax = p => Math.min(20, 13 + Math.floor(p.bld.palace / 2)) + (p.bld.palace >= 22 ? 1 : 0) + (p.bld.palace >= 25 ? 1 : 0);
  R.costOf = g => g.reduce((a, id) => a + (id ? R.GEN[id].cost : 0), 0);
  /* 突破：重複抽到的武將變成將魂，用來突破，每階全屬性 +4% */
  R.UP_COST = [1, 1, 2, 2, 3, 12, 0, 0, 0, 0, 0];      // 第 6 個是升六星要的 12 個將魂；六星的突破用星晶，不用將魂（見 six.js）
  R.UP_MAX = 5; R.UP_K = 0.04; R.awakeAt = id => R.GEN[id].s > 3 ? 3 : 5;      // 突破到第幾階會覺醒（換一張立繪，不影響數值）：四星、五星第 3 階，三星要突破到頂
  R.soulsOf = g => (g.n || 1) - 1 - R.UP_COST.slice(0, g.up || 0).reduce((a, b) => a + b, 0);
  R.LV_MAX = 50;
  R.genLv = exp => Math.min(R.LV_MAX, 1 + Math.floor(Math.sqrt((exp || 0) / 40)));
  /** 每升 5 級得 10 點屬性點，自己分配 */
  R.ptsOf = lv => Math.floor(lv / 5) * 10;
  /** 戰法欄：第 2 格 Lv5 開、第 3 格 Lv15 開 */
  R.TAC_SLOT_LV = [5, 15];
  R.STARTER = { shu: ['zhangfei', 'liaohua', 'zhoucang'], wei: ['xiahoudun', 'yuejin', 'yujin'], wu: ['taishici', 'lingtong', 'dingfeng'] };
  R.TROOP_SPEED = { cav: 0.8, inf: 1.15, arc: 1 };
  R.TROOP_N = { cav: '騎兵', inf: '步兵', arc: '弓兵' };

  /** 戰力（顯示用）：兵力 × 屬性，再加上戰法等級 */
  R.power = (units, starve) => Math.round(units.reduce((a, u) => a + u.troops * (Math.max(u.atk, u.int) + Math.min(u.atk, u.int) * 0.3 + u.def + u.spd * 0.3) / 100 * (1 + (u.tac || []).reduce((x, t) => x + (t ? (R.TAC[t.id] && R.TAC[t.id].gear ? 0.03 : 0.04 + t.lv * 0.012) : 0), 0)), 0) * (starve ? R.STARVE : 1));

  R.bondFx = ids => {
    const o = { all: 0, int: 0, def: 0, dmg: 0, spd: 0, names: [] };
    for (const b of R.BONDS) if (b.need.every(n => ids.includes(n))) { for (const k of ['all', 'int', 'def', 'dmg', 'spd']) o[k] += b[k] || 0; o.names.push(b.name); }
    return o;
  };
  /** 做出一個戰鬥單位。o：{ lv, up, pt:[武,智,統,速], tac:[[id, lv]…], il 自帶戰法等級, troops, max, bond, k 屬性倍率, gear 兵器加成, tro 討伐戰利品的加成 } */
  /** 星級的差別：武力、智力、統率的底子，和每一級長多少。五星底子高、越養差越多；速度不乘，不然五星永遠先出手 */
  R.STAR_K = { 6: 1.3, 5: 1.1, 4: 1, 3: 0.94 }; R.STAR_G = { 6: 0.02, 5: 0.015, 4: 0.012, 3: 0.01 }; R.UP6_K = 0.05;
  const NOTRO = { atk: 0, int: 0, def: 0, spd: 0 }, tro = p => R.bzBuff ? R.bzBuff(p) : NOTRO;
  R.mkUnit = (id, o, slot) => {
    const G = R.GEN[id], bf = o.bond || { all: 0, int: 0, def: 0, dmg: 0, spd: 0 }, pt = o.pt || [0, 0, 0, 0], lv = o.lv || 1, up = o.up || 0, six = up >= 6, sk = R.STAR_K[six ? 6 : G.s], m = (1 + (lv - 1) * R.STAR_G[six ? 6 : G.s] + Math.min(up, R.UP_MAX) * R.UP_K + (six ? (up - 6) * R.UP6_K : 0) + bf.all) * (o.k || 1) * sk, E = o.gear, gs = E ? E.st : [0, 0, 0, 0], tb = o.tro || NOTRO;
    const U = { id, name: G.n, tp: G.tp, troops: o.troops, max: o.max || o.troops, atk: G.st[0] * (m + tb.atk) + pt[0] + gs[0], int: G.st[1] * (m + bf.int + tb.int) + pt[1] + gs[1], def: G.st[2] * (m + bf.def + tb.def) + pt[2] + gs[2], spd: G.st[3] * (1 + (m / sk - 1) * 0.5 + tb.spd) + pt[3] * 0.6 + bf.spd + gs[3] * 0.6,
      dmg: bf.dmg, lv, slot, tac: [{ id: 'g_' + id, lv: o.il || 1 }].concat((o.tac || []).filter(t => t && t[0]).map(t => ({ id: t[0], lv: t[1] })), six ? [{ id: 'tm_' + id, lv: R.S6_TL(up) }] : [], (E ? E.tac : []).map(t => ({ id: t[0], lv: t[1] }))) };
    if (E && Object.keys(E.m).length) U.gm = E.m; if (o.sk) U.aw = o.sk; else if (six) U.aw = 6; else if (up >= R.awakeAt(id)) U.aw = 1;
    return U;
  };
  /** 把玩家的一隊轉成戰鬥單位。full＝當作滿兵（試煉、模擬用） */
  R.squadUnits = (p, i, full) => {
    const s = p.squads[i], ids = s.g.filter(Boolean), bond = R.bondFx(ids), tb = tro(p), dm = R.po(p, 'dm'), tk = R.po(p, 'tk');
    return s.g.map((id, j) => {
      if (!id) return null;
      const g = p.gens[id] || {}, lv = R.genLv(g.exp), cap = R.troopCapG(p, id), tr = R.drSkills(p, id);
      const U = R.mkUnit(id, { lv, up: g.up, sk: g.sk, pt: g.pt, il: g.il, tac: (g.t || []).map((t, k) => t && lv >= R.TAC_SLOT_LV[k] ? [t, (p.tac || {})[t] || 1] : null), troops: full ? cap : s.tr[j], max: cap, bond, gear: R.gearOf(p, id), tro: tb }, j); U.dmg += dm; if (tr) U.tr = tr; if (tk) U.grd = (U.grd || 0) - tk; return U;      // 國策「銳兵」「精甲」
    }).filter(Boolean);
  };

  /* ================= 守軍 =================
   * 每塊地的守軍都有自己的打法（兵種、陣形、戰法），看到之後換一隊去剋他，比硬打省很多兵 */
  R.NPC = {
    dao: { n: '刀盾營', tp: ['inf', 'inf', 'arc'], form: 'fangyuan', tac: ['huchi', 'gushou', 'ganglie'], tip: '很硬，會嘲諷和反擊。用計策傷害、持續傷害磨掉' },
    gong: { n: '弓弩營', tp: ['arc', 'arc', 'inf'], form: 'yanxing', tac: ['lianzhu', 'wanjian', 'baibu'], tip: '箭雨很痛但很脆。騎兵衝過去、雨天去打' },
    qi: { n: '遊騎', tp: ['cav', 'cav', 'cav'], form: 'fengshi', tac: ['tuji', 'chongzhen', 'yiqidangqian'], tip: '前兩回合爆發高。步兵撐住就贏，山地對牠們不利' },
    yao: { n: '黃巾妖道', tp: ['arc', 'inf', 'arc'], form: 'heyi', tac: ['luolei', 'huoji', 'fanjian'], tip: '全是計策傷害。帶高智力或洞察的武將' },
    man: { n: '山越蠻兵', tp: ['inf', 'cav', 'inf'], form: 'yulin', tac: ['paoxiao', 'duanliang', 'sizhan'], tip: '專門打士氣，殘血更兇。帶加士氣的指揮戰法' },
    du: { n: '毒蠱營', tp: ['arc', 'arc', 'arc'], form: 'changshe', tac: ['dujian', 'liannu', 'guagu'], tip: '中毒會讓治療減半。速戰速決' }
  };
  const NPC_BY = { 平原: ['qi', 'dao', 'gong'], 農田: ['dao', 'gong', 'yao'], 森林: ['gong', 'du', 'man'], 丘陵: ['dao', 'man', 'gong'], 山地: ['man', 'dao', 'du'], 河岸: ['yao', 'gong', 'qi'] };
  /** 城池守將：真的武將帶自己的戰法 */
  R.CITY_GUARD = {
    洛陽: { g: ['lubu', 'diaochan', 'dongzhuo'], form: 'fengshi', tac: [['yiqidangqian', 'baibu'], ['fanjian', 'meiren'], ['fencheng', 'sizhan']] },
    許昌: { g: ['caocao', 'xuchu', 'guojia'], form: 'fangyuan', tac: [['wangmei', 'danshi'], ['huchi', 'ganglie'], ['fanjian', 'yiji']] },
    鄴城: { g: ['yuanshao', 'yanliang', 'wenchou'], form: 'heyi', tac: [['wanjian', 'guwu'], ['tuji', 'xushi'], ['chongzhen', 'sizhan']] },
    長安: { g: ['simayi', 'zhanghe', 'xuhuang'], form: 'changshe', tac: [['yinren', 'fanjian'], ['tuji', 'xushi'], ['duanliang', 'gushou']] },
    成都: { g: ['zhugeliang', 'zhaoyun', 'huangzhong'], form: 'heyi', tac: [['jiedongfeng', 'huoji'], ['longdan', 'tuji'], ['laodang', 'lianzhu']] },
    襄陽: { g: ['guanyu', 'guanping', 'zhoucang'], form: 'yulin', tac: [['shuiyan', 'xushi'], ['tuji', 'guwu'], ['gushou', 'dujian']] },
    建業: { g: ['sunquan', 'zhouyu', 'taishici'], form: 'yanxing', tac: [['zhiheng', 'guwu'], ['huoji', 'fencheng'], ['lianzhu', 'baibu']] },
    虎牢關: { g: ['huaxiong', 'dongzhuo', 'pangde'], form: 'fengshi', tac: [['tuji'], ['fencheng'], ['sizhan']] },
    漢中: { g: ['weiyan', 'jiangwei', 'liaohua'], form: 'changshe', tac: [['chencang'], ['danshi'], ['guwu']] },
    宛城: { g: ['zhanghe', 'yujin', 'yuejin'], form: 'yulin', tac: [['xushi'], ['gushou'], ['tuji']] },
    濮陽: { g: ['zhangliao', 'yuejin', 'xuhuang'], form: 'fengshi', tac: [['weifeng'], ['tuji'], ['duanliang']] },
    下邳: { g: ['caoren', 'chengpu', 'yujin'], form: 'fangyuan', tac: [['tiebi', 'weifeng'], ['gushou', 'guwu'], ['ganglie', 'xiejia']] },
    江陵: { g: ['lumeng', 'lingtong', 'huanggai'], form: 'yanxing', tac: [['guamu'], ['xiejia'], ['dujian']] },
    柴桑: { g: ['luxun', 'huanggai', 'dingfeng'], form: 'heyi', tac: [['huoji'], ['fencheng'], ['lianzhu']] },
    天水: { g: ['machao', 'madai', 'pangde'], form: 'fengshi', tac: [['chongzhen'], ['tuji'], ['sizhan']] },
    北平: { g: ['zhangjiao', 'wenchou', 'zhoucang'], form: 'heyi', tac: [['luolei'], ['tuji'], ['gushou']] },
    吳郡: { g: ['ganning', 'zhoutai', 'lingtong'], form: 'changshe', tac: [['jieying'], ['ganglie'], ['tuji']] },
    晉陽: { g: ['xuhuang', 'zhangliao', 'yujin'], form: 'changshe', tac: [['duanliang', 'tiebi'], ['weifeng', 'tuji'], ['gushou', 'xiejia']] },
    壽春: { g: ['xiahoudun', 'yuejin', 'caoren'], form: 'fangyuan', tac: [['ganglie', 'sizhan'], ['tuji', 'xushi'], ['tiebi', 'gushou']] },
    江州: { g: ['zhangfei', 'weiyan', 'huangzhong'], form: 'fengshi', tac: [['paoxiao', 'tuji'], ['chencang', 'jieying'], ['laodang', 'wanjian']] },
    薊城: { g: ['zhaoyun', 'yanliang', 'wenchou'], form: 'yanxing', tac: [['longdan', 'yiqidangqian'], ['tuji', 'guwu'], ['chongzhen', 'sizhan']] },
    長沙: { g: ['huangzhong', 'weiyan', 'taishici'], form: 'yanxing', tac: [['baibu', 'laodang'], ['chencang', 'xushi'], ['lianzhu', 'liannu']] },
    潼關: { g: ['machao', 'pangde', 'xuchu'], form: 'fengshi', tac: [['chongzhen'], ['sizhan'], ['huchi']] },
    武關: { g: ['xuhuang', 'yujin', 'huaxiong'], form: 'changshe', tac: [['duanliang'], ['gushou'], ['tuji']] },
    劍閣: { g: ['jiangwei', 'zhoucang', 'liaohua'], form: 'fangyuan', tac: [['danshi'], ['tiebi'], ['guwu']] },
    安定: { g: ['madai', 'pangde', 'huaxiong'], form: 'fengshi', tac: [['tuji'], ['sizhan'], ['xushi']] },
    武威: { g: ['machao', 'madai', 'wenchou'], form: 'yanxing', tac: [['chongzhen'], ['tuji'], ['sizhan']] },
    梓潼: { g: ['zhangfei', 'guanxing', 'liaohua'], form: 'yulin', tac: [['paoxiao'], ['tuji'], ['guwu']] },
    永安: { g: ['liubei', 'guanxing', 'zhoucang'], form: 'fangyuan', tac: [['yiboyuntian'], ['tuji'], ['gushou']] },
    建寧: { g: ['weiyan', 'zhangjiao', 'huaxiong'], form: 'heyi', tac: [['dujian'], ['luolei'], ['xushi']] },
    陳留: { g: ['dianwei', 'yuejin', 'yujin'], form: 'yulin', tac: [['ganglie'], ['tuji'], ['tiebi']] },
    南皮: { g: ['yanliang', 'wenchou', 'zhanghe'], form: 'heyi', tac: [['tuji'], ['sizhan'], ['xushi']] },
    平原: { g: ['liubei', 'zhaoyun', 'liaohua'], form: 'fangyuan', tac: [['wangmei'], ['longdan'], ['guwu']] },
    北海: { g: ['taishici', 'guanping', 'zhoucang'], form: 'yanxing', tac: [['baibu'], ['tuji'], ['gushou']] },
    琅琊: { g: ['caoren', 'yuejin', 'xuhuang'], form: 'yulin', tac: [['tiebi'], ['tuji'], ['duanliang']] },
    小沛: { g: ['zhangfei', 'guanping', 'zhoucang'], form: 'fengshi', tac: [['paoxiao'], ['tuji'], ['gushou']] },
    汝南: { g: ['xiahoudun', 'yujin', 'xuhuang'], form: 'changshe', tac: [['ganglie'], ['gushou'], ['duanliang']] },
    新野: { g: ['zhugeliang', 'guanping', 'liaohua'], form: 'heyi', tac: [['huoji'], ['tuji'], ['guwu']] },
    合肥: { g: ['zhangliao', 'yuejin', 'caoren'], form: 'fengshi', tac: [['weifeng'], ['tuji'], ['tiebi']] },
    夏口: { g: ['huanggai', 'lingtong', 'ganning'], form: 'yanxing', tac: [['fencheng'], ['tuji'], ['jieying']] },
    豫章: { g: ['taishici', 'chengpu', 'dingfeng'], form: 'yanxing', tac: [['lianzhu'], ['gushou'], ['tuji']] },
    會稽: { g: ['sunce', 'zhoutai', 'chengpu'], form: 'fengshi', tac: [['chongzhen'], ['ganglie'], ['gushou']] },
    建安: { g: ['dingfeng', 'lingtong', 'huanggai'], form: 'changshe', tac: [['xushi'], ['tuji'], ['fencheng']] },
    武陵: { g: ['huatuo', 'zhangjiao', 'zhoucang'], form: 'heyi', tac: [['guagu'], ['luolei'], ['dujian']] },
    零陵: { g: ['huangyueying', 'liaohua', 'guanxing'], form: 'fangyuan', tac: [['liannu'], ['guwu'], ['tuji']] },
    桂陽: { g: ['zhaoyun', 'guanxing', 'zhoucang'], form: 'yulin', tac: [['longdan'], ['tuji'], ['gushou']] },
    上黨: { g: ['zhanghe', 'yujin', 'xuhuang'], form: 'changshe', tac: [['xushi'], ['gushou'], ['duanliang']] },
    上庸: { g: ['jiangwei', 'madai', 'liaohua'], form: 'changshe', tac: [['chencang'], ['tuji'], ['guwu']] },
    朔方: { g: ['zhangliao', 'huaxiong', 'pangde'], form: 'fengshi', tac: [['weifeng'], ['tuji'], ['sizhan']] }
  };
  R.npcTroops = L => Math.round((260 + 130 * L * L) / 10) * 10;
  /** 一塊地的守軍：{ units, form, name, tip }。wall＝地主的城牆等級（有主的地才算） */
  R.guard = (t, owned, wall) => {
    if (t.no) return { key: 'none', name: '', units: [], form: null };
    const L = t.lv + (t.city ? 2 : 0) + (owned ? Math.floor((wall || 0) / 2) : 0), tr = R.npcTroops(L), st = 48 + L * 7;
    if (t.city) {
      const C = R.CITY_GUARD[t.city.name], lv = Math.min(50, 8 + L * 4), tl = Math.min(10, L - 1);
      const bond = R.bondFx(C.g);
      return { units: C.g.map((id, j) => R.mkUnit(id, { lv, up: Math.max(0, L - 8), il: tl, tac: (C.tac[j] || []).map(x => [x, tl]), troops: tr, bond, pt: [L * 3, L * 3, L * 3, L] }, j)), form: C.form, name: t.city.name + '守軍', tip: '城池守軍是真的武將，而且兵力在攻城時段裡不會恢復，多派幾隊輪流磨', city: true };
    }
    const kinds = NPC_BY[t.terr], key = kinds[Math.floor(R.hash(t.c * 3 + 1, t.r * 5 + 2) * kinds.length)], N = R.NPC[key], n = L <= 2 ? 0 : L <= 4 ? 1 : L <= 6 ? 2 : 3, tl = Math.max(1, Math.min(10, L));
    const nm = owned ? ['屯田校尉', '屯田兵', '屯田兵'] : ['頭目', '精兵', '精兵'];
    return {
      key, form: L >= 5 ? N.form : null, name: owned ? '屯田兵' : N.n, tip: N.tip,
      units: [0, 1, 2].map(j => ({ id: 'npc' + j, k: key, name: nm[j], tp: N.tp[j], troops: tr, max: tr, atk: key === 'yao' ? st * 0.7 : st, int: key === 'yao' ? st * 1.1 : st * 0.7, def: st * (key === 'dao' ? 1.1 : key === 'gong' ? 0.9 : 1), spd: st * (key === 'qi' ? 1.05 : 0.8), dmg: 0, lv: L, slot: j, tac: j < n ? [{ id: N.tac[j], lv: tl }] : [] }))
    };
  };

  /* 守軍受傷後要休息才補得滿：野地 10 分鐘、城池 45 分鐘。這段時間派第二隊接著打，就是接力 */
  R.GUARD_REST = [10 * 60e3, 45 * 60e3];
  /** 把守軍目前剩下的兵套進去（live.sg 記錄受傷狀況） */
  R.guardNow = (g, live, k, now) => {
    const w = ((live && live.sg) || {})[k];
    if (g.city) { const c = R.tile(...R.unkey(k)).city, n = R.cityThin(live, k, now, c.lv); if (n < 1) g.units.forEach(u => { u.troops = Math.round(u.troops * n); }); }     // 城牆越破，守軍越少
    if (!w || w.e <= now) return Object.assign(g, { hurt: 0 });
    const full = g.units.reduce((a, u) => a + u.troops, 0);
    g.units.forEach(u => { u.troops = Math.round(u.troops * (w.r[u.slot] == null ? 1 : w.r[u.slot])); });
    g.units = g.units.filter(u => u.troops > 0); g.hurt = 1 - g.units.reduce((a, u) => a + u.troops, 0) / full; g.rest = w.e;
    return g;
  };
  /** 一場仗的環境：地形、天氣、日夜 */
  R.field = (t, now) => { const w = R.wxAt(now); return { terr: t.city ? '城池' : t.terr, wx: w.id, night: w.night }; };
  /* 開打時的條件：伺服器結算和手機推演都用這一條，推演才會跟真的打一樣。
   * x：own 這一格的主人、raid 劫掠主城、ra 集結幾隊（0＝自己打）、dist 走多遠、form 兩邊的陣形、rev 有仇、dl 叫陣、amb 中伏、
   *    ds 守的是玩家的部隊才有 { starve, mo }、ruse 空城計、bm 猜人數贏的士氣 */
  R.fightOpt = (p, t, x, live, meta, now) => {
    const fd = R.field(t, now), pm = x.own ? R.pactMor(meta, p.fac, x.own.f, now) : 0, od = !x.raid && R.decreeAt(live, p.fac, R.key(t.c, t.r), now) ? R.DEC.mor : 0, bm = x.bm || [0, 0], ds = x.ds;
    const mor = od + (x.ra ? 100 + Math.min(20, R.RALLY_MORALE * (x.ra - 1)) : R.marchMorale(x.dist)) - (p.starve ? 15 : 0) + (x.rev ? 10 : 0) + R.shrine(p) - (x.ruse ? 25 : 0) + pm + R.po(p, 'mo') + bm[0];
    return { form: x.form, terr: x.raid ? '城池' : fd.terr, wx: fd.wx, night: fd.night, amb: !!x.amb, duel: R.duelOpt(x.dl, now), morale: [Math.min((x.ra ? 120 : 110) + od + Math.max(0, pm), mor), 100 - (ds && ds.starve ? 15 : 0) + (ds ? ds.mo || 0 : 0) + bm[1]], starveA: p.starve, starveD: ds ? ds.starve : false };
  };
  /** 國策「知天」：打沒有人駐守的地，傷害多一點 */
  R.npFix = (A, p) => { const x = R.po(p, 'np'); if (x) A.forEach(u => { u.dmg += x; }); return A; };
  /** 沙盤推演：軍機處等級決定出征前能先模擬幾場 */
  R.simN = p => (p.bld.strat || 0) ? Math.min(200, 20 + 20 * p.bld.strat) : 0;
  /** 出征距離越遠，抵達時士氣越低 */
  R.marchMorale = dist => Math.round(Math.max(70, 100 - Math.max(0, R.wayD(dist) - 4) * 1.7));
  /** 佔著古寺的主公，出征士氣比較高 */
  R.shrine = p => 3 * Math.min(2, (p.land || []).filter(k => poiAt[k] === 't').length);

  /* ================= 行軍 ================= */
  R.marchSecPerHex = (p, i) => {
    const s = p.squads[i], slow = Math.max(...s.g.filter(Boolean).map(id => R.TROOP_SPEED[R.GEN[id].tp]));
    return Math.round(90 * slow * (1 - R.po(p, 'mv')) / (1 + p.bld.relay * 0.05 + R.ofc(p, 'relay')));
  };
  /** now：下雪天行軍慢 20% */
  /** 走得越遠越快：8 格以內照走，之後走大路，只算六成 */
  R.wayD = d => d <= 8 ? d : 8 + (d - 8) * 0.6;
  R.marchPlan = (p, i, to, now) => {
    const s = p.squads[i], dist = R.way(p.home, to), troops = s.tr.reduce((a, b) => a + b, 0), snow = !!now && R.wxAt(now).id === 'snow';
    return { dist, troops, snow, grain: Math.ceil(troops * R.wayD(dist) * R.MARCH_GRAIN), sec: R.wayD(dist) * R.marchSecPerHex(p, i) * (snow ? 1.2 : 1) / R.tr(now, 'rush') };
  };
  /* ================= 駐守與埋伏 ================= */
  R.AMB_MAX = 1;        // 同時只能有一隊埋伏
  R.AMB_UPKEEP = 2;     // 埋伏部隊糧草消耗 ×2
  R.AMB_CHASE = 0.25;   // 中伏打輸：倖存兵力再折損 25%
  R.AMB_STEAL = 0.12;   // 中伏打輸：被搶走 12% 的資源
  R.ambMax = p => Math.round(R.cap(p) * .04);     // 每一種最多被搶走倉庫上限的 4%
  /** 行軍的編號、這支部隊是自己的第幾隊、是不是自己派的假部隊（只有自己的角色裡記著，公開的資料分不出來） */
  R.mid = ctx => ctx.now.toString(36) + Math.floor(ctx.rnd() * 1e6).toString(36);
  R.sqOf = (p, m) => (m.sq != null ? m.sq : ((p || {}).squads || []).findIndex(s => s.m === m.id));
  R.isFake = (p, m) => !!(m.fake || ((p || {}).fk || {})[m.id]);
  /** 部隊回城：ms 毫秒後回到主城 */
  R.sendHome = (p, s, now, ms) => { s.st = 'out'; s.ok = true; s.m = null; s.back = now + Math.max(1000, ms); s.at = null; s.amb = false; s.arr = 0; };
  /** 這一格目前生效中的駐守部隊（抵達之後才算） */
  R.garAt = (p, k, now) => p ? p.squads.findIndex(s => s.st === 'gar' && s.at === k && s.arr <= now && s.tr.some(x => x > 0)) : -1;
  R.travelMs = (p, i, k, speed) => R.wayD(R.way(p.home, R.unkey(k))) * R.marchSecPerHex(p, i) * 1000 / (speed || 1);
  /** 可以進攻的格子：從自己的領地出發，可以穿過「相連的同國盟友土地」，
   *  再往外一格就是前線（同國的地可以一起走，不會卡路線） */
  R.frontier = (p, map) => {
    const t = (map && map.t) || {}, seen = new Set(), out = new Set();
    const ally = k => { const o = t[k]; return o && R.pal(map, o.f, p.fac); };      // 結盟的時候也可以借道
    const q = p.land.concat([R.key(...p.home)]);
    q.forEach(k => seen.add(k));
    while (q.length) {
      const k = q.pop();
      for (const [x, y] of R.nbrs(...R.unkey(k))) {
        const kk = R.key(x, y);
        if (seen.has(kk) || R.wall(x, y)) continue;
        if (ally(kk)) { seen.add(kk); q.push(kk); } else out.add(kk);
      }
    }
    return out;
  };
  /** 劫掠得到的敵方主城：離自己（或相連盟友）的領地 3 格以內 */
  R.raidReach = (p, map) => {
    const t = (map && map.t) || {}, seen = new Set(), q = p.land.concat([R.key(...p.home)]), out = new Set(), homes = Object.keys(t).filter(k => t[k].h && !R.pal(map, t[k].f, p.fac)).map(k => [k, R.unkey(k)]);
    q.forEach(k => seen.add(k));
    while (q.length) {
      const c = R.unkey(q.pop());
      for (const [k, h] of homes) if (!out.has(k) && R.hd(c, h) <= R.RAID_REACH && R.way(h, c) <= R.RAID_REACH) out.add(k);
      for (const [x, y] of R.nbrs(...c)) { const kk = R.key(x, y), o = t[kk]; if (!seen.has(kk) && o && R.pal(map, o.f, p.fac)) { seen.add(kk); q.push(kk); } }
    }
    return out;
  };
  R.tileName = t => t.city ? t.city.name : t.no ? t.terr : `${t.poi ? R.POI_D[t.poi].n : t.pier ? '渡口' : t.terr} Lv${t.lv}`;
  /** 主城守軍：城裡戰力最高的那一隊出來守；全都出門了，就只剩城防軍（看城牆和主城府等級） */
  R.homeSquad = (p, now) => { let b = -1, v = 0; p.squads.forEach((s, i) => { const home = s.st === 'home' || (s.st === 'out' && s.ok && s.back && s.back <= now); if (home && s.g[0] && s.tr[0] > 0) { const w = R.power(R.squadUnits(p, i)); if (w > v) { v = w; b = i; } } }); return b; };
  R.militia = p => {
    const L = clamp(2 + Math.floor(p.bld.wall * 0.8 + p.bld.palace * 0.15), 2, 14), N = R.NPC.dao, st = 48 + L * 7, tr = R.npcTroops(L), n = L <= 3 ? 1 : L <= 6 ? 2 : 3;
    return { key: 'dao', form: 'fangyuan', name: '城防軍', units: [0, 1, 2].map(j => ({ id: 'npc' + j, k: 'dao', name: ['城防校尉', '城防兵', '城防兵'][j], tp: N.tp[j], troops: tr, max: tr, atk: st, int: st * 0.7, def: st * 1.15, spd: st * 0.8, dmg: 0, lv: L, slot: j, tac: j < n ? [{ id: N.tac[j], lv: Math.min(10, L) }] : [] })) };
  };
  R.WALL_DEF = 0.02;   // 守主城時，城牆每一級讓守軍統率 +2%
  R.odds = (mine, foe) => { const r = mine / Math.max(1, foe); return r > 1.8 ? '壓制' : r > 1.25 ? '優勢' : r > 0.85 ? '勢均力敵' : r > 0.55 ? '劣勢' : '以卵擊石'; };

  /* ================= 招募 ================= */
  R.PITY = 50;
  R.FEATURED = ['guanyu', 'lubu'];
  /* 卡池：同時開放兩個限定卡池，五星出現時有一半機率是該池的兩位主打。六個池分三檔，每兩天換一檔，12 位五星都輪得到 */
  R.BANNERS = [
    { id: 'b1', name: '武聖飛將', feat: ['guanyu', 'lubu'], img: 'banner', clash: [0.215, 0.225] },
    { id: 'b2', name: '江東霸王', feat: ['sunce', 'machao'], img: 'banner2', clash: [0.352, 0.469] },
    { id: 'b3', name: '臥龍冢虎', feat: ['zhugeliang', 'simayi'], img: 'banner3', clash: [0.336, 0.363] },
    { id: 'b4', name: '赤壁之火', feat: ['zhouyu', 'caocao'], img: 'banner4', clash: [0.336, 0.34] },
    { id: 'b5', name: '龍鳳呈祥', feat: ['sunshangxiang', 'liubei'], img: 'banner5', clash: [0.332, 0.356] },
    { id: 'b6', name: '奇謀霸業', feat: ['guojia', 'sunquan'], img: 'banner6', clash: [0.277, 0.331] }
  ];
  R.BN_DAYS = 2; R.BN_ON = 6;      // BN_ON＝前幾個池子已經有圖、可以輪（2＝先不輪換）
  const bnNo = now => Math.floor((now + 8 * HOUR) / (24 * HOUR) / R.BN_DAYS);
  /** 現在開放的兩個卡池（k＝1 看下一檔） */
  R.bannersAt = (now, k) => { const g = (bnNo(now) + (k || 0)) % (R.BN_ON / 2); return R.BANNERS.slice(g * 2, g * 2 + 2); };
  /** 什麼時候換池（台灣時間 00:00） */
  R.bannerEnd = now => (bnNo(now) + 1) * R.BN_DAYS * 24 * HOUR - 8 * HOUR;
  const pool = s => Object.keys(R.GEN).filter(id => R.GEN[id].s === s);
  R.roll = (p, rnd, guarantee4, feat) => {
    feat = feat || R.FEATURED;
    let s;
    if (p.pity >= R.PITY - 1) s = 5; else { const r = rnd(); s = r < 0.02 ? 5 : r < 0.12 ? 4 : 3; }
    if (guarantee4 && s < 4) s = 4;
    if (s === 5) { p.pity = 0; if (rnd() < 0.5) return feat[Math.floor(rnd() * feat.length)]; } else p.pity++;
    const a = pool(s); return a[Math.floor(rnd() * a.length)];
  };

  /* ================= 道具、商店、每日補給 ================= */
  /** 幾個小時（真實時間、賽季倍速 20）的產量。道具、奇遇、俸祿都用它當單位，這樣不管幾級拿到都有用 */
  R.hourOf = (p, r, h) => Math.round(R.prod(p)[r] * 20 * h / 100) * 100;
  R.ITEMS = {
    spd15: { n: '加速令', d: '第一位工匠手上的工程縮短 15 分鐘', i: 1, min: 15 },
    spd60: { n: '大加速令', d: '第一位工匠手上的工程縮短 60 分鐘', i: 2, min: 60 },
    grain: { n: '糧草車', d: '立刻拿到你半小時的糧草產量（最少 5,000）', i: 3, res: '糧', v: 5000, h: .5 },
    wood: { n: '木材', d: '立刻拿到你半小時的木材產量（最少 5,000）', i: 4, res: '木', v: 5000, h: .5 },
    iron: { n: '鐵礦', d: '立刻拿到你半小時的鐵礦產量（最少 5,000）', i: 5, res: '鐵', v: 5000, h: .5 },
    stone: { n: '石料', d: '立刻拿到你半小時的石材產量（最少 5,000）', i: 6, res: '石', v: 5000, h: .5 },
    bookS: { n: '兵書', d: '一位武將經驗 +400', i: 7, exp: 400 },
    bookL: { n: '兵法大全', d: '一位武將經驗 +2,500', i: 8, exp: 2500 }
  };
  R.SHOP = [
    { id: 'token', price: 400, limit: 2 }, { id: 'spd15', price: 150, limit: 10 }, { id: 'spd60', price: 500, limit: 3 },
    { id: 'grain', price: 250, limit: 5 }, { id: 'wood', price: 250, limit: 5 }, { id: 'iron', price: 250, limit: 5 },
    { id: 'stone', price: 250, limit: 5 }, { id: 'bookS', price: 200, limit: 10 }, { id: 'bookL', price: 1000, limit: 2 }
  ];
  /** 這位玩家用一個資源道具會拿到多少 */
  R.itemRes = (p, id) => { const it = R.ITEMS[id]; return Math.max(it.v, R.hourOf(p, it.res, it.h)); };
  R.DAILY = { tokens: 2, coin: 300, items: { spd15: 1, bookS: 1 } };
  R.day = now => new Date(now + 8 * HOUR).toISOString().slice(0, 10);
  R.expFor = lv => 40 * (lv - 1) * (lv - 1);
  const RES_ITEM = { 糧: 'grain', 木: 'wood', 鐵: 'iron', 石: 'stone' };
  /** 打贏野地的戰利品 */
  R.loot = (t, rnd, night, lucky) => {
    const o = { coin: 15 * t.lv + (t.city ? 120 : 0), tp: 1 + Math.floor(t.lv / 2) + (t.city ? 30 : 0), items: {} };
    const add = (id, n) => o.items[id] = (o.items[id] || 0) + n;
    if (rnd() < 0.35 + t.lv * 0.05) {
      const x = rnd();
      if (x < 0.5) add(RES_ITEM[t.res], 1);
      else if (x < 0.75) add('bookS', 1);
      else if (x < 0.95) add('spd15', 1);
      else add(t.lv >= 6 ? 'bookL' : 'bookS', 1);
    }
    if (t.city) add('bookL', 1);
    const b = R.gearDrop({ lv: t.lv, terr: t.terr, city: t.city ? t.city.lv : 0, night, lucky }, rnd); if (b) o.gear = [b];
    if (t.city) { o.xt = 8 + t.city.lv * 4; o.bp = 3 + t.city.lv; } else if (t.lv >= 6) o.xt = 1 + Math.floor(rnd() * (t.lv - 4));
    return o;
  };
  const shopDay = (p, now) => { const d = R.day(now); if (!p.shop || p.shop.day !== d) p.shop = { day: d, bought: {} }; return p.shop; };
  R.shopLeft = (p, now, id) => { const it = R.SHOP.find(x => x.id === id); const sh = (p.shop && p.shop.day === R.day(now)) ? p.shop.bought : {}; return it ? it.limit - (sh[id] || 0) : 0; };

  /* ================= 新手目標（任務） ================= */
  const sq = (p, i) => (p.squads[i] && p.squads[i].g[0]) ? 1 : 0;
  R.QUESTS = [
    { id: 'daily1', n: '領取一次每日補給', need: 1, cur: p => p.daily ? 1 : 0, r: { coin: 200 } },
    { id: 'land1', n: '出征佔領第 1 塊土地', need: 1, cur: p => p.land.length, r: { tokens: 2 } },
    { id: 'farm3', n: '把農田升到 Lv3', need: 3, cur: p => p.bld.farm, r: { bag: { spd15: 2 } } },
    { id: 'pull1', n: '完成一次名將招募', need: 1, cur: p => p.pulls || 0, r: { coin: 200 } },
    { id: 'trial1', n: '通過百戰試煉第 1 關', need: 1, cur: p => R.trialTop(p), r: { tp: 20, bag: { bookS: 1 } } },
    { id: 'sq2', n: '編成第二隊', need: 1, cur: p => sq(p, 1), r: { bag: { bookS: 2 } } },
    { id: 'tac1', n: '學會一個戰法（拆將魂）', need: 1, cur: p => Object.keys(p.tac || {}).length, r: { tp: 30 } },
    { id: 'wear4', n: '幫一位武將穿滿 4 件兵器', need: 4, cur: p => Math.max(0, ...Object.values(p.gens).map(g => (g.eq || []).filter(Boolean).length)), r: { xt: 10, coin: 200 } },
    { id: 'refill1', n: '打完仗後補兵一次', need: 1, cur: p => p.refills || 0, r: { bag: { grain: 1, wood: 1 } } },
    { id: 'palace4', n: '主城府升到 Lv4', need: 4, cur: p => p.bld.palace, r: { tokens: 3 } },
    { id: 'land5', n: '擁有 5 塊土地', need: 5, cur: p => p.land.length, r: { tokens: 5, coin: 300 } },
    { id: 'book1', n: '讓武將讀一本兵書', need: 1, cur: p => p.books || 0, r: { coin: 150 } },
    { id: 'trial5', n: '通過百戰試煉第 5 關', need: 5, cur: p => R.trialTop(p), r: { tokens: 5, tp: 20 } },
    { id: 'equip1', n: '幫武將裝上一個戰法', need: 1, cur: p => Object.values(p.gens).some(g => (g.t || []).some(Boolean)) ? 1 : 0, r: { coin: 300 } },
    { id: 'barracks4', n: '兵營升到 Lv4，帶更多兵', need: 4, cur: p => p.bld.barracks, r: { bag: { spd60: 1 } } },
    { id: 'drill3', n: '校場升到 Lv3，解鎖第三隊', need: 3, cur: p => p.bld.drill, r: { tokens: 3 } },
    { id: 'win10', n: '累積打贏 10 場', need: 10, cur: p => p.wins || 0, r: { tokens: 5 } },
    { id: 'up1', n: '突破一位武將', need: 1, cur: p => Object.values(p.gens).some(g => g.up) ? 1 : 0, r: { coin: 500 } },
    { id: 'gear5', n: '把一件兵器強化到 +5', need: 5, cur: p => Math.max(0, ...Object.values(p.gear || {}).map(x => x.l || 0)), r: { xt: 12, coin: 400 } },
    { id: 'forge1', n: '鍛造一件兵器', need: 1, cur: p => p.forged || 0, r: { bp: 10 } },
    { id: 'trial10', n: '通過百戰試煉第 10 關', need: 10, cur: p => R.trialTop(p), r: { tokens: 6, tp: 40 } },
    { id: 'tacup5', n: '把一個戰法升到 Lv5', need: 5, cur: p => Math.max(0, ...Object.values(p.tac || {}), ...Object.values(p.gens).map(g => g.il || 1)), r: { coin: 600 } },
    { id: 'land10', n: '擁有 10 塊土地', need: 10, cur: p => p.land.length, r: { tokens: 5, bag: { bookL: 1 } } },
    { id: 'palace6', n: '主城府升到 Lv6', need: 6, cur: p => p.bld.palace, r: { tokens: 6, coin: 1000 } },
    { id: 'of3', n: '在主城派 3 位內政官', need: 3, cur: p => Object.keys(p.of || {}).length, r: { coin: 500, tp: 30 } },
    { id: 'col10', n: '收集 10 位武將', need: 10, cur: p => Object.keys(p.gens).length, r: { tokens: 5 } },
    { id: 'col20', n: '收集 20 位武將', need: 20, cur: p => Object.keys(p.gens).length, r: { tokens: 6 } },
    { id: 'form6', n: '學會全部 6 種陣形', need: 6, cur: p => (p.forms || []).length, r: { tokens: 5 } },
    { id: 'trial20', n: '通過百戰試煉第 20 關', need: 20, cur: p => R.trialTop(p), r: { tokens: 8, tp: 80 } },
    { id: 'col30', n: '收集 30 位武將', need: 30, cur: p => Object.keys(p.gens).length, r: { tokens: 6, bag: { bookL: 2 } } },
    { id: 'col40', n: '收集 40 位武將', need: 40, cur: p => Object.keys(p.gens).length, r: { tokens: 10, bag: { bookL: 3 } } },
    { id: 'trial30', n: '通過百戰試煉第 30 關', need: 30, cur: p => R.trialTop(p), r: { tokens: 10, tp: 120 } },
    { id: 'trial40', n: '通過百戰試煉第 40 關', need: 40, cur: p => R.trialTop(p), r: { tokens: 20, tp: 200 } },
    { id: 'day1', n: '打一次每日戰局', need: 1, cur: p => p.dl || (p.ct || {}).day ? 1 : 0, r: { tp: 20, coin: 200 } },
    { id: 'meet1', n: '處理一件奇遇（地圖上的驚嘆號）', need: 1, cur: p => (p.meet || {}).tot || 0, r: { tokens: 2 } },
    { id: 'plot1', n: '用一次錦囊（軍機處會給）', need: 1, cur: p => (p.ct || {}).plot || 0, r: { plot: 1, coin: 200 } },
    { id: 'raid1', n: '成功劫掠一次敵國主城', need: 1, cur: p => (p.ct || {}).raid || 0, r: { xt: 15, coin: 400 } },
    { id: 'rally1', n: '發起或加入一次集結', need: 1, cur: p => (p.ct || {}).rally || 0, r: { tokens: 5 } },
    { id: 'city1', n: '出力攻破一座城池', need: 1, cur: p => (p.ct || {}).city || 0, r: { tokens: 6, bp: 10 } },
    { id: 'land20', n: '擁有 20 塊土地，稱霸一方', need: 20, cur: p => p.land.length, r: { tokens: 6, bag: { bookL: 2, spd60: 2 } } }
  ];
  /* 每日任務：每天 00:00（台灣時間）重置 */
  R.DQ = [
    { id: 'd_march', n: '出征 3 次', need: 3, key: 'march', r: { coin: 150 } },
    { id: 'd_win', n: '打贏 2 場', need: 2, key: 'win', r: { bag: { spd15: 1 } } },
    { id: 'd_build', n: '升級建築 1 次', need: 1, key: 'build', r: { coin: 100 } },
    { id: 'd_pull', n: '名將招募 1 次', need: 1, key: 'pull', r: { bag: { grain: 1 } } },
    { id: 'd_refill', n: '補兵 1 次', need: 1, key: 'refill', r: { bag: { bookS: 1 } } },
    { id: 'd_trial', n: '挑戰試煉 3 次', need: 3, key: 'trial', r: { tp: 15 } },
    { id: 'd_day', n: '打今天的每日戰局', need: 1, key: 'day', r: { coin: 150 } },
    { id: 'd_gear', n: '強化兵器 2 次', need: 2, key: 'gear', r: { xt: 3 } },
    { id: 'd_meet', n: '處理 2 件奇遇', need: 2, key: 'meet', r: { coin: 120 } },
    { id: 'd_arena', n: '在演武場挑戰 2 次', need: 2, key: 'arena', r: { tp: 10 } },
    { id: 'd_boss', n: '參加 1 次全服討伐（晚上 7 點到 10 點）', need: 1, key: 'boss', r: { coin: 200 } },
    { id: 'd_dn', n: '捐獻大主堡 1 次', need: 1, key: 'donate', r: { coin: 100 } },
    { id: 'd_all', n: '領完上面任 6 個每日任務', need: 6, key: '_got', r: { tokens: 2, tp: 10, bp: 2, plot: 1 } }
  ];
  const dqDay = (p, now) => { const d = R.day(now); if (!p.dq || p.dq.day !== d) p.dq = { day: d, c: {}, got: {} }; return p.dq; };
  R.dqAdd = (p, now, key, n) => { const q = dqDay(p, now); q.c[key] = (q.c[key] || 0) + (n || 1); };
  R.dqState = (p, now) => {
    const q = (p.dq && p.dq.day === R.day(now)) ? p.dq : { c: {}, got: {} };
    const got = Object.keys(q.got).filter(k => k !== 'd_all').length;
    return R.DQ.map(d => ({ q: d, cur: Math.min(d.need, d.key === '_got' ? got : (q.c[d.key] || 0)), done: !!q.got[d.id] }));
  };
  R.questState = p => R.QUESTS.map(q => ({ q, cur: Math.min(q.need, q.cur(p)), done: (p.quests || {})[q.id] === true }));
  R.giveReward = (p, r) => {
    if (r.coin) p.coin = (p.coin || 0) + r.coin;
    if (r.tokens) p.tokens += r.tokens;
    for (const k in r.res || {}) p.res[k] = (p.res[k] || 0) + r.res[k];
    if (r.tp) p.tp = (p.tp || 0) + r.tp;
    if (r.bp) p.bp = (p.bp || 0) + r.bp;
    if (r.xt) p.xt = (p.xt || 0) + r.xt;
    if (r.mr) p.mr = (p.mr || 0) + r.mr;
    if (r.plot && R.addPlot) R.addPlot(p, R.PLOT_IDS[Math.floor(R.hash((p.uid || '').length * 31 + (p.wins || 0) * 7 + R.plotN(p), 77 + (p.coin || 0)) * R.PLOT_IDS.length)]);
    for (const b of r.gear || []) R.addGear(p, b);
    if (r.form && !p.forms.includes(r.form)) p.forms.push(r.form);
    if (r.tac) { if (p.tac[r.tac]) p.tp += R.TAC_PTS[R.TAC[r.tac].q]; else p.tac[r.tac] = 1; }
    if (r.bag) { p.bag = p.bag || {}; for (const id in r.bag) p.bag[id] = (p.bag[id] || 0) + r.bag[id]; }
  };

  /* ================= 新玩家 ================= */
  R.newGen = () => ({ exp: 0, n: 1, t: [null, null], pt: [0, 0, 0, 0], il: 1, eq: [null, null, null, null] });
  /** 真人第一次進來的樣子：什麼都是零，東西由新手教學一步一步送（begin.js） */
  R.bornPlayer = (uid, alias, fac, home, now) => {
    const bld = {}; for (const id in R.BLD) bld[id] = 0;
    return { uid, alias, fac, home, created: now, last: now, res: { 糧: 0, 木: 0, 鐵: 0, 石: 0 }, coin: 0, tokens: 0, pity: 0, first10: true, bld, queue: [], gens: {}, squads: [0, 1, 2, 3, 4].map(() => ({ g: [null, null, null], tr: [0, 0, 0], st: 'home', m: null, back: 0, ok: false, fm: 'fangyuan' })), land: [], starve: false, wins: 0, bag: {}, shop: null, daily: null, tac: {}, tp: 0, forms: ['fangyuan'], trial: { s: {} }, rev: 0, v: R.VERSION, gear: {}, gn: 0, xt: 0, bp: 0, quiet: false, gd: 0 };
  };
  /** 已經有底子的角色：AI 諸侯、換季重來、測試都用這個 */
  R.newPlayer = (uid, alias, fac, home, now) => {
    const g = R.STARTER[fac].concat(['huaxiong', 'zhangjiao']), gens = {};
    g.forEach(id => gens[id] = R.newGen());
    const bld = { palace: 3, farm: 2, lumber: 2, mine: 1, quarry: 1, store: 2, barracks: 2, drill: 2, wall: 1, strat: 0, relay: 1, spy: 0 };
    const tc = 2000 + bld.barracks * 1000;
    const squads = [0, 1, 2, 3, 4].map(i => ({ g: i === 0 ? R.STARTER[fac].slice() : [null, null, null], tr: i === 0 ? [tc, tc, tc] : [0, 0, 0], st: 'home', m: null, back: 0, ok: false, fm: 'fangyuan' }));
    const np = { uid, alias, fac, home, created: now, last: now, res: { 糧: 20000, 木: 20000, 鐵: 16000, 石: 16000 }, coin: 1000, tokens: 30, pity: 0, first10: true, bld, queue: [], gens, squads, land: [], starve: false, wins: 0, bag: { spd15: 2, bookS: 3, grain: 1 }, shop: null, daily: null, tac: {}, tp: 40, forms: ['fangyuan', 'fengshi'], trial: { s: {} }, rev: 0, v: R.VERSION, gear: {}, gn: 0, xt: 10, bp: 0 };
    for (const b of ['c0', 'c6', 'c12']) R.addGear(np, b);      // 起手三件：刀、甲、馬，主將先穿上
    const L = np.gens[g[0]]; L.eq = Object.keys(np.gear).concat([null]); return np;
  };
  /** 選出生點。同國的人住得近（大約隔四到六格），但每個人四周都要有地可以佔、資源種類要齊、旁邊要有好打的低等地。
   * 每一格算一個分數，挑分數最高的那幾格裡的一格；諸侯（far）住在外圍，把靠近國都的地留給真人 */
  R.SPAWN = 16;      // 從國都走過去最多幾步
  R.pickHome = (fac, map, rnd, far) => {
    const taken = map.t || {}, homes = Object.keys(taken).filter(k => taken[k].h).map(k => ({ at: R.unkey(k), f: taken[k].f, ai: R.isAI(taken[k].o) })), S = STEP[fac], cand = [];
    for (let r = 2; r < R.ROWS - 3; r++) for (let c = 2; c < R.COLS - 2; c++) {
      const i = r * R.COLS + c, d = S[i]; if (d > (far ? R.SPAWN : R.SPAWN - 2) || Object.keys(STEP).some(f => f !== fac && STEP[f][i] <= d + 4)) continue;
      const t = R.tile(c, r), k = R.key(c, r); if (t.no || t.city || t.poi || t.pier || t.lv > 5 || taken[k] || R.CITIES.some(x => R.hd([x.c, x.r], [c, r]) < 2)) continue;
      let mate = 99, foe = 99; for (const h of homes) { const n = R.hd(h.at, [c, r]); if (h.f === fac) mate = Math.min(mate, n); else foe = Math.min(foe, n); } if (mate < 4 || foe < 5) continue;
      cand.push([c, r, d, mate, foe]);
    }
    let best = []; const near = homes.map(h => h.at);
    for (const [c, r, d, mate, foe] of cand) {
      const F = flood([c, r]), res = {}; let room = 0, soft = 0;      // 走四步以內、離他最近的空地有幾塊；有幾種資源、幾塊好打的
      for (let y = Math.max(0, r - 4); y <= Math.min(R.ROWS - 1, r + 4); y++) for (let x = Math.max(0, c - 5); x <= Math.min(R.COLS - 1, c + 5); x++) { const n = F[y * R.COLS + x]; if (!n || n > 4 || taken[R.key(x, y)]) continue; const t = R.tile(x, y); if (t.city || near.some(h => R.hd(h, [x, y]) < n)) continue; room++; res[t.res] = 1; if (t.lv <= 2 && n <= 2) soft++; }
      const v = Math.min(room, 34) * 1.1 + Object.keys(res).length * 3 + Math.min(soft, 6) * 1.6 - (mate < 99 ? Math.max(0, mate - 6) * 5 : 0) - (far ? Math.abs(d - 12) * .8 : d * .55) + Math.min(foe, 12) * .4;
      best.push([v, c, r]);
    }
    if (!best.length) fail('這個國家的出生地已經滿了，換一國試試');
    best.sort((a, b) => b[0] - a[0]); best = best.filter(x => x[0] >= best[0][0] - 1.5).slice(0, 4); const x = best[Math.floor(rnd() * best.length)]; return [x[1], x[2]];
  };

  /* ================= 賽季 ================= */
  R.SEASON_DAYS = 42;
  /* Firestore 不收「陣列裡直接放陣列」（兵器的附加屬性、每日戰局的戰法、紅包名單、討伐前幾名都是這種）。
   * 存進去之前把裡面那層包成 { _a: […] }，讀出來再拆開，遊戲裡看到的格式不變 */
  const plain = v => { if (!v || typeof v !== 'object') return false; const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
  R.fsPack = v => {
    if (Array.isArray(v)) { let ch = false; const o = v.map(x => { const y = Array.isArray(x) ? { _a: R.fsPack(x) } : R.fsPack(x); if (y !== x) ch = true; return y; }); return ch ? o : v; }
    if (plain(v)) { let o = null; for (const k of Object.keys(v)) { const y = R.fsPack(v[k]); if (y !== v[k]) { o = o || Object.assign({}, v); o[k] = y; } } return o || v; }
    return v;
  };
  R.fsUnpack = v => {
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { const x = v[i]; v[i] = plain(x) && Array.isArray(x._a) ? R.fsUnpack(x._a) : R.fsUnpack(x); } return v; }
    if (plain(v)) for (const k of Object.keys(v)) v[k] = R.fsUnpack(v[k]);
    return v;
  };
  /** 一座城算幾塊地：縣城 10、郡城 15、洛陽 40。季末比全國總分，拿下洛陽很有幫助，但不會一座城就決定輸贏 */
  R.CITY_N = [0, 10, 15, 40];
  /** 一格值幾分：國家總分一塊地 10 分、城池照上面算。城是大家一起打下來的，算進個人功業只給一半 */
  R.tilePts = t => (t.city ? R.CITY_N[t.city.lv] : 1) * 10;
  R.tileMe = t => (t.city ? R.CITY_N[t.city.lv] * 5 : 10);
  /** 三國總分：看地圖上每一格是哪一國的（主城不算分） */
  R.natScore = map => { const n = { wei: 0, shu: 0, wu: 0 }, M = (map && map.t) || {}; for (const k in M) { const o = M[k]; if (!o.h && n[o.f] != null) n[o.f] += R.tilePts(R.tile(...R.unkey(k))); } return n; };
  R.SEASON_NAMES = ['群雄割據', '天下三分', '烽火連天', '逐鹿中原', '龍爭虎鬥', '赤壁風雲', '問鼎天下'];
  /** 個人功業 */
  R.seasonScore = p => (p.land || []).reduce((a, k) => a + R.tileMe(R.tile(...R.unkey(k))), 0);
  /** 排名獎勵 */
  R.rankReward = rank => rank === 1 ? { tokens: 50, coin: 5000, bag: { bookL: 3 } } : rank === 2 ? { tokens: 40, coin: 3500, bag: { bookL: 2 } } : rank === 3 ? { tokens: 30, coin: 2500, bag: { bookL: 2 } } : rank <= 10 ? { tokens: 20, coin: 1500, bag: { bookL: 1 } } : { tokens: 10, coin: 800 };
  R.NATION_REWARD = { tokens: 20, bag: { bookL: 2, spd60: 1 } };
  R.newSeason = (prev, now, days) => {
    const n = ((prev && prev.n) || 1) + (prev ? 1 : 0), d = days || (prev && prev.days) || R.SEASON_DAYS;
    return { id: 's' + n, n, name: `第${'一二三四五六七八九十'[n - 1] || n}季 · ${R.SEASON_NAMES[(n - 1) % R.SEASON_NAMES.length]}`, start: now, end: now + d * 864e5, days: d, speed: (prev && prev.speed) || 1, siegeAlways: !!(prev && prev.siegeAlways) };
  };
  /** 賽季結算：計分、發獎勵、重置土地與主城，回傳結果摘要。players 是 { uid: player } */
  R.settleSeason = (players, map, meta, now, rnd) => {
    meta.pol = null; meta.kp = null; meta.pj = null;      // 國策和大主堡每一季重新開始
    const season = meta.season || R.newSeason(null, now);
    const nat = R.natScore(map), gone = [];
    // 諸侯的地算進國家總分，但不佔玩家的名次；結算完全部撤走，新賽季再換一批
    for (const uid in players) if (players[uid].ai) { gone.push(uid); delete players[uid]; }
    const list = Object.values(players).map(p => ({ p, score: R.seasonScore(p) })).sort((a, b) => b.score - a.score || (b.p.mt || 0) - (a.p.mt || 0) || (b.p.wins || 0) - (a.p.wins || 0));
    // 比全國總分；剛好同分的話，洛陽在誰手上算誰贏
    const luo = (map.t || {})[R.key(LUO.c, LUO.r)], lf = luo && !luo.h ? luo.f : '';
    const winner = (R.rdWin && R.rdWin(meta, nat)) || Object.keys(nat).sort((a, b) => nat[b] - nat[a] || (b === lf) - (a === lf))[0], rdt = R.rdOn && R.rdOn(meta) && meta.rd ? meta.rd.tot : null; delete meta.rd;
    const face = p => p.avatar || (p.squads[0] || { g: [] }).g.find(Boolean) || 'guanyu';
    const top = list.slice(0, 10).map((x, i) => ({ r: i + 1, a: x.p.alias, f: x.p.fac, g: face(x.p), s: x.score }));
    // 全服大獎：每個獎一位得主
    const aw = R.awardsOf ? R.awardsOf(list.map(x => ({ u: x.p.uid, a: x.p.alias, f: x.p.fac, g: face(x.p), s: x.score, z: R.ssRow(x.p) }))) : [];
    const sum = { id: season.id, n: season.n || 1, name: season.name, end: now, winner, luo: lf, nat, top, aw, players: list.length }; if (rdt) sum.rd = rdt;
    // 重置地圖：先清空，再幫每位玩家重新找出生點
    map.t = {};
    list.forEach((x, i) => {
      const p = x.p, rank = i + 1, rw = R.rankReward(rank), won = p.fac === winner;
      R.giveReward(p, rw); if (won) R.giveReward(p, R.NATION_REWARD);
      const my = aw.filter(y => y.u === p.uid).map(y => y.k); my.forEach(() => R.giveReward(p, R.AWARD_RW));
      p.md = (p.md || []).concat([rank <= 3 ? 'r' + rank : null, won ? 'win' : null, ...my].filter(Boolean).map(k => ({ n: sum.n, k }))).slice(-60);      // 勳章：第幾季、什麼獎
      p.seasonNote = { id: season.id, n: sum.n, name: season.name, rank, of: list.length, score: x.score, winner, won, luo: lf, reward: rw, nation: won ? R.NATION_REWARD : null, nat, top: top.slice(0, 5), aw, my, ss: R.ssNote ? R.ssNote(p) : null, mt: p.mt || 0, t: now };
      p.history = (p.history || []).concat([{ id: season.id, name: season.name, rank, score: x.score, won }]).slice(-12);
    });
    list.forEach(x => {
      const p = x.p, fresh = R.newPlayer(p.uid, p.alias, p.fac, [0, 0], now);
      const home = R.pickHome(p.fac, map, rnd);
      map.t[R.key(...home)] = { o: p.uid, f: p.fac, a: p.alias, h: 1, np: now + R.NEWBIE_MS };
      const tc = R.troopCap(fresh);
      Object.assign(p, { home, last: now, res: fresh.res, bld: fresh.bld, queue: [], land: [], starve: false, done: [], dq: null, shop: null, mt: 0, ss: null, foes: {}, rd: null, rb: null, fi: {}, em: 0, sh: 0, poi: {}, kv: 0, kg: 0, dn: null }); if (R.ecSeason) R.ecSeason(p); if (R.moSeason) R.moSeason(p); if (R.spSeason) R.spSeason(p); delete p.gp; delete p.gpt; delete p.ps; if (R.drSeason) R.drSeason(p); delete p.hm; delete p.fk; delete p.brk; delete p.sw;
      p.squads = p.squads.map((s, i) => ({ g: s.g, tr: s.g.map(id => (i === 0 && id ? tc : 0)), st: 'home', m: null, back: 0, ok: false, fm: s.fm || 'fangyuan' }));
      // 校場重置成 Lv2，只保留前兩隊的編成
      p.squads.forEach((s, i) => { if (i >= R.squadSlots(p)) { s.g = [null, null, null]; s.tr = [0, 0, 0]; } });
    });
    meta.history = (meta.history || []).concat([sum]).slice(-12);
    meta.season = R.newSeason(season, now, season.days); if (R.nx('road')) meta.season.rd = 1;      // 新的計分只在新的一季開始的時候換
    if (meta.ai) meta.ai.at = 0;
    return Object.assign({ gone }, sum);
  };

  /* ================= 玩家操作 =================
   * ctx：{ now, speed, season, uid, p, map, live, meta, others:{uid:player}, rnd, reports:[] }
   * 每個操作只改 ctx 裡的物件，由外層負責讀寫資料庫。 */
  const O = R.ops = {};
  const needP = ctx => { if (!ctx.p) fail('還沒建立角色'); return ctx.p; };
  const pay = (p, cost) => {
    const lack = Object.keys(cost).filter(k => p.res[k] < cost[k]);
    if (lack.length) fail(lack.join('、') + '不足');
    for (const k in cost) p.res[k] -= cost[k];
  };

  O.register = (ctx, a) => {
    if (ctx.p) fail('你已經有角色了');
    const alias = String(a.alias || '').trim(), fac = a.fac;
    if (!/^[^\s/.\\$#\[\]]{2,8}$/.test(alias)) fail('名字要 2 到 8 個字，不能有空白或符號');
    if (!R.CAPITALS[fac]) fail('請選擇國家');
    const meta = ctx.meta; meta.aliases = meta.aliases || {}; meta.count = meta.count || { wei: 0, shu: 0, wu: 0 };
    if (meta.aliases[alias] || (R.LORD_NAMES && R.LORD_NAMES.has(alias))) fail('這個名字已經有人用了');
    const min = Math.min(...Object.values(meta.count));
    if (meta.count[fac] > min) fail(R.FAC_NAME[fac] + '目前人數較多，暫時鎖住了，請先加入人少的國家');
    const home = R.pickHome(fac, ctx.map, ctx.rnd);
    const p = R.bornPlayer(ctx.uid, alias, fac, home, ctx.now);
    ctx.map.t = ctx.map.t || {};
    ctx.map.t[R.key(...home)] = { o: ctx.uid, f: fac, a: alias, h: 1, np: ctx.now + R.NEWBIE_MS };
    meta.aliases[alias] = ctx.uid; meta.count[fac]++;
    ctx.p = p;
    return { home };
  };

  O.build = (ctx, a) => {
    const p = needP(ctx), id = a.id, B = R.BLD[id];
    if (!B) fail('沒有這個建築');
    if (p.queue.some(q => q.id === id)) fail('這個建築正在升級');
    if (p.queue.length >= R.QUEUE) fail('兩個建造佇列都在使用中');
    const lv = p.bld[id];
    if (lv >= R.bldMax(p, id)) fail(id === 'palace' ? '已達最高等級' : `要先把主城府升到 Lv${lv + 1}`);
    pay(p, R.bldCost(id, lv));
    const dur = Math.round(R.bldSec(id, lv, p, ctx.now) * 1000 / ctx.speed);
    p.queue.push({ id, to: lv + 1, start: ctx.now, end: ctx.now + dur });
    R.dqAdd(p, ctx.now, 'build');
    return { end: ctx.now + dur };
  };

  /** 派內政官：a.b＝哪棟建築、a.g＝哪位武將（空的＝調回來） */
  O.officer = (ctx, a) => {
    const p = needP(ctx), b = a.b, g = a.g || null; if (!R.OF[b]) fail('沒有這個建築'); if (p.bld.palace < R.OF_PALACE) fail(`主城府 Lv${R.OF_PALACE} 開放內政官`); if (!p.bld[b]) fail('先把這棟建築蓋起來');
    p.of = p.of || {}; if (!g) { delete p.of[b]; return { b }; }
    if (!p.gens[g]) fail('你還沒有這位武將'); if (p.squads.some(s => s.g.includes(g))) fail('他編在部隊裡，先換下來才能管內政');
    for (const k in p.of) if (p.of[k] === g) delete p.of[k]; p.of[b] = g; return { b, g, x: Math.round(R.ofc(p, b) * 100) };
  };
  R.BQ.forEach((q, i) => { q.r.tokens = Math.max(1, Math.round(R.BONDS[i].need.reduce((a, id) => a + R.GEN[id].s - 2, 0) / 2)); });
  /** 被編進部隊的武將，自動卸下內政官 */
  const offDuty = p => { if (p.of) for (const k in p.of) if (p.squads.some(s => s.g.includes(p.of[k]))) delete p.of[k]; };
  /** 兵營最多放多少兵：五隊全滿的量。平常換將碰不到，只是不讓人一直補兵、拆隊、再補，囤無限多的兵 */
  R.brkMax = p => R.troopCap(p) * (R.nx('drill') ? 18 : 15);
  O.setSquad = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, g = (a.g || []).slice(0, 3);
    if (i < 0 || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    const s = p.squads[i];
    if (s.st !== 'home') fail('部隊出征中，回城後才能調整');
    while (g.length < 3) g.push(null);
    const seen = new Set();
    g.forEach((id, j) => {
      if (!id) return;
      if (!p.gens[id]) fail('你還沒有這位武將');
      if (seen.has(id)) fail('同一位武將不能放兩次'); seen.add(id);
      p.squads.forEach((o, k) => { if (k !== i && o.g.includes(id)) fail(`${R.GEN[id].n} 已經在第${'一二三四五'[k]}隊`); });
    });
    const put = g.reduce((x, id, j) => x + (id ? 0 : s.tr[j]), 0); if (put && (p.brk || 0) + put > R.brkMax(p)) fail(`兵營最多放 ${R.brkMax(p).toLocaleString('en-US')} 兵，先把兵補給別的隊`);
    const c = R.costOf(g), mx = R.costMax(p);
    if (c > mx && c > R.costOf(s.g)) fail(`統御 ${c} 超過上限 ${mx}（升級主城府可以提高）`);
    if (a.fm !== undefined) { if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形'); s.fm = a.fm || null; }
    // 換人時，那個位置的兵力保留給新武將；位置空了，兵就回到兵營。剛放人進去的空位，先用兵營裡的兵補
    const old = s.g; let n = p.brk || 0; const n0 = n;
    g.forEach((id, j) => { if (!id) { n += s.tr[j]; s.tr[j] = 0; } }); const back = n - n0; let got = 0;
    g.forEach((id, j) => { if (id && !old[j]) { const x = Math.min(n, Math.max(0, R.troopCapG(p, id) - s.tr[j])); s.tr[j] += x; n -= x; got += x; } });
    if (R.nx('drill')) g.forEach((id, j) => { const m = id && id !== old[j] ? s.tr[j] - R.troopCapG(p, id) : 0; if (m > 0) { s.tr[j] -= m; n += m; } });      // 換上帶兵少的，多的回兵營
    if (n > 0) p.brk = n; else delete p.brk;
    s.g = g; offDuty(p);
    return { back, got };
  };

  /** 補滿這一隊要多少兵（need）：先用兵營裡的（own，不用錢），不夠的再花糧和木 */
  R.refillCost = (p, i, now) => {
    const s = p.squads[i];
    const need = s.g.reduce((a, id, j) => a + (id ? Math.max(0, R.troopCapG(p, id) - s.tr[j]) : 0), 0);
    const k = (1 - R.ofc(p, 'barracks')) * (1 - R.po(p, 'rf')) * R.tr(now, 'levy'), own = Math.min(need, p.brk || 0), buy = need - own; return { need, own, 糧: Math.ceil(buy * R.REFILL.糧 * k), 木: Math.ceil(buy * R.REFILL.木 * k) };
  };
  O.refill = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i];
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('部隊不在城內，不能補兵');
    const c = R.refillCost(p, i, ctx.now);
    if (!c.need) fail('兵力已經是滿的');
    pay(p, { 糧: c.糧, 木: c.木 });
    s.g.forEach((id, j) => { if (id) s.tr[j] = Math.max(s.tr[j], R.troopCapG(p, id)); }); if (c.own) { p.brk -= c.own; if (p.brk <= 0) delete p.brk; }
    p.refills = (p.refills || 0) + 1; R.dqAdd(p, ctx.now, 'refill');
    return { need: c.need, own: c.own };
  };

  O.march = (ctx, a) => {
    const ra = a.ra ? R.rallyOf(ctx.live, a.ra) || fail('這個集結已經結束了') : null, p = needP(ctx), i = a.i | 0, s = p.squads[i], to = ra ? ra.to : [(a.to || [])[0] | 0, (a.to || [])[1] | 0];
    if (ra && ra.f !== p.fac) fail('只能加入自己國家的集結');
    if (ra && ra.t <= ctx.now) fail('集結的部隊已經到了，下次早一點');
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('這一隊已經出征了');
    if (!s.g[0]) fail('這一隊沒有主將');
    if (s.tr[0] <= 0) fail('主將沒有兵，先補兵');
    if (s.tr.reduce((x, y) => x + y, 0) < 100) fail('兵力太少，先補兵');
    if (R.costOf(s.g) > R.costMax(p)) fail(`這一隊的統御超過上限 ${R.costMax(p)}，先換人`);
    if (to[0] < 0 || to[1] < 0 || to[0] >= R.COLS || to[1] >= R.ROWS) fail('目標超出地圖');
    if (R.wall(...to)) fail('這裡是高山大河，部隊過不去');
    const k = R.key(...to), own = (ctx.map.t || {})[k], raid = !!(own && own.h);
    if (own && own.o === p.uid) fail('這是你自己的土地');
    const no = R.whyNot(p, ctx.map, k, ctx.now, ctx.season); if (no) fail(no);
    const t = R.tile(...to);
    if (t.city && !ra && !R.siegeOpen(ctx.now, ctx.season, t.city.lv)) fail(`${t.city.name}的攻城時段是${R.SIEGE[t.city.lv].t}`);
    if (!raid && !ra && !R.frontier(p, ctx.map).has(k)) fail('只能進攻和你（或相連的盟友）領地相鄰的格子');      // 集結可以從盟友的前線出發
    if (!raid && !ra && !t.city && R.landN(p) >= R.landMax(p)) { const no2 = R.fullWhy(p, own, own ? R.landOn(ctx.map, own.o) : 0, ctx.now); if (no2) fail(no2); }
    if (!ra && Object.values(ctx.live.m || {}).concat(Object.values(p.hm || {})).some(m => m.u === p.uid && m.ph === 'go' && m.to[0] === to[0] && m.to[1] === to[1])) fail('已經有部隊在前往這一格');
    const hid = !!(own && p.sh && !ra), plan = R.marchPlan(p, i, to, ctx.now), ms = Math.round(plan.sec * 1000 / ctx.speed * (hid ? 1.3 : 1));
    const id = R.mid(ctx);
    // 打其他主公會先被對方發現，有最短行軍時間；回程照正常速度
    if (ra && ctx.now + ms > ra.t) fail(`這一隊走過去要 ${Math.ceil(ms / 1000)} 秒，趕不上集結了`);
    // 集結的隊伍一隊接一隊到，每隊差 0.7 秒，前一隊打傷的守軍後一隊接著打
    const t1 = ra ? ra.t + ra.n * 700 : ctx.now + (own ? Math.max(ms, R.warnMs(R.isAI(own.o), raid, ctx.season)) : ms), t2 = t1 + ms;
    if (own && R.curfew(t1)) fail('部隊抵達時已經宵禁了，早上 07:00 再出發');
    pay(p, { 糧: plan.grain });
    ctx.live.m = ctx.live.m || {};
    // live 是大家都讀得到的，只放別人本來就看得到的東西。第幾隊出去的看 squads[i].m；暗度陳倉的部隊整支記在自己的角色裡（p.hm），到了才公開
    const m = { id, u: p.uid, a: p.alias, f: p.fac, lead: s.g[0], from: p.home, to, t0: ctx.now, t1, t2, ph: 'go', tr: plan.troops }; if (hid) { (p.hm = p.hm || {})[id] = m; ctx.hide = { id, u: p.uid, t1 }; } else ctx.live.m[id] = m; if (a.dl) m.dl = 1; delete s.bl;
    if (own && !ra && !hid && !R.isAI(own.o) && R.miOn(ctx.meta, 'bluff')) { s.bl = a.b ? 1 : 0; m.tr = m.cl = R.claim(plan.troops, s.bl); }      // 吹牛：大家看得到的是他報的人數，真的有沒有吹牛只記在自己這裡
    if (ra) { R.tally(p, 'rally'); m.ra = ra.id; ra.n++; const u = ra.us[p.uid] = ra.us[p.uid] || { a: p.alias, n: 0 }; u.n++; if (p.ai) { u.ai = 1; if (u.n === 1) ra.ai = (ra.ai || 0) + 1; } }
    if (own) {
      if (R.ctHit) R.ctHit(ctx, p, own.o);      // 密約：簽了停戰還打，押金賠給他
      m.v = own.o; if (raid) { m.raid = 1; const d = R.day(ctx.now); p.rd = { d, n: R.raidsOut(p, ctx.now) + 1 }; }
      const mine = ctx.map.t[R.key(...p.home)]; if (mine && mine.np) delete mine.np;            // 主動攻擊別人，自己的新手保護就結束
      if (hid) { m.hid = 1; delete p.sh; } else if (!ra || ra.n === 1) (ctx.notes = ctx.notes || []).push({ uid: own.o, k: 'warn', ra: !!ra, cl: m.cl || 0, a: p.alias, f: p.fac, raid, name: raid ? '主城' : R.tileName(t), t1 });
    }
    if (R.kitLoad) R.kitLoad(p, s, !!(t.city && !raid));      // 商道：帶著金瘡藥、馬鎧、火油罐出發
    s.st = 'out'; s.m = id; s.back = t2; s.ok = false;
    R.dqAdd(p, ctx.now, 'march');
    return { id, t1, t2, grain: plan.grain };
  };

  /** 推播通知：登記這台裝置的通知權杖，或關閉通知 */
  O.setPush = (ctx, a) => {
    const p = needP(ctx), t = String(a.token || '').slice(0, 400);
    p.push = p.push || [];
    if (a.off) { p.pushOff = true; return {}; }
    if (!t) fail('沒有拿到通知權限');
    p.push = [t].concat(p.push.filter(x => x !== t)).slice(0, 5); p.pushOff = false;
    return {};
  };
  /** 上課和半夜的通知要不要先收著，下課再合併成一則 */
  O.setQuiet = (ctx, a) => { needP(ctx).quiet = !!a.on; return {}; };
  /** 派部隊去駐守／埋伏自己的土地 */
  O.garrison = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i], to = [(a.to || [])[0] | 0, (a.to || [])[1] | 0], k = R.key(...to), amb = !!a.amb;
    if (!s || i >= R.squadSlots(p)) fail('這一隊還沒解鎖');
    if (s.st !== 'home') fail('這一隊不在城內');
    if (!s.g[0]) fail('這一隊沒有主將');
    if (s.tr[0] <= 0) fail('主將沒有兵，先補兵');
    if (s.tr.reduce((x, y) => x + y, 0) < 100) fail('兵力太少，先補兵');
    if (R.costOf(s.g) > R.costMax(p)) fail(`這一隊的統御超過上限 ${R.costMax(p)}，先換人`);
    if (!p.land.includes(k)) fail('只能駐守自己的土地（主城不用駐守）');
    if (p.squads.some(o => o.st === 'gar' && o.at === k)) fail('這一格已經有部隊駐守了');
    if (amb && p.squads.filter(o => o.st === 'gar' && o.amb).length >= R.AMB_MAX) fail(`同時只能有 ${R.AMB_MAX} 隊埋伏，先撤回原本的埋伏`);
    const plan = R.marchPlan(p, i, to, ctx.now);
    pay(p, { 糧: plan.grain });
    s.st = 'gar'; s.at = k; s.amb = amb; s.m = null; s.back = 0; s.ok = false;
    s.arr = ctx.now + Math.round(plan.sec * 1000 / ctx.speed);
    if (!amb && ctx.map && ctx.map.t[k]) ctx.map.t[k].gd = 1;
    return { arr: s.arr, grain: plan.grain };
  };
  /** 撤回駐守／埋伏的部隊 */
  O.recall = (ctx, a) => {
    const p = needP(ctx), i = a.i | 0, s = p.squads[i];
    if (!s || s.st !== 'gar') fail('這一隊沒有在駐守');
    const k = s.at, ms = s.arr > ctx.now ? Math.max(1000, ctx.now - (s.arr - R.travelMs(p, i, k, ctx.speed))) : R.travelMs(p, i, k, ctx.speed);
    if (ctx.map && ctx.map.t[k] && ctx.map.t[k].o === p.uid) delete ctx.map.t[k].gd;
    R.sendHome(p, s, ctx.now, ms);
    return { back: s.back };
  };

  /* ================= 仇人與戰功 ================= */
  R.GRUDGE_MS = 24 * HOUR;
  /** 記仇：被誰打的、為了哪一塊地。反擊按鈕和復仇加成都看這裡 */
  R.foeAdd = (p, by, w, k, now) => {
    p.foes = p.foes || {}; const x = p.foes[by.uid] || { n: 0 };
    p.foes[by.uid] = { a: by.alias, f: by.fac, n: Math.min(9, x.n + 1), t: now, w, k };
    const ks = Object.keys(p.foes).sort((a, b) => p.foes[b].t - p.foes[a].t); for (const u of ks.slice(8)) delete p.foes[u];
  };
  /** 24 小時內被他打過：去找他算帳時士氣 +10，報仇成功戰功 ×1.5 */
  R.grudge = (p, uid, now) => { const x = (p.foes || {})[uid]; return !!(x && x.n > 0 && now - x.t < R.GRUDGE_MS); };
  R.MERIT = { land: lv => 10 + 4 * lv, gar: 1.5, raid: 60, def: lv => 12 + 4 * lv, amb: lv => 20 + 5 * lv, home: 50, npc: lv => Math.ceil(lv / 2), city: 80 };
  const merit = R.addMerit = (p, n) => { n = Math.round(n); p.mr = (p.mr || 0) + n; p.mt = (p.mt || 0) + n; return n; };   // mr 可以花的戰功、mt 本季累計

  /** 部隊抵達：打仗、換地主、寫戰報。ctx.others 要放目標格原本的主人 */
  O.resolve = (ctx, a) => {
    const hm = (ctx.p || {}).hm, h = hm && hm[a.id]; if (h && h.t1 <= ctx.now) { (ctx.live.m = ctx.live.m || {})[a.id] = h; delete hm[a.id]; if (!Object.keys(hm).length) delete ctx.p.hm; }      // 暗度陳倉的部隊到了：從這一刻起大家都看得到
    const m = (ctx.live.m || {})[a.id];
    if (!m || m.ph !== 'go' || m.t1 > ctx.now) return { skip: true };
    const p = ctx.p; if (!p || p.uid !== m.u) return { skip: true };
    if (R.isFake(p, m)) return R.feintEnd(ctx, m);
    const now = ctx.now, si = R.sqOf(p, m), s = p.squads[si], k = R.key(...m.to), t = R.tile(...m.to), map = ctx.map.t || {};
    if (!s) { delete ctx.live.m[a.id]; return { skip: true }; }      // 對不到部隊的行軍（資料壞掉）：收掉，不然會每分鐘錯一次、一直卡在地圖上
    const ownR = map[k], foe = ownR ? ctx.others[ownR.o] : null, raid = !!m.raid, name = raid ? `${ownR ? ownR.a : '敵軍'}的主城` : R.tileName(t);
    // 白跑一趟：盟友先拿下了、主城已經搬走、對方剛被別人搶過
    const miss = ownR && (ownR.o === p.uid || ownR.f === p.fac) ? '盟友已經先拿下這裡了，部隊原路返回' : ownR && R.allied(ctx.map, ownR.f, p.fac) ? `已經和${R.FAC_NAME[ownR.f]}結盟了，部隊原路返回` : raid && (!ownR || !ownR.h || !foe) ? '對方的主城已經不在這裡，部隊原路返回' : raid && ownR.rs > now ? `${ownR.a} 剛被別人劫掠過，城門緊閉，部隊原路返回` : '';
    if (miss) {
      m.ph = 'back'; m.win = false; s.ok = true;
      ctx.reports.push({ uid: p.uid, r: { t: now, kind: 'miss', tile: m.to, name, lv: t.lv, text: miss, mid: m.id } });
      return { win: false, taken: false, name, miss };
    }
    const A = R.squadUnits(p, si);
    // 劫掠主城：打城裡最強的一隊，沒人在家就打城防軍。土地：有駐守打駐守部隊，沒有就打屯田兵或原本的守軍
    const gi = raid ? R.homeSquad(foe, now) : foe ? R.garAt(foe, k, now) : -1, gs = gi >= 0 ? foe.squads[gi] : null, amb = !!(gs && !raid && gs.amb);
    if (gs && raid && gs.st === 'out') { gs.st = 'home'; gs.m = null; gs.back = 0; gs.ok = false; }
    const ruse = !!(raid && !gs && foe.em > now);      // 空城計：城裡沒人，但他不敢進來
    const G = gs ? null : raid ? R.militia(foe) : R.guardNow(R.guard(t, !!foe, foe ? foe.bld.wall : 0), ctx.live, k, now);
    const D = gs ? R.squadUnits(foe, gi) : G.units, form = [s.fm || null, gs ? gs.fm || null : G.form], fd = R.field(t, now), dist = R.way(p.home, m.to);
    if (!gs && !raid) R.npFix(A, p); if (s.ku && s.ku.mk) { const x = R.kitGuard(p, s); A.forEach(u => { u.grd = (u.grd || 0) - x; }); } const tr0 = s.tr.slice();
    if (raid) { fd.terr = '城池'; if (gs) D.forEach(u => { u.def *= 1 + foe.bld.wall * R.WALL_DEF * (1 + R.ofc(foe, 'wall')); }); }
    const RA = m.ra ? R.rallyOf(ctx.live, m.ra) : null, rn = RA ? RA.n : 1;      // 集結：不怕遠、人越多士氣越高
    const od = !raid && !!R.decreeAt(ctx.live, p.fac, k, now);      // 這裡是國家號令指定的城
    const bl = m.cl && foe ? { cl: m.cl, lie: s.bl ? 1 : 0, db: m.db ? 1 : 0 } : null, bm = bl ? R.bluffMor(bl.lie, bl.db) : [0, 0]; if (bl) (ctx.mev = ctx.mev || []).push({ k: 'br', a: p.uid, b: foe.uid, cl: bl.cl, lie: bl.lie, db: bl.db });
    const rev = !!(foe && R.grudge(p, foe.uid, now)), seed = Math.floor(ctx.rnd() * 2 ** 31);
    const b = R.battle(A, D, seed, R.fightOpt(p, t, { own: ownR, raid, ra: m.ra ? rn : 0, dist, form, rev, dl: m.dl, amb, ds: gs ? { starve: foe.starve, mo: R.po(foe, 'mo') } : null, ruse, bm }, ctx.live, ctx.meta, now));
    { const e = b.log.find(x => x.k === 'duel'); if (e && e.v === 1) R.tally(p, 'duel'); else if (e && e.v === 2 && gs) R.tally(foe, 'duel'); }
    // 兵力結算
    b.a.forEach(u => { const j = A.find(x => x.id === u.id).slot; s.tr[j] = u.end; });
    if (gs) b.d.forEach(u => { const j = D.find(x => x.id === u.id).slot; gs.tr[j] = u.end; });
    else if (!raid) {
      // 沒打下來：守軍的傷亡會留一陣子，可以派下一隊接力
      ctx.live.sg = ctx.live.sg || {}; const thin = t.city ? R.cityThin(ctx.live, k, now, t.city.lv) : 1;
      if (b.win) delete ctx.live.sg[k];
      else { const full = R.guard(t, !!foe, foe ? foe.bld.wall : 0).units, r = [0, 0, 0]; b.d.forEach((u, i) => { const j = D[i].slot; r[j] = Math.round(u.end / (full[j].troops * thin) * 1000) / 1000; }); ctx.live.sg[k] = { e: now + R.GUARD_REST[t.city ? 1 : 0] / (t.city ? 1 : ctx.speed), r }; }
    }
    let taken = false, find = '', swap = null, full = 0, loot = null, chase = 0, stolen = null, mr = 0, mrD = 0, siege = null;
    const lv = raid ? Math.max(3, foe.bld.palace) : t.lv, take = (from, to, n, r) => { from.res[r] -= n; to.res[r] = Math.min(Math.max(R.cap(to), to.res[r]), to.res[r] + n); };
    if (b.win) {
      if (raid) {
        // 搶走倉庫保護量以上的一部分，搬得走多少看剩下的兵
        stolen = {}; let bag = s.tr.reduce((x, y) => x + y, 0) * 4;
        for (const r of RES) { const n = Math.min(Math.floor(bag), Math.floor(Math.max(0, foe.res[r] - R.raidKeep(foe)) * R.RAID_TAKE)); if (n > 0) { take(foe, p, n, r); stolen[r] = n; bag -= n; } }
        const d = R.day(now); foe.rb = foe.rb && foe.rb.d === d ? { d, n: foe.rb.n + 1 } : { d, n: 1 };
        ownR.rs = foe.rb.n >= R.RAID_DAY ? now + (31 * HOUR - ((now + 8 * HOUR) % (24 * HOUR))) : now + R.RAID_SAFE;    // 搶滿三次就保護到隔天早上 07:00
        loot = { coin: 80 + 30 * foe.bld.palace, tp: 6 + foe.bld.palace, items: {}, xt: 5 }; const gb = R.gearDrop({ lv: Math.min(9, foe.bld.palace), terr: t.terr, night: fd.night, raid: 1, lucky: R.tr(now, 'relic') }, ctx.rnd); if (gb) loot.gear = [gb];
        if (R.gpRaid) { const g = R.gpRaid(p, foe); if (g) loot.gp = g; } R.tally(p, 'raid'); mr = R.MERIT.raid; R.foeAdd(foe, p, 'raid', k, now);
      } else {
        if (t.city) { siege = R.cityStrike(ctx, { p, foe, k, t, rn, od, left: s.tr.reduce((x, y) => x + y, 0), ku: s.ku ? R.kitSiege(p, s) : 1 }); taken = siege.fall; }
        else {
          const max = R.landN(p) >= R.landMax(p), out = max && foe && !R.fullWhy(p, ownR, R.landN(foe), now) ? R.swapOut(p, k, ctx.map) : null;      // 滿了：打贏別國的地就換一塊
          if (max && !out) full = 1; else {
          if (foe) foe.land = foe.land.filter(x => x !== k);
          map[k] = { o: p.uid, f: p.fac, a: p.alias };
          if (out) { p.land = p.land.filter(x => x !== out); delete map[out]; const d = R.day(now); p.sw = { d, n: (p.sw && p.sw.d === d ? p.sw.n : 0) + 1 }; swap = { k: out, n: R.tileName(R.tile(...R.unkey(out))), left: R.swapLeft(p, now) }; }
          p.land.push(k); taken = true; if (t.poi && !(p.poi = p.poi || {})[k]) { p.poi[k] = 1; find = t.poi; }
          }
        }
        if (gs) { R.sendHome(foe, gs, now, R.travelMs(foe, gi, k, ctx.speed)); if (!taken && map[k]) delete map[k].gd; }
        loot = R.loot(t.city ? Object.assign({}, t, { city: null }) : t, ctx.rnd, fd.night, R.tr(now, 'relic'));      // 攻城的大獎在破城那一刻照貢獻分
        if (find === 'v') loot.tokens = 2; if (find === 'g') { const q = ctx.rnd() < 0.3 ? 4 : 3, l = R.GEAR_IDS.filter(x => R.GEAR[x].q === q); loot.gear = (loot.gear || []).concat([l[Math.floor(ctx.rnd() * l.length)]]); }
        mr = foe ? R.MERIT.land(lv) * (gs ? R.MERIT.gar : 1) : R.MERIT.npc(lv);
        if (foe) R.foeAdd(foe, p, t.city && !taken ? 'try' : 'land', k, now);
      }
      p.wins = (p.wins || 0) + 1; R.dqAdd(p, now, 'win');
      { const n = (l, k) => l.reduce((x, u) => x + (u[k] || 0), 0), sa = n(b.a, 'start'); if (sa < n(b.d, 'start') * .7) R.tally(p, 'few'); if (lv >= 4 && sa - n(b.a, 'end') <= sa * .02) R.tally(p, 'clean'); }
      A.forEach(u => { const g = p.gens[u.id]; g.exp = Math.round((g.exp || 0) + 40 * lv * (gs ? 1.5 : 1) * (1 + R.ofc(p, 'drill') + R.po(p, 'xp')) * R.tr(now, 'drill')); });
      if (od) mr *= R.DEC.mr;
      if (rev) { mr *= 1.5; loot.coin += 100; const x = p.foes[foe.uid]; if (--x.n <= 0) delete p.foes[foe.uid]; }
      loot.coin *= R.tr(now, 'bounty'); loot.tp *= R.tr(now, 'study'); mr *= R.tr(now, 'merit');
      p.coin = (p.coin || 0) + loot.coin; p.tp = (p.tp || 0) + loot.tp; p.bag = p.bag || {};
      for (const id in loot.items) p.bag[id] = (p.bag[id] || 0) + loot.items[id];
      R.giveReward(p, { xt: loot.xt, bp: loot.bp, gear: loot.gear, tokens: loot.tokens });
      mr = merit(p, mr); if (R.orbDrop(p, foe, { gar: gs, raid }, now, ctx.rnd)) (loot.items = loot.items || {}).orb = 1;
    } else {
      A.forEach(u => { const g = p.gens[u.id]; g.exp = (g.exp || 0) + (b.draw ? 20 : 10) * lv; }); if (!b.draw) R.tally(p, 'lose');
      if (amb && !b.draw) {
        // 中了埋伏：被追殺折損兵力，資源也被搶走一部分
        s.tr = s.tr.map(x => { const d = Math.floor(x * R.AMB_CHASE); chase += d; return x - d; });
        stolen = {};
        for (const r of RES) { const n = Math.min(R.ambMax(p), Math.floor(p.res[r] * R.AMB_STEAL)); if (n > 0) { take(p, foe, n, r); stolen[r] = n; } }
      }
      if (foe && !b.draw && gs) R.tally(foe, amb ? 'amb' : 'def');
      if (foe && !b.draw && gs) mrD = merit(foe, (raid ? R.MERIT.home : amb ? R.MERIT.amb(lv) : R.MERIT.def(lv)) * R.tr(now, 'merit'));
      if (foe) R.foeAdd(foe, p, 'try', k, now);
    }
    if (gs) D.forEach(u => { const g = foe.gens[u.id]; if (g) g.exp = (g.exp || 0) + Math.round((b.win ? 10 : 30) * lv * (1 + R.po(foe, 'xp'))); });
    if (foe && foe.ai && R.aiHit) R.aiHit(foe, p, now, ctx.rnd);        // 諸侯被打，會提早行動
    let heal = 0; if (s.ku) { const h = b.win ? R.kitHeal(p, s) : 0; if (h) { s.tr = s.tr.map((x, j) => { const n = Math.floor(Math.max(0, tr0[j] - x) * h); heal += n; return x + n; }); m.t2 = now + Math.max(1000, Math.round((m.t2 - now) / 2)); s.back = m.t2; } }
    const ku = s.ku ? Object.keys(s.ku) : null; delete s.ku;
    m.ph = 'back'; m.win = b.win; m.draw = b.draw;
    R.drKill(p, b, 0, foe, now); if (gs) R.drKill(foe, b, 1, p, now);      // 養兵：殺敵數
    s.ok = true;
    // 這一季的個人紀錄（季末回顧與大獎）
    if (R.ssBattle) { const got = stolen ? Object.values(stolen).reduce((x, y) => x + y, 0) : 0; R.ssBattle(p, b, 0, { win: b.win, n: raid ? foe.alias : name, foe, sl: b.win ? got : 0 }); if (gs) R.ssBattle(foe, b, 1, { win: !b.win && !b.draw, n: p.alias, foe: p, sl: b.win ? 0 : got }); }
    const gar = gs ? { amb, a: foe.alias, f: foe.fac, home: raid } : null, by = { a: p.alias, f: p.fac, u: p.uid }, q = R.lordQuote ? R.lordQuote(p, foe, b, ctx.rnd) : null;
    const rep = { t: now, kind: raid ? 'raid' : 'attack', tile: m.to, name, lv, win: b.win, draw: b.draw, taken, ruse, rounds: b.rounds, a: b.a, d: b.d, foe: ownR ? { a: ownR.a, f: ownR.f, u: ownR.o } : null, bt: R.packBattle(b, form, fd), guard: G ? G.name : null, mid: m.id, loot, city: !!t.city, gar, chase, stolen, mr, rev, q, siege, bl, rn: m.ra ? rn : 0, od: od ? 1 : 0, find: find || null, swap, full }; if (ku) { rep.ku = ku; if (heal) rep.heal = heal; }
    // 有真人參與的大事才寫進「天下大事」
    if (!(p.ai && foe && foe.ai)) { if (raid && b.win) R.worldLog(ctx, { k: 'raid', f: p.fac, a: p.alias, b: foe.alias, at: m.to }); else if (amb && !b.win && !b.draw) R.worldLog(ctx, { k: 'amb', f: foe.fac, a: foe.alias, b: p.alias, c: name, at: m.to }); }
    ctx.reports.push({ uid: p.uid, r: rep });
    if (foe && (gs || raid)) ctx.reports.push({ uid: foe.uid, r: Object.assign({}, rep, { kind: raid ? 'raided' : 'defend', by, swap: null, full: 0, loot: null, dwin: !b.win && !b.draw, mr: mrD, rev: false }) });
    else if (foe && taken) ctx.reports.push({ uid: foe.uid, r: Object.assign({}, rep, { kind: 'lost', by, swap: null, full: 0, bt: null, loot: null, mr: 0, rev: false }) });
    return { win: b.win, taken, name, loot, raid, swap };
  };

  /** 戰鬥過程壓成一個字串存（Firestore 不會幫每個欄位建索引，省空間也比較快） */
  R.packBattle = (b, form, fd) => JSON.stringify({ log: b.log, stat: b.stat, fac: b.fac, mor: b.mor, why: b.why, rounds: b.rounds, form, terr: fd.terr, wx: fd.wx, wx2: b.wx, night: !!fd.night, mor0: b.mor0 });
  R.unpackBattle = rep => { try { return typeof rep.bt === 'string' ? JSON.parse(rep.bt) : null; } catch (e) { return null; } };

  /** 清掉已經回城的行軍、已經養好傷的守軍 */
  O.cleanLive = ctx => { let n = 0;
    for (const k in (ctx.live.ct || {})) if (ctx.now - ctx.live.ct[k].t > R.CITY_REST) { delete ctx.live.ct[k]; n++; }
    for (const id in (ctx.live.ra || {})) if (ctx.live.ra[id].t + 5 * 60e3 < ctx.now) { delete ctx.live.ra[id]; n++; }
    for (const k in (ctx.live.sg || {})) if (ctx.live.sg[k].e <= ctx.now) { delete ctx.live.sg[k]; n++; }
    for (const f in (ctx.live.od || {})) if (ctx.live.od[f].e <= ctx.now) { delete ctx.live.od[f]; n++; }
    for (const id in (ctx.live.m || {})) { const m = ctx.live.m[id]; if (m.ph === 'back' && m.t2 <= ctx.now) { delete ctx.live.m[id]; n++; } } return n; };

  O.recruit = (ctx, a) => {
    const p = needP(ctx), n = a.n === 10 ? 10 : 1, open = R.bannersAt(ctx.now), bn = open.find(b => b.id === a.b) || open[0];
    if (a.b && bn.id !== a.b && R.BANNERS.some(b => b.id === a.b)) fail('這個卡池剛結束，換新的一檔了');
    if (p.tokens < n) fail('招募令不足');
    p.tokens -= n;
    const out = [];
    for (let i = 0; i < n; i++) {
      let id;
      if (n === 10 && p.first10 && i === 9 && !out.some(x => R.GEN[x].s === 5)) { p.pity = R.PITY - 1; id = R.roll(p, ctx.rnd, false, bn.feat); }
      else id = R.roll(p, ctx.rnd, n === 10 && i === 9 && !out.some(x => R.GEN[x].s >= 4), bn.feat);
      out.push(id); if (p.pity > ((p.ct || {}).dry || 0)) { p.ct = p.ct || {}; p.ct.dry = p.pity; }
    }
    if (out.filter(x => R.GEN[x].s === 5).length > 1) R.tally(p, 'gold2');
    if (n === 10) p.first10 = false;
    p.pulls = (p.pulls || 0) + n; R.dqAdd(p, ctx.now, 'pull', n);
    const res = out.map(id => { const had = !!p.gens[id]; if (had) p.gens[id].n++; else p.gens[id] = R.newGen(); return { id, dup: had }; });
    return { res, pity: p.pity, tokens: p.tokens };
  };

  O.awaken = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g];
    if (!g) fail('你還沒有這位武將');
    const up = g.up || 0;
    if (up >= R.UP_MAX) fail('已經突破到最高階');
    const need = R.UP_COST[up];
    if (R.soulsOf(g) < need) fail(`將魂不足，需要 ${need} 個（重複招募到同一位武將就會得到將魂）`);
    g.up = up + 1;
    return { g: a.g, up: g.up };
  };
  /** 偵查敵方玩家：要有密探所，花一點糧草 */
  R.SCOUT_GRAIN = 500;
  O.scout = (ctx, a) => {
    const p = needP(ctx), k = R.key((a.to || [])[0] | 0, (a.to || [])[1] | 0), o = (ctx.map.t || {})[k];
    if (!p.bld.spy) fail('要先在主城蓋密探所');
    if (!o || o.o === p.uid) fail('這裡沒有可以偵查的敵人');
    const foe = ctx.others[o.o]; if (!foe) fail('找不到這位主公');
    pay(p, { 糧: R.SCOUT_GRAIN });
    const pw = foe.squads.map((s, i) => s.g[0] ? R.power(R.squadUnits(foe, i), foe.starve) : 0), home = !!o.h;
    // 對方正在用空城計：看到的是他最強的一隊滿兵守在城裡
    const fool = home && foe.em > ctx.now, bi = fool ? pw.indexOf(Math.max(...pw)) : -1, gi = fool ? bi : home ? R.homeSquad(foe, ctx.now) : R.garAt(foe, k, ctx.now), gs = gi >= 0 ? foe.squads[gi] : null, fog = R.wxAt(ctx.now).id === 'fog', deep = p.bld.spy >= 3 && !fog, M = home && !gs ? R.militia(foe) : null;
    const U = gs ? R.squadUnits(foe, gi, fool) : M ? M.units : []; if (home && gs) U.forEach(u => { u.def *= 1 + foe.bld.wall * R.WALL_DEF * (1 + R.ofc(foe, 'wall')); });
    // 密探所 Lv3 以上可以看到戰法；大霧天只看得到主將。埋伏永遠看不到
    const gar = (gs && (home || !gs.amb)) || M ? {
      power: R.power(U, foe.starve), lead: gs ? gs.g[0] : null, name: M ? M.name : null, troops: U.reduce((x, u) => x + u.troops, 0), form: fog ? undefined : gs ? gs.fm || null : M.form, fog, deep: deep || !!M,
      units: fog ? null : U.map(u => ({ id: u.id, n: u.name, tp: u.tp, lv: u.lv, tr: u.troops, tac: deep || M ? u.tac.map(x => [x.id, x.lv]) : null, st: deep || M ? [u.atk, u.int, u.def, u.spd].map(Math.round) : null, dmg: u.dmg, slot: u.slot }))
    } : null;
    // 偵查主城：順便估一下能搶多少、有幾隊在外面
    const loot = home ? Object.fromEntries(RES.map(r => [r, Math.floor(Math.max(0, foe.res[r] - R.raidKeep(foe)) * R.RAID_TAKE)])) : null;
    return { tile: k, gar, home, loot, out: fool ? 0 : foe.squads.filter(s => s.g[0] && s.st !== 'home').length, alias: foe.alias, fac: foe.fac, land: foe.land.length, palace: foe.bld.palace, wall: foe.bld.wall, best: Math.max(0, ...pw), squads: pw.filter(Boolean).length, troops: R.troopsOf(foe), gens: Object.keys(foe.gens).length, starve: !!foe.starve, lead: (foe.squads[0] || {}).g ? foe.squads[0].g[0] : null };
  };

  /* ================= 戰法、加點、傳承 ================= */
  R.TAC_PTS = { S: 60, A: 25, B: 8 };      // 已經會的戰法再傳承一次，換成戰法點
  R.RESET_COIN = 300;
  const busy = (p, id) => p.squads.some(s => s.st !== 'home' && s.g.includes(id));
  const needG = (p, id) => { const g = p.gens[id]; if (!g) fail('你還沒有這位武將'); if (busy(p, id)) fail(`${R.GEN[id].n}出征中，回城後才能調整`); return g; };
  /** 這個戰法現在裝在誰身上 */
  R.tacOwner = (p, t) => Object.keys(p.gens).find(id => (p.gens[id].t || []).includes(t)) || null;
  /** 分配屬性點：a.pt＝[武, 智, 統, 速] 的新總量 */
  O.addPt = (ctx, a) => {
    const p = needP(ctx), g = needG(p, a.g), pt = [0, 1, 2, 3].map(i => Math.max(0, (a.pt || [])[i] | 0)), sum = pt.reduce((x, y) => x + y, 0), mx = R.ptsOf(R.genLv(g.exp));
    if (sum > mx) fail(`屬性點不夠，目前只有 ${mx} 點`);
    if (pt.some((v, i) => v < g.pt[i])) { if ((p.coin || 0) < R.RESET_COIN) fail(`洗點需要 ${R.RESET_COIN} 銅幣`); p.coin -= R.RESET_COIN; }
    g.pt = pt; return { g: a.g, pt };
  };
  /** 裝上／卸下戰法。同一個戰法同時只能一位武將用，裝到別人身上會自動從原本的人卸下 */
  O.equip = (ctx, a) => {
    const p = needP(ctx), g = needG(p, a.g), i = a.i | 0, t = a.t || null;
    if (i < 0 || i > 1) fail('沒有這個戰法欄');
    if (R.genLv(g.exp) < R.TAC_SLOT_LV[i]) fail(`武將 Lv${R.TAC_SLOT_LV[i]} 才會開啟這個戰法欄`);
    if (t) {
      if (!p.tac[t]) fail('還沒學會這個戰法');
      const o = R.tacOwner(p, t);
      if (o) { if (o !== a.g && busy(p, o)) fail(`${R.TAC[t].n}正裝在出征中的${R.GEN[o].n}身上`); const og = p.gens[o]; og.t = og.t.map(x => x === t ? null : x); }
    }
    g.t = g.t || [null, null]; g.t[i] = t; return { g: a.g, i, t };
  };
  /** 戰法升級：a.t＝可學戰法，或 a.g＝武將的自帶戰法 */
  O.tacUp = (ctx, a) => {
    const p = needP(ctx), id = a.g ? R.innate(a.g) : a.t, T = R.TAC[id];
    if (!T) fail('沒有這個戰法');
    const g = a.g ? p.gens[a.g] : null; if (a.g && !g) fail('你還沒有這位武將'); if (!a.g && !p.tac[id]) fail('還沒學會這個戰法');
    const lv = a.g ? g.il || 1 : p.tac[id]; if (lv >= R.TAC_MAX) fail('已經滿級了');
    const c = R.tacUpCost(id, lv); if ((p.tp || 0) < c) fail(`戰法點不足，需要 ${c} 點`);
    p.tp -= c; if (a.g) g.il = lv + 1; else p.tac[id] = lv + 1;
    return { id, lv: lv + 1 };
  };
  /** 重置戰法：退回 80% 戰法點 */
  O.tacReset = (ctx, a) => {
    const p = needP(ctx), id = a.g ? R.innate(a.g) : a.t, g = a.g ? p.gens[a.g] : null;
    if (!R.TAC[id] || (a.g ? !g : !p.tac[id])) fail('沒有這個戰法');
    const lv = a.g ? g.il || 1 : p.tac[id]; if (lv <= 1) fail('這個戰法還沒升過級');
    const back = Math.floor(R.tacSpent(id, lv) * 0.8); p.tp += back; if (a.g) g.il = 1; else p.tac[id] = 1;
    return { id, back };
  };
  /** 傳承：拆一個將魂，學會那位武將的戰法；已經會了就換成戰法點 */
  O.inherit = (ctx, a) => {
    const p = needP(ctx), g = p.gens[a.g], n = Math.max(1, Math.min(50, a.n | 0 || 1)); if (!g) fail('你還沒有這位武將');
    if (R.soulsOf(g) < n) fail('將魂不足（重複招募到同一位武將就會得到將魂）');
    const t = R.INHERIT[a.g], q = R.TAC[t].q; let tp = 0, fresh = false;
    for (let i = 0; i < n; i++) { g.n--; if (p.tac[t]) tp += R.TAC_PTS[q]; else { p.tac[t] = 1; fresh = true; } }
    p.tp = (p.tp || 0) + tp; return { t, fresh, tp };
  };

  /* ================= 百戰試煉 =================
   * 單人關卡：雙方兵力由關卡指定，不會損兵，可以一直重打。等級、戰法、加點、陣形用自己的。 */
  R.trialTop = p => { const s = (p.trial || {}).s || {}; let n = 0; while (s[n + 1]) n++; return n; };
  R.trialUnits = (p, g, tr) => {
    const ids = g.filter(Boolean), bond = R.bondFx(ids), tb = tro(p);
    return g.map((id, j) => { if (!id) return null; const o = p.gens[id] || {}, lv = R.genLv(o.exp); return R.mkUnit(id, { lv, up: o.up, sk: o.sk, pt: o.pt, il: o.il, tac: (o.t || []).map((t, k) => t && lv >= R.TAC_SLOT_LV[k] ? [t, p.tac[t] || 1] : null), troops: tr, bond, gear: R.gearOf(p, id), tro: tb }, j); }).filter(Boolean);
  };
  R.TRIAL_FREE = 20; R.TRIAL_FAILS = 10;
  /** 今天在第三章以後輸了幾次 */
  R.trialFail = (p, now) => { const d = R.day(now), x = (p.trial || {}).fd; return x && x.d === d ? x : { d, n: 0 }; };
  /** 修羅場：打本週這座塔的下一層。ctx.as＝world/asura 文件 */
  O.asura = (ctx, a) => {
    const p = needP(ctx), doc = ctx.as; if (!R.asOpen(p)) fail(`通過百戰試煉第 ${R.AS.open} 關就開放`); if (!doc || doc.wk !== R.week(ctx.now)) fail('修羅場剛換新，請重新整理');
    const me = R.asMe(p, ctx.now), f = me.n + 1, S = R.asuraS(doc.wk, f), g = [0, 1, 2].map(i => (a.g || [])[i] || null); if (a.n && (a.n | 0) !== f) fail('這一層已經通過了');
    if (me.f >= R.AS.tries) fail(`今天的 ${R.AS.tries} 次戰敗機會用完了，明天再來`);
    const why = R.trialBan(p, S, g); if (why) fail(why); if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形');
    const b = R.battle(R.trialUnits(p, g, S.tr), R.trialFoes(S), Math.floor(ctx.rnd() * 2 ** 31), R.trialOpt(S, a.fm)), got = [], exp = b.win ? 100 + f * 20 : 15 + f * 2; if (me.sk) { const r = R.asSkip(me.sk); R.giveReward(p, r); got.push(r); me.sk = 0; }
    if (b.win) { me.n = f; p.ct = p.ct || {}; p.ct.as = Math.max(p.ct.as || 0, f); const r = R.asReward(f); R.giveReward(p, r); got.push(r); doc.s[p.uid] = { a: p.alias, f: p.fac, n: f, t: ctx.now, g }; } else me.f++;
    p.as = me; R.dqAdd(p, ctx.now, 'trial'); g.forEach(id => { if (id) p.gens[id].exp = (p.gens[id].exp || 0) + exp; }); const l = R.asRank(doc);
    return { as: 1, n: f, win: b.win, draw: b.draw, star: 0, got, exp, left: R.AS.tries - me.f, rank: l.findIndex(x => x.u === p.uid) + 1, of: l.length, rounds: b.rounds, a: b.a, d: b.d, bt: R.packBattle(b, [a.fm || null, S.form], S) };
  };
  /** 領上週修羅場的名次獎勵 */
  O.asClaim = ctx => {
    const p = needP(ctx), v = ctx.as && ctx.as.last, rk = v && v.s[p.uid]; if (!rk) fail('上週沒有參加修羅場'); const me = R.asMe(p, ctx.now); if (me.cl === v.wk) fail('上週的名次獎勵領過了');
    const r = R.asRankReward(rk, v.n); me.cl = v.wk; p.as = me; R.giveReward(p, r); return { rank: rk, of: v.n, r };
  };
  O.trial = (ctx, a) => {
    const p = needP(ctx), n = a.n | 0, S = R.TRIALS[n - 1], g = [0, 1, 2].map(i => (a.g || [])[i] || null);
    if (!S) fail('沒有這一關');
    if (n > R.trialTop(p) + 1) fail('要先通過前一關');
    // 第三章起每天只有 10 次戰敗的機會（打贏不扣）：靠換隊伍、練功過關，不是靠一直重打
    const TD = R.trialFail(p, ctx.now); if (n > R.TRIAL_FREE && TD.n >= R.TRIAL_FAILS) fail(`第三章以後，今天的 ${R.TRIAL_FAILS} 次戰敗機會用完了。先去練功，明天再來`);
    const why = R.trialBan(p, S, g); if (why) fail(why);
    if (a.fm && !p.forms.includes(a.fm)) fail('還沒學會這個陣形');
    const A = R.trialUnits(p, g, S.tr), E = R.trialFoes(S), seed = Math.floor(ctx.rnd() * 2 ** 31);
    const b = R.battle(A, E, seed, R.trialOpt(S, a.fm)), star = R.trialStar(S, b, g), T = p.trial, old = T.s[n] || 0, got = [];
    R.dqAdd(p, ctx.now, 'trial'); T.c = (T.c || 0) + 1; if (!b.win && n > R.TRIAL_FREE) { TD.n++; T.fd = TD; }
    if (star > old) { for (let i = old + 1; i <= star; i++) { const r = R.trialReward(S, i); R.giveReward(p, r); got.push(r); } T.s[n] = star; }
    // 每一場都有一點經驗，第一次通關給很多
    const exp = b.win ? (old ? 20 : 120) + n * (old ? 6 : 40) : 10 + n * 2;
    g.forEach(id => { if (id) p.gens[id].exp = (p.gens[id].exp || 0) + exp; });
    return { n, win: b.win, draw: b.draw, star, old, got, exp, rounds: b.rounds, a: b.a, d: b.d, bt: R.packBattle(b, [a.fm || null, S.form], S) };
  };

  O.claimDaily = (ctx, a) => {
    const p = needP(ctx), st = R.dqState(p, ctx.now).find(x => x.q.id === a.id);
    if (!st) fail('沒有這個每日任務');
    if (st.done) fail('今天已經領過了');
    if (st.cur < st.q.need) fail('任務還沒完成');
    dqDay(p, ctx.now).got[st.q.id] = true; R.giveReward(p, st.q.r);
    return { id: st.q.id, r: st.q.r };
  };
  O.claimQuest = (ctx, a) => {
    const p = needP(ctx), q = R.QUESTS.find(x => x.id === a.id) || R.BQ.find(x => x.id === a.id);
    if (!q) fail('沒有這個目標');
    p.quests = p.quests || {};
    if (p.quests[q.id]) fail('這個目標的獎勵已經領過了');
    if (q.cur(p) < q.need) fail('目標還沒完成');
    p.quests[q.id] = true; R.giveReward(p, q.r);
    return { id: q.id, r: q.r };
  };
  O.setAvatar = (ctx, a) => {
    const p = needP(ctx);
    if (!p.gens[a.g]) fail('只能用已經擁有的武將當頭像');
    p.avatar = a.g; return { avatar: a.g };
  };
  R.RENAME_COST = 500;
  O.rename = (ctx, a) => {
    const p = needP(ctx), alias = String(a.alias || '').trim(), meta = ctx.meta;
    if (!/^[^\s/.\\$#\[\]]{2,8}$/.test(alias)) fail('名字要 2 到 8 個字，不能有空白或符號');
    if (alias === p.alias) fail('跟現在的化名一樣');
    meta.aliases = meta.aliases || {};
    if ((meta.aliases[alias] && meta.aliases[alias] !== p.uid) || (R.LORD_NAMES && R.LORD_NAMES.has(alias))) fail('這個名字已經有人用了');
    const cost = (p.renamed || 0) ? R.RENAME_COST : 0;
    if ((p.coin || 0) < cost) fail(`改名需要 ${cost} 銅幣`);
    p.coin -= cost; p.renamed = (p.renamed || 0) + 1;
    delete meta.aliases[p.alias]; meta.aliases[alias] = p.uid;
    for (const k in (ctx.map.t || {})) if (ctx.map.t[k].o === p.uid) ctx.map.t[k].a = alias;
    p.alias = alias;
    return { alias, cost };
  };
  /** 國家俸祿：自己國家佔的城越多，每天領補給時多領越多 */
  R.salary = (map, p) => { const o = { n: 0, coin: 0, 糧: 0 }; for (const c of R.CITIES) { const x = ((map && map.t) || {})[R.key(c.c, c.r)]; if (x && x.f === p.fac) { o.n++; o.coin += 24 * c.lv; o.糧 += Math.max(800, R.hourOf(p, '糧', .1)) * c.lv; } } return o; };
  O.daily = ctx => {
    const p = needP(ctx), d = R.day(ctx.now);
    if (p.daily === d) fail('今天的補給已經領過了，明天再來');
    p.ct = p.ct || {}; p.ct.ds = p.daily === R.day(ctx.now - 864e5) ? (p.ct.ds || 1) + 1 : 1; p.ct.log = Math.max(p.ct.log || 0, p.ct.ds);
    p.daily = d; p.tokens += R.DAILY.tokens; const dc = R.DAILY.coin * (1 + R.po(p, 'dy')); p.coin = (p.coin || 0) + dc; p.bag = p.bag || {};
    for (const id in R.DAILY.items) p.bag[id] = (p.bag[id] || 0) + R.DAILY.items[id];
    const pay = R.salary(ctx.map, p); if (pay.n) { p.coin += pay.coin; p.res.糧 = Math.max(p.res.糧, Math.min(R.cap(p), p.res.糧 + pay.糧)); }
    const ti = R.titleOf(ctx.meta, p.uid); if (ti) p.coin += R.TITLE_COIN[ti]; if (ti === 1) p.ct.t1 = 1;
    return Object.assign({ pay, ti }, R.DAILY, { coin: dc });
  };
  O.buy = (ctx, a) => {
    const p = needP(ctx), it = R.SHOP.find(x => x.id === a.id), n = Math.max(1, Math.min(10, a.n | 0 || 1));
    if (!it) fail('沒有這個商品');
    if (R.shopLeft(p, ctx.now, it.id) < n) fail('今天的購買次數用完了');
    const cost = R.price(it, ctx.now) * n;
    if ((p.coin || 0) < cost) fail('銅幣不足');
    p.coin -= cost; const sh = shopDay(p, ctx.now); sh.bought[it.id] = (sh.bought[it.id] || 0) + n;
    if (it.id === 'token') p.tokens += n; else { p.bag = p.bag || {}; p.bag[it.id] = (p.bag[it.id] || 0) + n; }
    return { id: it.id, n, coin: p.coin };
  };
  O.useItem = (ctx, a) => {
    const p = needP(ctx), id = a.id, it = R.ITEMS[id], n = Math.max(1, Math.min(99, a.n | 0 || 1));
    if (!it) fail('沒有這個道具'); if (it.mat) fail('這是材料，升六星、突破、衝七星的時候會用到');
    p.bag = p.bag || {};
    if ((p.bag[id] || 0) < n) fail(it.n + '不夠');
    let out = {};
    if (it.min) {
      const q = p.queue[0]; if (!q) fail('建造佇列是空的，先去主城升級建築');
      q.end = Math.max(ctx.now, q.end - it.min * 60000 * n);
      out = { end: q.end, id: q.id };
    } else if (it.res) {
      const v = R.itemRes(p, id) * n; p.res[it.res] += v; out = { res: it.res, v };
    } else if (it.exp) {
      const g = p.gens[a.g]; if (!g) fail('請選擇一位武將');
      const before = R.genLv(g.exp); if (before >= 50) fail('已經滿級了');
      g.exp = (g.exp || 0) + it.exp * n; p.books = (p.books || 0) + n; out = { g: a.g, from: before, to: R.genLv(g.exp) };
    }
    p.bag[id] -= n; if (!p.bag[id]) delete p.bag[id];
    if (it.min) R.settle(p, ctx.now, ctx.speed);
    return out;
  };

  if (typeof module === 'object' && module.exports) { module.exports = R; for (const f of ['tactics', 'engine', 'trial', 'gear', 'plot', 'siege', 'story', 'lords', 'daily', 'meet', 'arena', 'boss', 'pact', 'fame', 'auction', 'trend', 'social', 'festival', 'policy', 'keep', 'begin', 'mind', 'yecha', 'cash', 'drill', 'gong', 'econ', 'rule', 'spy', 'road', 'fun', 'six', 'gm']) require('./' + f + '.js')(R); }
  else root.ZLR = R;   // 瀏覽器：後面接著載入 tactics.js、engine.js、trial.js、lords.js、daily.js
})(typeof window !== 'undefined' ? window : globalThis);
