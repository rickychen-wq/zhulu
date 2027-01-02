/* 登場：武將從光裡走出來。臉、兵器各一個特寫（只有一道光掃過）→ 逆光的剪影，能量往身上收 → 火從腳底燒到頭，人現身 → 衝擊波 → 滑到左邊，毛筆名字、星星、印章落下。
 * ZL.Burst(id, { note, lv, white }) → Promise（點擊之後才結束）。lv＝3、4、5，決定演多長；white＝從一片白光接進來（天書、翻卡之後）。
 * 畫面都在 gl.js 的畫布上即時算，沒有 WebGL 就直接顯示大圖。點一下可以跳到最後。 */
(function () {
  const { $, FX, SFX, SET } = ZL, R = window.ZLR, GL = ZL.GL, M = GL.M;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t), outC = t => 1 - Math.pow(1 - t, 3), mix = (a, b, t) => a + (b - a) * t;
  const SAY = {
    guanyu: '酒且斟下，某去便來。', zhugeliang: '此計已成，將軍靜候佳音。', liubei: '勿以惡小而為之，勿以善小而不為。', caocao: '寧教我負天下人，休教天下人負我。', simayi: '忍一時，得天下。', sunquan: '江東基業，由我來守！',
    zhenji: '這一曲，送給洛水。', pangtong: '連環已成，火來吧。', xiaoqiao: '看清楚了嗎？再跳一次。',
    zhouyu: '萬事俱備，只欠東風。', lubu: '誰能擋我方天畫戟！', sunce: '江東小霸王在此！', machao: '西涼錦馬超，誰來一戰？', guojia: '兵貴神速。', sunshangxiang: '誰說女子不能上戰場？'
  };
  /* 動作大圖最後要對準的點（0～1）和在場景裡的高度 */
  ZL.SPLASH = { lubu: [0.5, 0.47, 850], caocao: [0.5, 0.4, 880], guojia: [0.5, 0.4, 880], sunshangxiang: [0.52, 0.42, 880], machao: [0.5, 0.42, 880] };
  /* 特寫要拍哪裡：臉的位置、第二個重點（兵器、手、火鳥…） */
  const FACE = ZL.FACE = {
    caocao: [.565, .11, .3, .4], caoren: [.57, .24, .78, .43], dianwei: [.47, .26, .85, .53], diaochan: [.565, .12, .2, .35], dongzhuo: [.57, .13, .35, .48], ganning: [.45, .175, .87, .26], guanyu: [.52, .205, .7, .5], guojia: [.45, .12, .22, .36], huangyueying: [.51, .13, .78, .42], huangzhong: [.4, .285, .78, .25],
    huatuo: [.6, .175, .33, .35], jiangwei: [.55, .19, .565, .43], liubei: [.51, .25, .78, .48], lubu: [.59, .235, .5, .47], lumeng: [.565, .13, .26, .42], luxun: [.5, .115, .2, .28], machao: [.61, .22, .78, .65], simayi: [.54, .16, .7, .29], sunce: [.455, .205, .83, .16], sunquan: [.52, .22, .74, .13],
    sunshangxiang: [.555, .2, .8, .23], taishici: [.49, .24, .85, .25], weiyan: [.42, .27, .78, .565], xiahoudun: [.48, .275, .78, .55], xuchu: [.49, .145, .61, .75], yuanshao: [.54, .15, .28, .275], zhouyu: [.54, .22, .83, .14], zhugeliang: [.54, .19, .65, .28],
    chengpu: [.47, .157, .62, .46], dingfeng: [.536, .26, .85, .31], guanping: [.587, .222, .27, .47], guanxing: [.496, .26, .19, .15], huanggai: [.4, .237, .82, .26], huaxiong: [.56, .145, .25, .41], liaohua: [.54, .24, .8, .49], lingtong: [.525, .22, .8, .54],
    xuhuang: [.623, .16, .42, .76], madai: [.688, .244, .24, .5], wenchou: [.489, .22, .62, .54], pangde: [.428, .256, .76, .49], yanliang: [.543, .11, .5, .42], yuejin: [.55, .208, .3, .48], yujin: [.514, .145, .5, .3], zhangfei: [.377, .234, .78, .16],
    zhanghe: [.554, .145, .22, .41], zhangliao: [.696, .193, .7, .44], zhangjiao: [.529, .222, .33, .38], zhaoyun: [.598, .21, .47, .47], zhoucang: [.537, .217, .76, .45], zhoutai: [.6, .175, .3, .48],
    xiahouyuan: [.58, .31, .13, .32], zhenji: [.565, .13, .72, .3], pangtong: [.57, .13, .2, .19], xushu: [.474, .108, .4, .36], lusu: [.516, .133, .62, .37], xiaoqiao: [.468, .255, .35, .1]
  };
  /* 覺醒：五星武將突破到第 3 階換的立繪（splash、card、face 各有一張 -x）；數字跟 FACE 一樣 */
  const AWK = ZL.AWK = {
    guanyu: [.556, .292, .9, .05], zhugeliang: [.511, .131, .92, .13], liubei: [.545, .139, .5, .27], caocao: [.56, .14, .4, .46], simayi: [.586, .193, .68, .2], sunquan: [.544, .279, .52, .05],
    zhouyu: [.53, .154, .85, .05], lubu: [.432, .225, .06, .1], sunce: [.572, .181, .88, .76], machao: [.514, .23, .1, .82], guojia: [.556, .182, .77, .39], sunshangxiang: [.484, .24, .92, .14],
    zhangliao: [.36, .179, .9, .5], zhaoyun: [.528, .298, .86, .05], ganning: [.459, .196, .8, .06], diaochan: [.573, .177, .79, .09], xiahoudun: [.562, .2, .93, .17], zhangfei: [.367, .256, .92, .06], taishici: [.378, .249, .94, .15],
    huangzhong: [.476, .283, .9, .24], dianwei: [.443, .275, .38, .05], xuchu: [.506, .292, .75, .1], weiyan: [.516, .239, .78, .78], jiangwei: [.507, .184, .85, .86], luxun: [.508, .152, .94, .18], lumeng: [.562, .142, .42, .78],
    dongzhuo: [.474, .12, .29, .48], caoren: [.485, .174, .93, .2], zhanghe: [.644, .209, .15, .82], huangyueying: [.539, .162, .88, .08], yuanshao: [.619, .265, .72, .05], huatuo: [.503, .185, .8, .1],
    yuejin: [.516, .273, .37, .07], liaohua: [.677, .147, .85, .74], lingtong: [.463, .267, .86, .14], zhangjiao: [.512, .316, .76, .07], yujin: [.57, .123, .65, .55], zhoucang: [.522, .217, .854, .105],
    dingfeng: [.683, .167, .08, .19], huaxiong: [.596, .241, .8, .04], xuhuang: [.529, .191, .25, .55], pangde: [.445, .179, .75, .86], madai: [.641, .194, .45, .55], guanping: [.476, .284, .96, .12],
    huanggai: [.518, .215, .8, .07], chengpu: [.454, .216, .12, .07], yanliang: [.514, .198, .08, .1], wenchou: [.431, .191, .94, .2], guanxing: [.387, .166, .94, .25], zhoutai: [.585, .257, .19, .131],
    xiahouyuan: [.387, .27, .83, .27], zhenji: [.54, .15, .5, .42], pangtong: [.55, .19, .13, .13], xushu: [.52, .13, .37, .35], lusu: [.41, .118, .5, .33], xiaoqiao: [.474, .237, .2, .1]
  };
  /* 四星、三星覺醒時的台詞、背景和主題色：火、水、雪、花、符、煙、雷、餘燼 */
  const SAY4 = {
    zhangliao: ['八百人，足矣。', 'snow', '80,140,230'], zhaoyun: ['吾乃常山趙子龍也！', 'snow', '130,175,255'], ganning: ['聽到鈴聲，就來不及了。', 'wave', '50,215,170'], diaochan: ['這一舞，敬亂世。', 'petal', '255,105,140'], xiahoudun: ['父精母血，不可棄也！', 'fire', '60,110,255'], zhangfei: ['燕人張翼德在此！', 'bolt', '230,50,60'], taishici: ['大丈夫當立不世之功！', 'snow', '50,215,190'],
    huangzhong: ['老當益壯，看箭！', 'ember', '255,190,60'], dianwei: ['想過去，先問我。', 'smoke', '220,36,44'], xuchu: ['虎癡在此，誰敢來戰！', 'ember', '255,160,50'], weiyan: ['誰敢殺我？', 'smoke', '120,190,60'], jiangwei: ['丞相之志，我來扛。', 'rune', '100,225,150'], luxun: ['火，該起了。', 'fire', '255,100,40'], lumeng: ['士別三日，刮目相待。', 'wave', '110,175,255'],
    dongzhuo: ['這天下，是老夫的！', 'smoke', '170,75,255'], caoren: ['城在，人在。', 'ember', '255,185,70'], zhanghe: ['用兵，也可以很優雅。', 'petal', '175,115,255'], huangyueying: ['木牛流馬，動起來！', 'rune', '240,195,70'], yuanshao: ['四世三公，誰與爭鋒？', 'ember', '255,200,90'], huatuo: ['人我救，亂世我也救。', 'rune', '80,235,140'],
    yuejin: ['先登，是我。', 'ember', '80,135,240'], liaohua: ['蜀中，還有我。', 'fire', '110,220,80'], lingtong: ['父仇，我記著。', 'petal', '255,70,90'], zhangjiao: ['蒼天已死，黃天當立！', 'bolt', '255,200,60'], yujin: ['軍令如山。', 'ember', '70,125,255'], zhoucang: ['關將軍，刀我來扛！', 'ember', '155,215,75'],
    dingfeng: ['雪越大，我越快。', 'snow', '150,190,240'], huaxiong: ['誰敢出戰？', 'smoke', '225,45,50'], xuhuang: ['長驅直入，一斧開路。', 'bolt', '75,130,255'], pangde: ['棺材，我自己抬來了。', 'fire', '80,170,255'], madai: ['我敢殺你！', 'smoke', '185,200,150'], guanping: ['父親，看我的！', 'rune', '95,225,115'],
    huanggai: ['這把火，我來點！', 'fire', '255,120,35'], chengpu: ['老將一矛，夠了。', 'ember', '255,135,65'], yanliang: ['河北第一，是我。', 'ember', '255,200,85'], wenchou: ['擋我者，死！', 'bolt', '160,90,255'], guanxing: ['青龍刀，由我接下。', 'fire', '60,230,120'], zhoutai: ['這一身傷，值了。', 'ember', '255,75,50'],
    xiahouyuan: ['三日五百，六日一千。', 'snow', '90,150,255'], xushu: ['我走了，但我給你留了一個人。', 'rune', '120,215,165'], lusu: ['天下的棋，要三個人下才好看。', 'ember', '255,110,70']
  }, sayOf = (id, aw) => SAY[id] || (aw && SAY4[id] ? SAY4[id][0] : '');
  /** 每位武將的一句話 */
  ZL.sayOf = id => sayOf(id, 1);
  /** 我的這位武將覺醒了沒 */
  /* 新春造型（splash、card、face 各有一張 -n）：臉在哪裡、手上的東西在哪裡 */
  /* 六星立繪（splash、card、face 各有一張 -6，背景在 bg6）：臉在哪裡、第二個重點在哪裡 */
  const SIX = ZL.SIX = { caocao: [.414, .115, .27, .43], guanyu: [.523, .082, .39, .72], liubei: [.43, .105, .3, .36], simayi: [.60, .175, .75, .2], zhugeliang: [.508, .12, .8, .18], sunquan: [.375, .115, .2, .41], zhouyu: [.50, .135, .88, .19], lubu: [.484, .245, .86, .19], sunce: [.54, .245, .47, .57], machao: [.606, .165, .32, .28], guojia: [.484, .155, .23, .19], sunshangxiang: [.608, .212, .15, .19], zhenji: [.574, .165, .57, .41], pangtong: [.506, .16, .13, .16], xiaoqiao: [.51, .265, .28, .13] };
  const SKN = ZL.SKN = { guanyu: [.483, .121, .83, .10], zhugeliang: [.46, .175, .80, .10], zhaoyun: [.589, .188, .36, .52], lubu: [.576, .227, .70, .78], caocao: [.472, .121, .28, .13], zhouyu: [.50, .107, .52, .40], sunshangxiang: [.523, .174, .86, .17], diaochan: [.553, .127, .84, .33] };
  /** 換了哪一種樣子：n 新春造型、x 覺醒、空的就是原本的 */
  ZL.awS = (id, aw) => aw === 'n' && SKN[id] ? '-n' : aw === 6 && SIX[id] ? '-6' : aw && AWK[id] ? '-x' : '';
  ZL.awF = (id, aw) => aw === 'n' && SKN[id] ? SKN[id] : aw === 6 && SIX[id] ? SIX[id] : aw && AWK[id] ? AWK[id] : null;
  /** 代號後面那一個字（:x、:n、:6）換成樣子 */
  ZL.awV = x => x === 'n' ? 'n' : x === '6' ? 6 : x ? 1 : 0;
  /** 預先載圖用的代號：武將、武將:x、武將:n */
  ZL.awK = (id, aw) => id + ZL.awS(id, aw).replace('-', ':');
  ZL.awake = id => { const g = ZL.view && (ZL.view.gens || {})[id]; return g && g.sk === 'n' && SKN[id] ? 'n' : g && R.isSix(g) && SIX[id] ? 6 : !!(AWK[id] && g && (g.up || 0) >= R.awakeAt(id)); };
  ZL.splash = (id, aw) => `assets/splash/${id}${ZL.awS(id, aw)}.webp`;
  const SEAL = { shu: '蜀', wei: '魏', wu: '吳', qun: '群' }, RAR = { 3: { c1: '70,150,255', c2: '205,230,255', k: 'ember' }, 4: { c1: '175,90,255', c2: '236,214,255', k: 'ember' }, 5: { c1: '255,170,50', c2: '255,236,180', k: 'ember' } };
  const rgb = s => s.split(',').map(x => x / 255), deep = c => { const m = Math.max(...c), n = Math.min(...c); return c.map(x => Math.pow((x - n * .82) / (m - n * .82 || 1), 1.5) * .92 * m + .012); };
  /** 每一段什麼時候：s2/s3 換鏡頭，burn 開始燒，hit 現身，left 滑到左邊，txt 開始寫字，in 開頭那道光 */
  const plan = (lv, white) => { const p = lv > 4 ? { s2: .78, s3: 1.5, burn: 2.55, hit: 3.3 } : lv > 3 ? { s2: 0, s3: 0, burn: .72, hit: 1.25 } : { s2: 0, s3: 0, burn: .1, hit: .5 }, d = white ? 0 : .75; const o = { d, s1: d }; for (const k in p) o[k] = p[k] + d; o.left = o.hit + (lv > 4 ? .22 : .1); o.txt = o.hit + (lv > 4 ? .42 : .22); return o; };

  /* ---------- 著色器 ---------- */
  const HUE = ZL.Summon.HUE, VBOX = 'attribute vec2 a0;uniform vec4 uBox;varying vec2 uv;void main(){uv=a0*.5+.5;gl_Position=vec4(uBox.xy+a0*uBox.zw,0.,1.);}', VSPR = 'attribute vec2 a0;uniform vec2 uPos,uR;uniform float uSz,uSq,uAsp;varying vec2 uv;void main(){uv=a0*.5+.5;vec2 q=mat2(uR.x,uR.y,-uR.y,uR.x)*a0*uSz;gl_Position=vec4(uPos+vec2(q.x/uAsp,q.y*uSq),0.,1.);}';
  /** 背後的能量：兩層雲霧繞著人轉、往外噴的光絲、背光 */
  const FNEB = `varying vec2 uv;uniform sampler2D uN;uniform vec2 uC;uniform float uAsp,uTime,uE,uDark,uRun,uIn;${HUE}
    void main(){vec2 d=(uv-uC)*vec2(uAsp,1.);float r=length(d)+1e-3,a=atan(d.y,d.x)*.159155,L=log(r+.14);vec2 p=vec2(a*2.+L*.5+uTime*.018,L*.55+(uIn-1.)*uTime*.10);
      float n=texture2D(uN,p).r,m=texture2D(uN,p*2.+vec2(n*.4,(uIn-1.)*uTime*.07)).g,k=texture2D(uN,vec2(a*9.,L*.24+(uIn-1.)*uTime*.3)).b,c=n*.6+m*.58;
      float v=pow(smoothstep(.36,.98,c),1.5)*exp(-r*1.05)*1.05+exp(-r*r*4.2)*.42+pow(smoothstep(.52,.92,k),2.)*exp(-r*1.3)*.5*smoothstep(.05,.45,r);
      float s=texture2D(uN,vec2(uv.x*.22-uTime*1.7*uRun,uv.y*7.)).r*texture2D(uN,vec2(uv.x*.5-uTime*3.1*uRun,uv.y*17.)).g;v=mix(v,pow(smoothstep(.16,.62,s),1.4)*.85+.04,abs(uRun));
      v*=uE*(1.-uDark*smoothstep(.40,.86,uv.x)*.72);gl_FragColor=vec4(hue(v)+uDeep*.045*uE,1.);}`;
  const FRAY = `varying vec2 uv;uniform sampler2D uN;uniform vec2 uC;uniform float uAsp,uTime,uA;${HUE}void main(){vec2 d=(uv-uC)*vec2(uAsp,1.);float r=length(d),a=atan(d.y,d.x)*.159155;float n=texture2D(uN,vec2(a*6.+uTime*.013,.13+uTime*.016)).r*texture2D(uN,vec2(a*11.-uTime*.021,.61-uTime*.01)).g*2.2;gl_FragColor=vec4(hue(pow(smoothstep(.34,1.3,n),1.3)*exp(-r*1.35)*smoothstep(0.,.25,r)*uA),0.);}`;
  const FADD = `varying vec2 uv;uniform sampler2D uT;uniform float uA;${HUE}void main(){gl_FragColor=vec4(hue(texture2D(uT,uv).r*uA),0.);}`;
  const FRNG = `varying vec2 uv;uniform sampler2D uT;uniform float uA,uTime;${HUE}void main(){vec2 d=uv-.5;float r=length(d)*2.,a=atan(d.y,d.x),v=texture2D(uT,uv).r;v*=.5+.75*pow(.5+.5*cos(a-uTime*1.4),6.);gl_FragColor=vec4(hue(v*uA*smoothstep(1.,.95,r)),0.);}`;
  /** 人：剪影＋輪廓光；一道光掃過才看得到顏色；從腳燒到頭 */
  const FHERO = `varying vec2 uv;uniform sampler2D uT,uN;uniform vec2 uPx;uniform float uSil,uBurn,uTime,uRim,uA,uSheen,uBand,uK,uFade;${HUE}
    float al(vec2 p){return texture2D(uT,p).a;}
    void main(){vec4 c=texture2D(uT,uv);float a=c.a;if(a<.004)discard;float s=0.,w=0.;for(int i=0;i<8;i++){float k=float(i)*.7854;vec2 q=vec2(cos(k),sin(k))*uPx;s+=al(uv+q);w+=al(uv+q*3.2);}s*=.125;w*=.125;
      float l=dot(c.rgb,vec3(.3,.59,.11)),n=texture2D(uN,uv*vec2(1.7,2.5)).r,m=texture2D(uN,uv*vec2(4.,6.)+uTime*.04).g,rim=a*clamp((a-s)*1.7+(a-w)*.55,0.,1.);
      vec3 sil=uDeep*.025*a+hue(rim*uRim)+hue(l*l*.32*uRim);float b=exp(-pow((uv.x*.85+uv.y*.5-uBand)*4.2,2.));sil=mix(sil,c.rgb*(.9+.5*b),b*uK);
      float e=uBurn*1.42-.12-uv.y+(n-.5)*.34+(m-.5)*.10,on=smoothstep(0.,.03,e),g=step(.001,uBurn)*step(uBurn,.999);
      vec3 col=mix(sil,c.rgb,max(on*g,step(.999,uBurn)));col+=a*hue(g*(exp(-abs(e)*26.)*1.9+exp(-abs(e)*7.)*.38));
      col+=step(.999,uBurn)*(hue(rim*uRim*.55)+(l+.12)*a*.55*exp(-pow((uv.x+uv.y*.35-uSheen)*9.,2.)));float f=mix(1.,smoothstep(0.,.07,uv.y),uFade)*smoothstep(.012,.075,min(uv.x,1.-uv.x)+(m-.5)*.075);col*=f;a*=f;gl_FragColor=vec4(col*uA,a*uA);}`;
  const FECHO = `varying vec2 uv;uniform sampler2D uT;uniform float uA;${HUE}void main(){vec4 c=texture2D(uT,uv);gl_FragColor=vec4(hue((c.a*.3+dot(c.rgb,vec3(.33))*.8)*uA),0.);}`;
  /** 右邊背景裡那張放得很大、很淡的臉 */
  const FGHO = `varying vec2 uv;uniform sampler2D uT,uN;uniform float uA,uTime;${HUE}void main(){vec4 c=texture2D(uT,uv);float l=dot(c.rgb,vec3(.3,.59,.11)),n=texture2D(uN,uv*1.3+uTime*.015).r;gl_FragColor=vec4(hue(pow(l,1.25)*1.1*uA*(.5+n))*.9,0.);}`;
  const FFIRE = `varying vec2 uv;uniform sampler2D uN;uniform float uAsp,uTime,uA,uH;${HUE}void main(){float x=uv.x*uAsp;float n=texture2D(uN,vec2(x*.62,uv.y*.42-uTime*.30)).r,m=texture2D(uN,vec2(x*1.5+n*.35,uv.y*.95-uTime*.62)).g,k=texture2D(uN,vec2(x*3.4-n*.4,uv.y*2.-uTime*1.15)).b;float f=smoothstep(.10,.62,n*.5+m*.42+k*.22-uv.y*uH-.12);gl_FragColor=vec4(hue(f*f*uA),0.);}`;
  const FWAVE = `varying vec2 uv;uniform sampler2D uN;uniform float uAsp,uTime,uA;${HUE}void main(){float x=uv.x*uAsp,v=0.;for(int i=0;i<6;i++){float k=float(i),y=.03+.052*k+.030*sin(x*(2.2+.35*k)+uTime*(.9+.22*k)+k*1.7)+.05*(texture2D(uN,vec2(x*.35+k*.17+uTime*.05,k*.2)).r-.5);float d=uv.y-y;v+=.0042/(abs(d)+.004)*(.5+.5*texture2D(uN,vec2(x*1.2-uTime*.2,k*.3)).g)+smoothstep(.0,-.06,d)*.035;}gl_FragColor=vec4(hue(v*uA),0.);}`;
  const FBOLT = `varying vec2 uv;uniform sampler2D uN;uniform float uAsp,uTime,uA;${HUE}void main(){float v=0.;for(int i=0;i<3;i++){float k=float(i),q=floor(uTime*(7.+k*2.3)+k*.4),h=fract(sin(q*12.98+k*78.2)*43758.5),on=step(.70,h);float x=(fract(h*17.3)*1.2-.1)+(texture2D(uN,vec2(uv.y*.5+h*3.,h)).r-.5)*.34+(texture2D(uN,vec2(uv.y*2.6+h,h*2.)).g-.5)*.07;float d=abs(uv.x-x)*uAsp;v+=on*(.0035/(d+.002)+.03/(d+.12)*.35)*(.55+.45*uv.y);}gl_FragColor=vec4(hue(v*uA),0.);}`;
  const FFOG = `varying vec2 uv;uniform sampler2D uN;uniform float uAsp,uTime,uA,uH;${HUE}void main(){float x=uv.x*uAsp,n=texture2D(uN,vec2(x*.42-uTime*.035,uv.y*.6-uTime*.02)).r,m=texture2D(uN,vec2(x*.9+uTime*.05,uv.y*1.3)).g;float f=smoothstep(.40,1.05,n*.62+m*.55)*exp(-uv.y*uH);gl_FragColor=vec4(hue(f*uA),f*uA*.35);}`;
  const VFLD = 'attribute vec4 a0;uniform mat4 uVP;uniform float uTime,uPx,uA,uDir,uSpd,uSz,uWind;varying float vA,vR,vF,vH;void main(){vec4 r=a0;float l=fract(r.y+uTime*(.05+.11*r.w)*uSpd);vec3 p=vec3((r.x-.5)*5.6+sin(uTime*(.4+r.w*.8)+r.z*40.)*.2+uWind*(l-.5),(uDir>0.?l:1.-l)*3.3-1.65,(r.z-.5)*3.3);vec4 q=uVP*vec4(p,1.);gl_Position=q;gl_PointSize=min(170.,(.5+2.6*r.w*r.w*r.w)*uSz*uPx/q.w);vA=uA*smoothstep(0.,.12,l)*smoothstep(1.,.72,l)*(.6+.4*sin(uTime*(2.+5.*r.x)+r.w*50.));vR=r.x*6.28+uTime*(.6+2.*r.w);vF=.3+.7*abs(cos(uTime*(.7+r.z)+r.x*9.));vH=r.z;}';
  const FFLD = `varying float vA,vR,vF,vH;uniform float uShape;uniform sampler2D uT;${HUE}void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(uShape<.5){float v=max(0.,1.-r);v=v*v*v*1.1+smoothstep(.26,.0,r)*1.3;gl_FragColor=vec4(hue(v*vA),0.);}
    else if(uShape<1.5){float c=cos(vR),s=sin(vR);p=mat2(c,s,-s,c)*p;p.y/=vF;float w=.62*sqrt(max(0.,1.-p.x*p.x))*(1.-.38*p.x),e=smoothstep(w,w-.14,abs(p.y))*step(abs(p.x),1.);vec3 k=mix(uTint,vec3(1.,.93,.96),.35+.4*p.x)*(.55+.45*(1.-abs(p.y)))*(.6+.5*vF);gl_FragColor=vec4(k*e*vA,e*vA);}
    else if(uShape<2.5){float v=smoothstep(1.,.1,r);gl_FragColor=vec4(mix(uTint,vec3(1.),.7)*v*v*vA*.8,0.);}
    else{float i=floor(vH*31.99);vec2 c=vec2(mod(i,8.),floor(i/8.));float v=texture2D(uT,(c+gl_PointCoord)/vec2(8.,4.)).a;gl_FragColor=vec4(hue(v*vA*.8),0.);}}`;
  /** 六星：背景的畫從人的後面燒開來，雲霧和光在上面流動 */
  const FBG6 = `varying vec2 uv;uniform sampler2D uT,uN;uniform vec2 uC,uP,uF;uniform float uAsp,uTime,uA,uR;${HUE}void main(){vec2 d=(uv-uC)*vec2(uAsp,1.);float r=length(d),n=texture2D(uN,uv*1.6).r,m=texture2D(uN,uv*vec2(1.1,.9)+vec2(uTime*.012,0.)).g,e=uR-r+(n-.5)*.42,on=smoothstep(0.,.05,e);if(on<.003)discard;vec2 q=vec2((uv.x-.5)*.98+.5+uP.x,(uv.y-.5)*.98/uAsp*.667+.62-uP.y);q+=(vec2(n,m)-.5)*.010;vec3 c=texture2D(uT,q).rgb*(.80+.08*sin(uTime*.7));float a=atan(d.x+.35,max(uv.y+.45,.1)),w=texture2D(uN,vec2(a*1.5+uTime*.008,uTime*.012)).r;c+=uTint*pow(smoothstep(.45,.95,w),1.5)*.22;c=mix(c,uTint*.28+.08,smoothstep(.45,1.,m)*.30*(1.-uv.y));c*=1.-smoothstep(.45,1.,uv.x)*.42;c+=hue(exp(-abs(e)*20.)*1.5*step(.0,e)*(1.-smoothstep(1.2,1.6,uR)));gl_FragColor=vec4(c*on*uA,on*uA);}`;
  /** 開頭：一道光從中間劈開黑幕；上下的電影黑邊 */
  const FDOOR = `varying vec2 uv;uniform float uAsp,uW,uL,uBar,uG;${HUE}void main(){float x=abs(uv.x-.5)*uAsp,y=abs(uv.y-.5)*2.,h=smoothstep(uL,uL-.25,y),m=smoothstep(uW-.004,uW+.004,x),b=step(1.-uBar,y);float g=(.004/(abs(x-uW)+.0025)+exp(-abs(x-uW)*9.)*.35)*h*uG;gl_FragColor=vec4(hue(g)*(1.-b),max(m,b));}`;

  /* ---------- 場景 ---------- */
  const N2 = (x, y) => { const [a, b] = ZL.sc(x, y); return [a / ZL.V.VW * 2 - 1, 1 - b / ZL.V.VH * 2]; };
  function scene(o) {
    const { id, th, lv, img, K, kit } = o, c1 = rgb(th.c1), dp = deep(c1), low = SET.fx === 'low', F = ZL.awF(id, o.aw) || FACE[id] || [...(ZL.FOCUS[id] || [.5, .2]), .5, .5], ar = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), big = !!FACE[id];
    const end = o.aw ? AWEND(id, o.aw) : big ? ZL.SPLASH[id] || [.5, .42, 900] : null, P = {}, pg = (n, v, f) => P[n] || (P[n] = GL.prog('e_' + n, v, f)), hero = GL.tex('hero', img, { again: true }), back = o.bg ? GL.tex('bg6', o.bg, { again: true }) : null, VQ = GL.VQ, S = { K, px: 0, py: 0 }, seed = Math.random() * 20, dirv = Math.random() < .5 ? 1 : -1, kk = th.k;
    /** 人放在哪：把圖上的 (ax, ay) 對到場景 (x, y)，圖高 H → [中心 x, 中心 y, H] */
    const at = (x, y, H, ax, ay) => [x + (.5 - ax) * H * ar, y + (.5 - ay) * H, H];
    const pose = t => {
      if (t < K.s2) { const u = seg(t, K.s1, K.s2); return at(640 + (90 - 180 * u) * dirv, 372, 2250 + 160 * u, F[0], F[1]); }
      if (t < K.s3) { const u = seg(t, K.s2, K.s3); return at(640 + (F[2] - .5) * 560 - (90 - 180 * u) * dirv, 350, 1950 - 120 * u, F[2], F[3]); }
      const u = seg(t, K.s3, K.hit), A = at(640, 238 - 14 * u, lv > 4 ? 1010 + 90 * io(u) : 1000 + 40 * u, F[0], F[1] + .02), B = end ? at(410, 360, end[2], end[0], end[1]) : at(430, 208, 830, F[0], F[1]), k = outC(seg(t, K.left, K.left + .62)), z = 1 + (t > K.hit ? .11 * Math.exp(-(t - K.hit) * 7) : 0); return A.map((x, i) => mix(x, B[i], k) * (i === 2 ? z : 1));
    };
    S.pose = pose;
    S.draw = (g, t) => {
      const gl = g.gl, Q = g.quad(), since = t - K.hit, on = since >= 0, hit = on ? Math.exp(-since * 6) : 0, idle = seg(since, .3, 1.4), burn = seg(t, K.burn, K.hit), shot = t < K.s3 ? 1 : 0, cut = Math.min(...[K.s1, K.s2, K.s3].map(x => t >= x && lv > 4 ? t - x : 9)), pull = lv > 4 ? io(seg(t, K.s3 + .25, K.burn + .1)) * (1 - burn) : 0;
      const T = { uTint: c1, uDeep: dp, uAsp: g.asp, uTime: t + seed, uN: kit.N }, [px, py, H] = pose(t), shk = (hit * 7 + pull * 2.2) * Math.sin(t * 61), hx = px + S.px * 20 * idle + shk, hy = py + S.py * 12 * idle + shk * .6, bc = N2(on ? mix(640, 420, outC(seg(t, K.left, K.left + .62))) : 640, 330), C = [bc[0] * .5 + .5, bc[1] * .5 + .5], bp = [bc[0] - S.px * .02 * idle, bc[1] + S.py * .02 * idle];
      const full = (p, u) => { g.use(p, Object.assign({}, T, u)); g.draw(Q); }, box = (x, y, h) => { const n = N2(x, y), k = ZL.V.sk; return [n[0], n[1], h * ar * k / ZL.V.VW, h * k / ZL.V.VH]; }, spr = (p, tx, sz, rot, a, sq, pos) => { g.use(p, Object.assign({}, T, { uT: tx, uPos: pos || bp, uR: [Math.cos(rot), Math.sin(rot)], uSz: sz, uSq: sq || 1, uA: a })); g.draw(Q); };
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); g.blend(0);
      const beat = lv > 4 ? Math.exp(-((t - K.s3) % .52) * 7) * (t > K.s3 && t < K.burn ? 1 : 0) : 0, E = on ? mix(1.5 + 1.2 * hit, lv > 4 ? .92 : .74, idle) : shot ? 1 : lv < 5 ? (lv > 3 ? 1.05 : .8) + burn * .45 : mix(1.45, 1.15, pull) + .45 * beat + burn * .9;
      full(pg('neb', VQ, FNEB), { uN: GL.texs.noise0, uC: C, uE: E * (o.aw ? 1.18 - .42 * seg(since, 0, 1) : 1.18), uDark: seg(t, K.left, K.left + .6), uRun: shot ? (t < K.s2 ? .55 : -.55) * dirv : 0, uIn: on ? 0 : 1 + pull * 2.4 }); if (back && t > K.burn) { const a = on ? 1 : .55 * burn, k = outC(seg(since, 0, 1.2)); g.blend('over'); full(pg('bg6', VQ, FBG6), { uT: back, uA: a, uR: on ? .15 + 1.5 * k : .1 + .1 * burn, uP: [S.px * .012 * idle, S.py * .012 * idle], uC: C, uF: [F[0], F[1]] }); }
      g.blend('add');
      // 右邊那張很淡的大臉
      if (t > K.left && !low && !back) { const a = io(seg(t, K.left + .15, K.left + 1)) * (lv > 4 ? .46 : .32), h = 1880, x = 1010 - S.px * 26, y = 380 - S.py * 14, b = box(x + (.5 - F[0]) * h * ar, y + (.5 - F[1]) * h, h); g.use(pg('gho', VBOX, FGHO), Object.assign({}, T, { uT: hero, uBox: b, uA: a })); g.draw(Q); }
      full(pg('ray', VQ, FRAY), { uN: GL.texs.noise0, uC: C, uA: (on ? mix(1.6, back ? .16 : o.aw ? .40 : .62, idle) : shot ? 0 : 1.15 + .5 * beat + burn * .7) * (lv > 3 ? 1 : .6) });
      // 背後的法陣
      const rk = on ? 1 : lv > 4 && !shot ? .35 * io(seg(t, K.s3, K.s3 + .5)) : 0; if (rk && kit.ring) { const z = on ? mix(.5, 1, outC(seg(since, 0, .5))) : 1.25 - .3 * pull; spr(pg('ring', VSPR, FRNG), kit.ring, .93 * z, t * .16, rk * ((back ? .2 : .42) + .9 * hit) * (lv > 3 ? 1 : .6)); if (!low) spr(P.ring, kit.ring, 1.32 * z, -t * .1, rk * (.16 + .5 * hit) * (lv > 3 ? 1 : .5)); }
      if (on && lv > 4) { if (kk === 'fire' || kk === 'ember') full(pg('fire', VQ, FFIRE), { uA: (kk === 'fire' ? 1.25 : .75) * mix(1.6, 1, idle), uH: kk === 'fire' ? .95 : 1.35 }); if (kk === 'bolt') full(pg('bolt', VQ, FBOLT), { uA: .9 }); if (kk === 'smoke') full(pg('fog', VQ, FFOG), { uA: 1.15, uH: 1.5 }); }
      if (on && since < .9 && kit.burst) { const k = outC(seg(since, 0, .9)); spr(pg('add', VSPR, FADD), kit.burst, .4 + 2.1 * k, seed, 1.7 * (1 - k)); }
      if (on && since < .8) for (let i = 0; i < 3; i++) { const k = seg(since, i * .06, .7 + i * .08), e = 1 - k; if (k > 0 && k < 1) { g.use(pg('echo', VBOX, FECHO), Object.assign({}, T, { uT: hero, uBox: box(hx, hy, H * (1 + .55 * outC(k) + i * .06)), uA: .55 * e * e })); g.draw(Q); } }
      // 人
      g.blend('over'); const shn = on ? (since < 1.4 ? seg(since, .5, 1.25) : ((t * .16) % 1) * 2.4 - .5) * 1.7 - .2 : -2, u1 = t < K.s2 ? seg(t, K.s1, K.s2) : seg(t, K.s2, K.s3), ha = lv > 4 ? 1 : seg(t, K.d, K.d + .12);
      g.use(pg('hero', VBOX, FHERO), Object.assign({}, T, { uT: hero, uBox: box(hx, hy, H), uPx: [3.4 / 920, 3.4 / 1380].map(x => x * (shot ? .55 : 1)), uSil: 1, uBurn: on ? 1 : burn, uRim: on ? mix(1.6, o.aw ? .16 : .5, idle) : shot ? 1 : 1.35 + 1.1 * beat + .7 * burn, uA: ha, uSheen: shn, uBand: shot ? -.25 + 1.75 * u1 : -9, uK: shot ? .95 : 0, uFade: on ? idle : 0 })); g.draw(Q);
      // 前景：煙、水、粒子
      const vp = M.mul(M.persp(.66, g.asp, .1, 40), M.look([S.px * .12, S.py * -.08, 2.92], [0, 0, 0], [0, 1, 0])), fld = (n, u) => { g.use(pg('fld', VFLD, FFLD), Object.assign({}, T, { uVP: vp, uPx: g.H / 60, uDir: 1, uSpd: 1, uSz: 1, uWind: 0, uShape: 0, uT: kit.glyph }, u)); g.draw(g.dots(Math.round(n * (low ? .4 : 1)))); }, pa = on ? 1 : shot ? .7 : .9;
      if (kk === 'wave' && on && lv > 4) full(pg('wave', VQ, FWAVE), { uA: .8 * mix(2, 1, idle) }); full(pg('fog', VQ, FFOG), { uA: (on ? (back ? .3 : .55) : .3) * (lv > 3 ? 1 : .7), uH: 3.4 });
      if (pull > .02) { g.use(kit.P.dot, { uVP: vp, uC: [0, 0, 0], uUpV: [0, 1, 0], uTime: t + seed, uPx: g.H / 78, uTint: c1, uDeep: dp, uT: kit.glyph, uAsp: g.asp, uGly: 2, uT0: 0, uSpd: 1, uRad: 1, uK: 2, uA: pull }); g.draw(g.dots(Math.round(300 * (low ? .4 : 1)))); }
      if (kk === 'petal' && lv > 4) fld(90, { uShape: 1, uDir: -1, uSz: 3.1, uWind: 1.1, uA: pa, uSpd: .9 }); else if (kk === 'snow' && lv > 4) fld(170, { uShape: 2, uDir: -1, uSz: 1.35, uWind: .8, uA: pa * .8 }); else if (kk === 'rune' && lv > 4 && on) fld(34, { uShape: 3, uSz: 3.4, uA: .75, uSpd: .7 });
      fld(lv > 4 ? 300 : 170, { uSz: 1.9, uA: pa * (1 + hit), uSpd: 1.2 + 4 * burn * (on ? 0 : 1) });
      if (on && since < 2.4) { g.use(kit.P.dot, { uVP: vp, uC: [bc[0] * g.asp, bc[1], 0], uUpV: [0, 1, 0], uTime: since, uT0: 0, uPx: g.H / 78, uTint: c1, uDeep: dp, uT: kit.glyph, uAsp: g.asp, uGly: 2, uSpd: lv > 4 ? 1.5 : 1.05, uRad: 1, uK: 1, uA: 1.3 }); g.draw(g.dots(Math.round((lv > 4 ? 560 : 240) * (low ? .4 : 1)))); }
      // 開頭那道光、電影黑邊
      const bar = lv > 4 ? .15 * (seg(t, K.d - .3, K.d) - io(seg(t, K.burn + .3, K.hit))) : 0, dw = K.d ? outC(seg(t, .5, K.d + .12)) : 1; if (bar > .001 || dw < 1) full(pg('door', VQ, FDOOR), { uW: dw < 1 ? .0006 + dw * dw * g.asp * .6 : 9, uL: K.d ? outC(seg(t, .02, .42)) * 1.3 : 2, uBar: bar, uG: dw < 1 ? 1.1 + .4 * Math.sin(t * 47) : 0 });
      gl.depthMask(true); const wh = o.white ? Math.exp(-t * 5.2) : 0, cw = cut < 9 && t < K.hit ? Math.exp(-cut * 15) : 0;
      return { c: C, bloom: (o.aw && on ? mix(.62, back ? .18 : .30, idle) : .62) + .4 * hit, th: o.aw && on ? mix(.55, .80, idle) : .55, zoom: .22 * hit * (since < .5 ? 1 : 0) + .30 * cw + .05 * pull * burn, ab: 0, vig: .62, flash: cl(1.05 * hit * (lv > 4 ? 1 : .6) + .8 * cw, 0, 2), white: cl(wh + (on ? .7 * Math.exp(-since * 20) * (lv > 4 ? 1 : .6) : 0) + .32 * Math.exp(-cut * 30) * (cut < 9 ? 1 : 0), 0, 1), fc: c1, sat: 1.05, dim: 1 };
    };
    return S;
  }

  /* ---------- 流程 ---------- */
  let el = null, busy = false, fast = false, wakes = [], scn = null;
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { let t = 0; const f = () => { clearTimeout(t); wakes = wakes.filter(x => x !== f); r(); }; t = setTimeout(f, ms); wakes.push(f); });
  /** 等到場景的第幾秒 */
  const until = async s => { while (!fast && scn && GL.on(scn) && GL.t < s) await wait(Math.max(8, Math.min(200, (s - GL.t) * 1000))); };
  const An = (e, kf, o) => { const a = e.animate(kf, Object.assign({ duration: 400, fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)' }, o)); if (fast) a.finish(); return a; };
  const snd = (n, ...a) => { if (!fast) SFX[n](...a); }, spark = (x, y, ...a) => { if (!fast) FX.spark(...ZL.sc(x, y), ...a); }, quake = n => { if (!fast) FX.shake = Math.max(FX.shake, n); };
  function hurry() { if (fast || !el) return; fast = true; wakes.slice().forEach(f => f()); if (scn && GL.on(scn)) GL.seek(scn.K.hit + 1.6); el.getAnimations({ subtree: true }).forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} }); }

  function build(id, T, lv, src, o) {
    const G = R.GEN[id], F = ZL.FACTIONS[G.f], big = !!FACE[id], ar = big ? 2 / 3 : 2 / 3, e = o.aw ? AWEND(id, o.aw) : big ? ZL.SPLASH[id] || [.5, .42, 900] : [...(ZL.FOCUS[id] || [.5, .2]), 830], X = big ? 410 : 430, Y = big ? 360 : 208;
    el = document.createElement('div'); el.id = 'burst'; el.className = 'lv' + lv + (o.aw ? ' awk' : '') + (o.aw === 6 ? ' six' : ''); el.style.cssText = `--a:${T.c1};--b:${T.c2};--f:${F.rgb}`;
    el.innerHTML = `<div class="scene"><img class="hero" src="${src}" alt="${G.n}" style="height:${e[2]}px;width:${e[2] * ar}px;left:${X - e[0] * e[2] * ar}px;top:${Y - e[1] * e[2]}px"><div class="tx"><div class="st">${'<i>★</i>'.repeat(o.aw === 6 ? 6 : G.s)}</div><div class="nv br${G.n.length > 2 ? ' n3' : ''}${ZL.br(G.n) ? '' : ' nb'}">${[...G.n].map(c => `<b>${c}</b>`).join('')}</div><div class="tv br${ZL.GI[id].title.length > 3 ? ' n4' : ''}">${ZL.GI[id].title}</div><div class="sp br">${o.aw === 6 ? '天' : o.aw ? '覺' : SEAL[G.f]}</div>${sayOf(id, o.aw) ? `<div class="say">「${sayOf(id, o.aw)}」</div>` : ''}<div class="inf"></div>${o.rite ? riteHTML(o.rite) : ''}</div></div><div class="nx">點擊繼續</div>${lv > 4 && (!o.aw || ZL.awake(id)) ? ZL.Share.btn('bs') : ''}`;
    const sb = el.querySelector('.shb'); if (sb) sb.onclick = ev => { ev.stopPropagation(); ZL.Share.open(Object.assign(ZL.Share.pull([id]), o.aw ? { note: `「${sayOf(id, 1)}」` } : null)); }; if (o.rite) el.classList.add('rt'); $('#stage').appendChild(el); return el;
  }
  /** 跟著手指、滑鼠、手機傾斜晃動；沒人碰就自己輕輕晃 */
  function sway() {
    const tx = el.querySelector('.tx'); let x = 0, y = 0, gx = 0, gy = 0, last = -9e9, b0 = null, on = true;
    const mv = e => { const r = el.getBoundingClientRect(); gx = cl(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1); gy = cl(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1); last = performance.now(); };
    const tilt = e => { if (e.beta == null) return; const an = ((screen.orientation && screen.orientation.angle) || window.orientation || 0), [a, b] = an === 90 ? [e.beta, -e.gamma] : an === 270 || an === -90 ? [-e.beta, e.gamma] : [e.gamma, e.beta]; if (!b0) b0 = [a, b]; gx = cl((a - b0[0]) / 18, -1, 1); gy = cl((b - b0[1]) / 18, -1, 1); last = performance.now(); };
    el.addEventListener('pointermove', mv); addEventListener('deviceorientation', tilt);
    (function run(now) { if (!on) return; requestAnimationFrame(run); if (now - last > 1800) { gx = Math.sin(now / 1500) * 0.55; gy = Math.cos(now / 2100) * 0.4; } x += (gx - x) * 0.07; y += (gy - y) * 0.07; if (scn) { scn.px = x; scn.py = y; } tx.style.transform = `translate(${(x * 9).toFixed(1)}px,${(y * 5).toFixed(1)}px)`; })(performance.now());
    return () => { on = false; removeEventListener('deviceorientation', tilt); };
  }

  /* 突破儀式：能量收進身體、從腳燒到頭，右邊的菱晶一顆顆亮起來，最後一顆砸進去，數值往上跳。rite＝{ to 第幾階, st: [[名稱, 之前, 之後]…], next 演完接著演的（覺醒） } */
  const RITE = { d: 0, s1: 0, s2: 0, s3: 0, burn: .95, hit: 1.5, left: 1.62, txt: 1.74 }, AWEND = (id, aw) => { const f = ZL.awF(id, aw) || AWK[id]; return [mix(.5, f[0], .4), mix(.42, f[1] + .22, .5), 930]; };
  const riteHTML = r => r.asc ? `<div class="rite asc"><h3 class="br">六星</h3><div class="s6">${'<i>★</i>'.repeat(6)}</div><p>天命「${r.tm}」</p><div class="fx">${r.fx}</div></div>` : r.gear ? `<div class="rite gr"><h3 class="br">${r.tit || '人器合一'}</h3><div class="wp"><i></i><img src="assets/gear/l/${r.gear}.webp" alt=""></div><p class="${ZL.br(R.GEAR[r.gear].n)}">${R.GEAR[r.gear].n}</p><div class="fx">${r.fx}</div></div>` : `<div class="rite"><h3 class="br">突破</h3><div class="gm">${[1, 2, 3, 4, 5].map(i => `<i class="${i < r.to ? 'on' : i === r.to ? 'nw' : ''}${i === r.aw ? ' ax' : ''}"><u></u></i>`).join('')}</div><p>${r.six ? '六星 ' : ''}第 ${r.to} 階　全屬性 +${Math.round(r.to * (r.six ? R.UP6_K : R.UP_K) * 100)}%</p><dl>${r.st.map(x => `<div><dt>${x[0]}</dt><dd data-a="${x[1]}" data-b="${x[2]}">${x[1]}</dd><em>+${x[2] - x[1]}</em></div>`).join('')}</dl></div>`;
  async function rite(r) {
    if (r.asc) {      // 五顆星繞著飛進來，最後一顆從上面砸下來
      const q = s => el.querySelector('.rite ' + s), I = [...el.querySelectorAll('.rite .s6 i')]; el.querySelector('.rite').classList.add('go'); An(q('h3'), [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.5,0,.8,.5)' }); await wait(210); snd('boom'); quake(12); await wait(140);
      for (let i = 0; i < 5; i++) { An(I[i], [{ opacity: 0, transform: `translate(${(i % 2 ? 1 : -1) * 260}px,${-160 + i * 60}px) scale(3) rotate(${i % 2 ? 200 : -200}deg)` }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.4,0,.7,.5)' }); await wait(120); snd('anvil', i); if (!fast) FX.spark(...ZL.stagePos(I[i]), 12, '255,226,150', [2, 9]); }
      snd('swell', .7); await wait(520); An(I[5], [{ opacity: 0, transform: 'translateY(-520px) scale(9)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.6,0,1,.5)' }); await wait(290); snd('gong'); snd('boom'); snd('glass'); quake(30); if (navigator.vibrate) navigator.vibrate([80, 40, 140]); if (!fast) FX.spark(...ZL.stagePos(I[5]), 150, '255,236,190', [5, 24], [.5, 1.5]);
      I.forEach(x => An(x, [{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], { duration: 600 })); await wait(260); An(q('p'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); An(q('.fx'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 160 }); await wait(900); snd('chime', 5); return;
    }
    if (r.gear) {      // 神器飛進來，跟主人合在一起
      const q = s => el.querySelector('.rite ' + s), at = () => ZL.stagePos(q('.wp')); el.querySelector('.rite').classList.add('go');
      An(q('h3'), [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.5,0,.8,.5)' }); await wait(210); snd('boom'); quake(10); await wait(160);
      snd('whoosh', .45); An(q('.wp img'), [{ opacity: 0, transform: 'translate(-620px,60px) scale(3.2) rotate(-420deg)' }, { opacity: 1, transform: 'translate(-260px,24px) scale(2) rotate(-150deg)', offset: .55 }, { opacity: 1, transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.45,0,.85,.45)' }); await wait(550); snd('clang'); snd('gong'); snd('glass'); quake(26);
      if (!fast) { FX.spark(...at(), 130, '255,226,150', [5, 22], [.5, 1.4]); if (navigator.vibrate) navigator.vibrate([50, 30, 90]); } An(q('.wp i'), [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.25)', offset: .3 }, { opacity: .85, transform: 'scale(1)' }], { duration: 620 }); An(q('.wp img'), [{ transform: 'scale(1.3)', filter: 'brightness(2.6)' }, { transform: 'none', filter: 'brightness(1)' }], { duration: 420 }); await wait(260);
      An(q('p'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); An(q('.fx'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 160 }); await wait(520); snd('chime', 4); return;
    }
    const q = s => el.querySelector('.rite ' + s), g = [...el.querySelectorAll('.rite .gm i')], nw = q('.gm .nw u'), box = i => ZL.stagePos(g[i]); el.querySelector('.rite').classList.add('go');
    An(q('h3'), [{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.5,0,.8,.5)' }); await wait(200); snd('boom'); quake(10);
    for (let i = 0; i < r.to - 1; i++) { An(g[i].firstChild, [{ opacity: 0, transform: 'scale(2.4)' }, { opacity: 1, transform: 'none' }], { duration: 170 }); snd('anvil', i); if (!fast) FX.spark(...box(i), 10, '255,226,150', [2, 8]); await wait(95); }
    snd('whoosh', .3); An(nw, [{ opacity: 0, transform: 'translate(-430px,30px) scale(9) rotate(-160deg)' }, { opacity: 1, transform: 'translate(-200px,12px) scale(5) rotate(-60deg)', offset: .5 }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.5)' }); await wait(415); snd('gong'); snd('glass'); quake(22); if (!fast) { FX.spark(...box(r.to - 1), 90, '255,226,150', [4, 18], [.4, 1.2]); if (navigator.vibrate) navigator.vibrate(40); }
    An(q('.gm'), [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 260 }); An(q('p'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); await wait(160);
    const dd = [...el.querySelectorAll('.rite dl>div')], e = el; dd.forEach((d, i) => { An(d, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 80 }); const v = d.querySelector('dd'), a = +v.dataset.a, b = +v.dataset.b, t0 = performance.now() + 240 + i * 80, f = () => { if (!e.isConnected) return; const k = fast ? 1 : cl((performance.now() - t0) / 520, 0, 1); v.textContent = Math.round(mix(a, b, outC(k))); if (k < 1) requestAnimationFrame(f); }; f(); }); await wait(760); snd('chime', 4);
  }

  const AWTH = { liubei: { k: 'ember', c1: '140,214,80', c2: '244,255,196' } };      // 覺醒後換了主色的
  const K6 = { petal: 'petal', maple: 'petal', leaf: 'petal', snow: 'snow', star: 'rune', mote: 'rune', ash: 'smoke', ember: 'ember' }, six = id => { const c = ZL.Live6.color(id); return { k: K6[ZL.Live6.kind(id)] || 'ember', c1: c, c2: c.split(',').map(x => Math.round(+x + (255 - x) * .66)).join() }; };
  const themeOf = (id, aw) => aw === 6 ? six(id) : aw === 'n' ? { k: 'ember', c1: '255,96,52', c2: '255,226,160' } : (aw && AWTH[id]) || ZL.TH[id] || (aw && SAY4[id] ? { k: SAY4[id][1], c1: SAY4[id][2], c2: SAY4[id][2].split(',').map(x => Math.round(+x + (255 - x) * .62)).join() } : RAR[R.GEN[id].s]);

  async function play(id, o) {
    o = o || {}; const G = R.GEN[id]; if (!G || busy) return; busy = true; fast = false; wakes = []; scn = null; const lv = o.lv || (o.aw ? 5 : G.s), T = themeOf(id, o.aw), src = FACE[id] ? ZL.splash(id, o.aw) : `assets/gen/${ZL.GI[id].img}.webp`, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, K = o.rite ? RITE : plan(lv, o.white);
    build(id, T, lv, src, o); const $e = s => el.querySelector(s), inf = $e('.inf'), t0 = R.TAC['g_' + id]; if (o.white) el.classList.add('wh0');
    if (o.rite && o.rite.next) { GL.load(ZL.splash(id, o.rite.next.aw)); if (o.rite.next.aw === 6) GL.load(`assets/bg6/${id}.webp`); }      // 覺醒的圖先載
    const ti = o.aw === 6 ? 'tm_' + id : 'g_' + id; inf.innerHTML = `${ZL.tacI(ti, {})}<div><b>${R.TAC[ti].n}</b><span>${o.note || (o.aw === 6 ? '天命' : '招牌戰法')}</span></div>`;
    const [img, bg6, kit] = await Promise.all([GL.load(src).then(i => i || GL.load(`assets/gen/${ZL.GI[id].img}.webp`)), o.aw === 6 ? GL.load(`assets/bg6/${id}.webp`) : null, GL.ok() ? ZL.Summon.kit().catch(() => null) : null, document.fonts ? document.fonts.load('60px Brush', G.n).catch(() => {}) : 0]);
    let gl = false; if (img && kit) { try { scn = scene({ id, th: T, lv: o.rite ? 5 : lv, img, bg: bg6, K, kit, white: o.white, aw: o.aw }); gl = GL.mount(el, scn); } catch (e) { console.warn('burst', e.message); } } if (!gl) { scn = null; el.classList.add('nogl'); } el.classList.remove('wh0');
    const unsway = sway(); if (!o.lock) el.addEventListener('click', hurry); if (calm || !gl) hurry();
    if (!fast) {
      if (K.d) { snd('whoosh', .5); await until(.48); snd('boom'); quake(6); }
      if (o.rite) { snd('drum'); await until(.3); snd('drum'); snd('swell', 1.1); quake(4); await until(.58); snd('drum'); quake(6); await until(.8); snd('drum'); quake(8); }
      else if (lv > 4) { await until(K.s1); snd('drum'); snd('whoosh', .6); await until(K.s2); snd('drum'); snd('slash'); await until(K.s3); snd('gong'); snd('drum'); await until(K.s3 + .52); snd('drum'); quake(4); await until(K.s3 + .7); snd('swell', .95); }
      await until(K.burn); snd('fire'); await until(K.hit); snd('burst', lv); quake(lv > 4 ? 30 : lv > 3 ? 18 : 9); if (navigator.vibrate) navigator.vibrate(lv > 4 ? [70, 40, 130] : 35); await until(K.txt);
    }
    if (o.rite) { await rite(o.rite); if (o.rite.next) { const e = el, s = scn; e.style.pointerEvents = 'none'; await new Promise(r => setTimeout(r, fast ? 200 : 900)); const w = document.createElement('div'); w.className = 'rw0'; e.appendChild(w); SFX.swell(.4); await w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, fill: 'forwards', easing: 'ease-in' }).finished.catch(() => {}); unsway(); if (s) GL.stop(s); scn = null; el = null; busy = false; setTimeout(() => e.remove(), 260); return play(id, o.rite.next); } }
    else { for (const [i, b] of [...el.querySelectorAll('.nv b')].entries()) { An(b, [{ clipPath: 'polygon(0% 0%,0% 0%,0% 0%)', transform: 'scale(1.5)', filter: 'brightness(2.6)' }, { clipPath: 'polygon(0% 0%,260% 0%,0% 260%)', transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 330, easing: 'cubic-bezier(.35,.1,.2,1)' }); snd('whoosh', 0.28); spark(960, (G.n.length > 2 ? 195 : 225) + i * (G.n.length > 2 ? 152 : 206), 26, T.c2, [3, 14]); await wait(lv > 4 ? 210 : 110); }
    An($e('.tv'), [{ opacity: 0, transform: 'translateY(-26px)' }, { opacity: 1, transform: 'none' }], { duration: 360 }); await wait(lv > 4 ? 160 : 60);
    for (const [i, s] of [...el.querySelectorAll('.st i')].entries()) { An(s, [{ opacity: 0, transform: 'scale(4) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.5,0,.8,.6)' }); await wait(lv > 4 ? 130 : 90); snd('anvil', i); quake(5); spark(848 + i * 58, 68, 12, '255,226,140', [3, 10]); }
    An($e('.sp'), [{ opacity: 0, transform: 'scale(3.2) rotate(14deg)' }, { opacity: 1, transform: 'scale(.94) rotate(-7deg)', offset: 0.7 }, { opacity: 1, transform: 'scale(1) rotate(-7deg)' }], { duration: 300, easing: 'cubic-bezier(.6,0,.9,.5)' }); await wait(210); snd(lv > 4 ? 'boom' : 'drum'); quake(lv > 4 ? 14 : 6);
    if (sayOf(id, o.aw)) An($e('.say'), [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); An(inf, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120 }); await wait(lv > 4 ? 460 : 260); }
    el.removeEventListener('click', hurry); if (fast) SFX.gong(); $e('.nx').style.display = 'block'; if ($e('.shb')) $e('.shb').style.display = 'flex';
    await new Promise(r => setTimeout(() => el.addEventListener('click', () => { SFX.tap(); r(); }, { once: true }), 380));
    const e = el, s = scn; await e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished.catch(() => {}); unsway(); if (s) GL.stop(s); scn = null; e.remove(); el = null; busy = false;
  }
  ZL.Burst = play; ZL.Burst.theme = themeOf; ZL.Burst.SH = { VBOX, FNEB, FHERO, FECHO, deep, rgb };      // 戰鬥的大招特寫（cutin.js）也用同一套
  ZL.Burst.has = id => !!(ZL.TH && ZL.TH[id] && SAY[id]) || ZL.awake(id);
  /** 熱身：八種背景各畫一次 */
  ZL.Burst.warm = kit => { const c = document.createElement('canvas'); c.width = 8; c.height = 12; const mk = (k, lv) => scene({ id: 'guanyu', th: { c1: '80,220,150', c2: '255,255,255', k }, lv, img: c, K: plan(lv, false), kit }), all = ['ember', 'rune', 'petal', 'smoke', 'wave', 'fire', 'bolt', 'snow']; return (async () => { const a = mk('ember', 5), K = a.K; if (!await GL.warm(a, [.3, K.s1 + .1, K.burn + .2])) return false; for (const k of all) if (!await GL.warm(mk(k, 5), [K.hit + .1])) return false; return true; })(); };
  /** 拍片用：不播聲音、不寫字，只給場景 */
  ZL.Burst.scene = async (id, o) => { const G = R.GEN[id], lv = o.lv || G.s, kit = await ZL.Summon.kit(), img = await GL.load(FACE[id] ? ZL.splash(id, o.aw) : `assets/gen/${ZL.GI[id].img}.webp`), bg = o.aw === 6 ? await GL.load(`assets/bg6/${id}.webp`) : null; return scene({ id, th: o.aw ? themeOf(id, o.aw) : ZL.TH[id] || RAR[G.s], lv, img, bg, aw: o.aw, K: plan(lv, o.white), kit, white: o.white }); };
})();
