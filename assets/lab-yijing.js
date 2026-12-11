/* =============================================================================
   知识星图 · 交互式微实验 #01：《周易》六十四卦推演仪
   - 严格遵循邵雍《伏羲六十四卦方图》与 1703 年莱布尼茨二进制编码（初爻至上爻 = 高位至低位，坤 000000=0 → 乾 111111=63）
   - 完整收录文王六十四卦序、全名、上下卦象、卦象义理与错/综/互变卦推演
   ============================================================================= */
(() => {
  'use strict';

  // Trigram table indexed by Leibniz 3-bit value (bottom -> top):
  // 0=000 坤地, 1=001 艮山, 2=010 坎水, 3=011 巽风, 4=100 震雷, 5=101 离火, 6=110 兑泽, 7=111 乾天
  const TRIGRAMS = [
    { idx: 0, bits: [0, 0, 0], name: '坤', nature: '地', sym: '☷', trait: '顺载包容' },
    { idx: 1, bits: [0, 0, 1], name: '艮', nature: '山', sym: '☶', trait: '笃实止定' },
    { idx: 2, bits: [0, 1, 0], name: '坎', nature: '水', sym: '☵', trait: '险中求通' },
    { idx: 3, bits: [0, 1, 1], name: '巽', nature: '风', sym: '☴', trait: '柔顺渗透' },
    { idx: 4, bits: [1, 0, 0], name: '震', nature: '雷', sym: '☳', trait: '奋起震动' },
    { idx: 5, bits: [1, 0, 1], name: '离', nature: '火', sym: '☲', trait: '光明附丽' },
    { idx: 6, bits: [1, 1, 0], name: '兑', nature: '泽', sym: '☱', trait: '喜悦润泽' },
    { idx: 7, bits: [1, 1, 1], name: '乾', nature: '天', sym: '☰', trait: '刚健不息' }
  ];

  // Complete 64 King Wen hexagrams indexed by val = lowerIdx * 8 + upperIdx (0..63)
  // Entry: [kingWenNo, shortName, fullName, classicImage, modernSense]
  const HEX64 = [
    // lower = 0 (坤地)
    [2,  '坤', '坤为地',   '地势坤，君子以厚德载物。',       '柔顺承载、蓄力待发，以包容与务实成就长远根基。'],
    [23, '剥', '山地剥',   '山附于地，剥；上以厚下安宅。',   '旧势渐剥、表面承压，此时宜守本固基，切忌盲目冒进。'],
    [8,  '比', '水地比',   '地上有水，比；先王以建万国亲诸侯。', '水润大地、亲密协和，适合寻找同道盟友、凝聚共识。'],
    [20, '观', '风地观',   '风行地上，观；先王以省方观民设教。', '退后一步冷静观察全局，看清风向后再落子决策。'],
    [16, '豫', '雷地豫',   '雷出地奋，豫；先王以作乐崇德。', '春雷破土、顺势欢愉，宜借势而起，同时防备安逸懈怠。'],
    [35, '晋', '火地晋',   '明出地上，晋；君子以自昭明德。', '旭日初升于大地，才华得见、步步晋升的明朗之象。'],
    [45, '萃', '泽地萃',   '泽上于地，萃；君子以除戎器戒不虞。', '水流汇聚成泽、人气资源聚拢，同时须立规矩防隐患。'],
    [12, '否', '天地否',   '天地不交，否；君子以俭德辟难。', '上下失联、沟通梗阻，此时宜收敛锋芒、静修内功待转机。'],

    // lower = 1 (艮山)
    [15, '谦', '地山谦',   '地中有山，谦；君子以裒多益寡。', '高山藏于平地之下，内蕴厚重而外显谦和，六十四卦中独吉之德。'],
    [52, '艮', '艮为山',   '兼山，艮；君子以思不出其位。',   '重山并立、动静有时，懂得在恰当处停步沉淀，方见清明。'],
    [39, '蹇', '水山蹇',   '山上有水，蹇；君子以反身修德。', '前有险水、后有高山，行路受阻时最宜回头自省、绕道借力。'],
    [53, '渐', '风山渐',   '山上有木，渐；君子以居贤德善俗。', '山木逐年成荫，循序渐进、稳扎稳打比急功近利走得更远。'],
    [62, '小过', '雷山小过', '山上有雷，小过；君子以行过乎恭。', '飞鸟遗音、宜下不宜上，适合处理细节小事，大事宜慎。'],
    [56, '旅', '火山旅',   '山上有火，旅；君子以明慎用刑。', '行旅他乡、居无定所，保持谦慎灵活，不恋旧巢方能安行。'],
    [31, '咸', '泽山咸',   '山上有泽，咸；君子以虚受人。',   '无心之感最为真诚，以虚怀若谷的心态彼此共振相通。'],
    [33, '遁', '天山遁',   '天下有山，遁；君子以远小人。',   '退隐不是怯懦，而是在大势未至时主动抽身、保存实力。'],

    // lower = 2 (坎水)
    [7,  '师', '地水师',   '地中有水，师；君子以容民畜众。', '如地下水般潜藏众力，成大事须纪律严明、择贤主帅。'],
    [4,  '蒙', '山水蒙',   '山下出泉，蒙；君子以果行育德。', '山下初涌清泉，处于启蒙求知阶段，重在虚心问道与持续实践。'],
    [29, '坎', '坎为水',   '水洊至，习坎；君子以常德行习教事。', '重重险渊接踵而至，唯有如流水般守信不绝，方能穿峡而出。'],
    [59, '涣', '风水涣',   '风行水上，涣；先王以享于帝立庙。', '春风吹散寒冰，僵局与隔阂正在瓦解，宜顺势重聚人心。'],
    [40, '解', '雷水解',   '雷雨作，解；君子以赦过宥罪。',   '雷雨降落、久郁顿解，困局松动后宜快刀斩乱麻、轻装前行。'],
    [64, '未济', '火水未济', '火在水上，未济；君子以慎辨物居方。', '周易终章而非终结：事犹未竟，恰意味着新的循环与希望正在酝酿。'],
    [47, '困', '泽水困',   '泽无水，困；君子以致命遂志。',   '泽干水竭、资源窘迫，外境虽困而心志不折，守默待时。'],
    [6,  '讼', '天水讼',   '天与水违行，讼；君子以作事谋始。', '天上行、水下流，方向相悖易生争端，宜早定边界、止讼求中。'],

    // lower = 3 (巽风)
    [46, '升', '地风升',   '地中生木，升；君子以顺德积小以高大。', '种子破土成林，顺势而上、日积月累的稳健成长之象。'],
    [18, '蛊', '山风蛊',   '山下有风，蛊；君子以振民育德。', '器久生蠹、积弊已深，正是彻底清理旧账、革故鼎新的起点。'],
    [48, '井', '水风井',   '木上有水，井；君子以劳民劝相。', '改邑不改井，恒久稳定的底层能力如同深井甘泉，永不枯竭。'],
    [57, '巽', '巽为风',   '随风，巽；君子以申命行事。',     '清风无孔不入，以温和耐心、反复沟通的方式润物无声地推进。'],
    [32, '恒', '雷风恒',   '雷风，恒；君子以立不易方。',     '雷风相伴相成，长期主义不是僵化不变，而是在变化中守住核心方向。'],
    [50, '鼎', '火风鼎',   '木上有火，鼎；君子以正位凝命。', '燃木炊鼎、化生为熟，象征制度成熟、才德汇聚与稳重鼎新。'],
    [28, '大过', '泽风大过', '泽灭木，大过；君子以独立不惧。', '栋梁承重已近极限，非常时期需敢于独立担当、果断减负转圜。'],
    [44, '姤', '天风姤',   '天下有风，姤；后以施命诰四方。', '不期而遇的微风信号，细微苗头初现，宜敏锐洞察其后续趋势。'],

    // lower = 4 (震雷)
    [24, '复', '地雷复',   '雷在地中，复；先王以至日闭关。', '一阳来复于冬至，微弱新生力量刚刚破土，宜静养呵护勿急拔苗。'],
    [27, '颐', '山雷颐',   '山下有雷，颐；君子以慎言语节饮食。', '形似口颊咀嚼，提醒人们管住言行与欲望，以正道滋养身心。'],
    [3,  '屯', '水雷屯',   '云雷，屯；君子以经纶。',         '草木初生破土之艰，万事开头难但生机勃勃，宜理清头绪步步推进。'],
    [42, '益', '风雷益',   '风雷，益；君子以见善则迁有过则改。', '风助雷势、损上益下，主动分享与自我迭代会带来双向增长。'],
    [51, '震', '震为雷',   '洊雷，震；君子以恐惧修省。',     '惊雷乍响虽令人震动，若能临危不乱、借机警醒，反成转运契机。'],
    [21, '噬嗑', '火雷噬嗑', '雷电，噬嗑；先王以明罚敕法。', '口中有梗须咬合嚼碎，面对卡点障碍要果断立规、直面解决。'],
    [17, '随', '泽雷随',   '泽中有雷，随；君子以向晦入宴息。', '顺应时势、随方就圆，该动则动、该歇则歇，不与规律硬拧。'],
    [25, '无妄', '天雷无妄', '天下雷行，物与无妄。',         '顺乎自然本心、不存侥幸妄念，脚踏实地做事自有坦途。'],

    // lower = 5 (离火)
    [36, '明夷', '地火明夷', '明入地中，明夷；君子以莅众用晦而明。', '太阳沉入地平线，光明暂被遮蔽，最宜韬光养晦、外柔内明。'],
    [22, '贲', '山火贲',   '山下有火，贲；君子以明庶政无敢折狱。', '夕阳映照山林、文采斐然，美感与修饰锦上添花，但仍须以实质为本。'],
    [63, '既济', '水火既济', '水在火上，既济；君子以思患而豫防之。', '水火交融、六爻各得其位，大功告成之时恰须居安思危、谨防松懈。'],
    [37, '家人', '风火家人', '风自火出，家人；君子以言有物而行有恒。', '由内而外修齐治平，先把小团队与身边的秩序理顺，方能影响外界。'],
    [55, '丰', '雷火丰',   '雷电皆至，丰；君子以折狱致刑。', '如日中天、丰盛极盛，当盛之时宜明察果断，亦须预知日昃月盈。'],
    [30, '离', '离为火',   '明两作，离；大人以继明照于四方。', '火焰必有所附方能长燃，保持清澈洞察与可靠依托，光明生生不息。'],
    [49, '革', '泽火革',   '泽中有火，革；君子以治历明时。', '水火相息、旧壳难容，顺应时代节律主动彻底变革，焕然一新。'],
    [13, '同人', '天火同人', '天与火，同人；君子以类族辨物。', '志同道合者跨越私圈走向广阔天地，开放协作必成大器。'],

    // lower = 6 (兑泽)
    [19, '临', '地泽临',   '泽上有地，临；君子以教思无穷。', '二阳渐长、势头向好，以宽厚视野亲临一线、提携同行。'],
    [41, '损', '山泽损',   '山下有泽，损；君子以惩忿窒欲。', '做减法往往比做加法更难，主动舍弃冗余执念，反能积蓄真力。'],
    [60, '节', '水泽节',   '泽上有水，节；君子以制数度议德行。', '湖泽有堤方能蓄水，合理的边界与节奏让系统长久运转，过犹不及。'],
    [61, '中孚', '风泽中孚', '泽上有风，中孚；君子以议狱缓死。', '外实中虚、诚信如风拂水面自然生波，真挚信用能穿透一切隔阂。'],
    [54, '归妹', '雷泽归妹', '泽上有雷，归妹；君子以永终知敝。', '热情冲动易忽略长远结构，做关键选择前多想一步未来收尾。'],
    [38, '睽', '火泽睽',   '上火下泽，睽；君子以同而异。',   '火向上炎、泽向下润，彼此不同未必是坏事，求同存异反生张力。'],
    [58, '兑', '兑为泽',   '丽泽，兑；君子以朋友讲习。',     '两泽相连互相滋润，开放切磋、分享愉悦让彼此共同丰盈。'],
    [10, '履', '天泽履',   '上天下泽，履；君子以辨上下定民志。', '如履虎尾而以礼待之，面对高风险挑战时，清醒克制与秩序感是最强护甲。'],

    // lower = 7 (乾天)
    [11, '泰', '地天泰',   '天地交，泰；后以财成天地之道。', '天气下济、地气上升，上下畅通共鸣的黄金通泰局面。'],
    [26, '大畜', '山天大畜', '天在山中，大畜；君子以多识前言往行。', '大山蕴藏浩瀚天力，厚积学识与能力，蓄满而后大用。'],
    [5,  '需', '水天需',   '云上于天，需；君子以饮食宴乐。', '乌云已聚但雨尚未落，不必焦躁强求，从容准备静候天时成熟。'],
    [9,  '小畜', '风天小畜', '风行天上，小畜；君子以懿文德。', '密云不雨、蓄势尚浅，适合精雕细琢局部细节，等待量变积累。'],
    [34, '大壮', '雷天大壮', '雷在天上，大壮；君子以非礼弗履。', '声势浩大、能量爆棚，越是强盛越要守住分寸，避免刚愎过头。'],
    [14, '大有', '火天大有', '火在天上，大有；君子以遏恶扬善。', '烈日当空普照万物，资源丰沛之时以公正善意回馈四方。'],
    [43, '夬', '泽天夬',   '泽上于天，夬；君子以施禄及下。', '五阳决一阴，关键节点需果断公开决断，但切忌仗势傲慢。'],
    [1,  '乾', '乾为天',   '天行健，君子以自强不息。',       '纯阳刚健、生生不息，从潜龙勿用到飞龙在天，重在审时度势、知进知退。']
  ];

  const YAO_NAMES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  const TARGET_IDS = new Set(['eso-yj-bagua', 'eso-yj-dayan', 'civ-math-binary']);

  function bitsToVal(bits) {
    // bits[0]=bottom(MSB=32) .. bits[5]=top(LSB=1) -> exact Shao Yong / Leibniz 1703 encoding
    return (bits[0] << 5) | (bits[1] << 4) | (bits[2] << 3) | (bits[3] << 2) | (bits[4] << 1) | bits[5];
  }
  function valToBits(v) {
    return [(v >> 5) & 1, (v >> 4) & 1, (v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1];
  }
  function lowerOf(bits) { return (bits[0] << 2) | (bits[1] << 1) | bits[2]; }
  function upperOf(bits) { return (bits[3] << 2) | (bits[4] << 1) | bits[5]; }

  function mountYijingLab(container, node) {
    const A = window.Atlas;
    const esc = A ? A.escapeHtml : s => String(s ?? '');

    // Default hexagram tailored to the entry node:
    // - eso-yj-bagua: 地天泰 (111000, #11) or 乾为天 (111111, #1) — let's start on 水火既济 (#63) or 地天泰 (#11) which visually shows both Yin & Yang immediately!
    // - civ-math-binary: 剥 (#23, 000001 = 1) or 离 (#30, 101101 = 45) -> start on 离为火 (101101 = 45) for crisp binary symmetry!
    let bits = node.id === 'civ-math-binary' ? [1, 0, 1, 1, 0, 1] : [1, 1, 1, 0, 0, 0];
    let showMatrix = node.id === 'civ-math-binary';
    let lastOp = '';
    let animating = false;

    container.innerHTML = `<section class="micro-lab" aria-label="周易六十四卦交互推演仪"></section>`;
    const root = container.querySelector('.micro-lab');

    function render(flashIdx = -1) {
      const val = bitsToVal(bits);
      const loIdx = lowerOf(bits);
      const upIdx = upperOf(bits);
      const lo = TRIGRAMS[loIdx];
      const up = TRIGRAMS[upIdx];
      const [kwNo, shortName, fullName, classic, sense] = HEX64[val];
      const binStr = bits.join('');

      // Render 6 lines top (index 5 = 上爻) down to bottom (index 0 = 初爻)
      const linesHtml = [5, 4, 3, 2, 1, 0].map(i => {
        const isYang = bits[i] === 1;
        const posLabel = YAO_NAMES[i];
        const bitWeight = 1 << (5 - i);
        const isSplit = i === 3;
        return `
          <button type="button" class="yj-row ${isYang ? 'is-yang' : 'is-yin'} ${flashIdx === i ? 'is-flash' : ''} ${isSplit ? 'is-mid-sep' : ''}" data-yao="${i}" title="点击翻转${posLabel}（阳↔阴）">
            <span class="yj-pos">${posLabel}</span>
            <span class="yj-bar" aria-hidden="true">${isYang ? '<i></i>' : '<i></i><i></i>'}</span>
            <span class="yj-bit">${isYang ? '1' : '0'}<small>·${bitWeight}</small></span>
          </button>`;
      }).join('');

      // Optional 8x8 Shao Yong / Leibniz square grid (row = lower 0..7, col = upper 0..7)
      let matrixHtml = '';
      if (showMatrix) {
        let cells = '';
        for (let r = 7; r >= 0; r--) {
          for (let c = 0; c < 8; c++) {
            const v = r * 8 + c;
            const [no, sn, fn] = HEX64[v];
            const isCur = v === val;
            cells += `<button type="button" class="yj-cell ${isCur ? 'is-cur' : ''}" data-val="${v}" title="第${no}卦 ${fn} · 二进制 ${v.toString(2).padStart(6, '0')} (${v})">${esc(sn)}</button>`;
          }
        }
        matrixHtml = `
          <div class="yj-matrix-wrap">
            <div class="yj-matrix-meta"><span>伏羲六十四卦方图 · 莱布尼茨 6-Bit 矩阵</span><span>行=下卦 · 列=上卦</span></div>
            <div class="yj-matrix">${cells}</div>
          </div>`;
      }

      root.innerHTML = `
        <div class="ml-head">
          <div class="ml-k"><span class="dot"></span>交互微实验 · 六十四卦推演仪</div>
          <span class="ml-code mono">BIN ${binStr}₂ = ${val}</span>
        </div>

        <div class="yj-stage">
          <div class="yj-lines">${linesHtml}</div>
          <div class="yj-readout">
            <div class="yj-kw mono">第 ${String(kwNo).padStart(2, '0')} 卦${lastOp ? ` · ${esc(lastOp)}` : ''}</div>
            <div class="yj-name">${esc(fullName)}</div>
            <div class="yj-trigrams">
              <span>上 ${up.sym} ${up.name}${up.nature}</span>
              <span>下 ${lo.sym} ${lo.name}${lo.nature}</span>
            </div>
            <div class="yj-classic">${esc(classic)}</div>
            <div class="yj-sense">${esc(sense)}</div>
          </div>
        </div>

        <div class="yj-controls">
          <button type="button" class="mini-btn is-lab-primary" data-op="cast">随机起卦</button>
          <button type="button" class="mini-btn" data-op="cuo" title="六爻阴阳全反（按位取反）">错卦</button>
          <button type="button" class="mini-btn" data-op="zong" title="上下180°颠倒（位序反转）">综卦</button>
          <button type="button" class="mini-btn" data-op="hu" title="取二三四爻为下卦、三四五爻为上卦">互卦</button>
          <button type="button" class="mini-btn ${showMatrix ? 'is-lit' : ''}" data-op="matrix">${showMatrix ? '收起方图' : '64卦方图'}</button>
          <a class="mini-btn" href="./yijing/index.html" target="_blank" rel="noopener" title="打开独立黑金六十四卦起卦游戏页">独立起卦仪 ↗</a>
        </div>
        ${matrixHtml}
        <div class="yj-tip">点按任意一爻即可翻转阴阳，实时观察卦象与 6 位二进制编码同步跃迁。</div>
      `;

      root.querySelectorAll('[data-yao]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (animating) return;
          const idx = Number(btn.dataset.yao);
          bits[idx] = bits[idx] ? 0 : 1;
          lastOp = `动${YAO_NAMES[idx]}`;
          render(idx);
        });
      });

      root.querySelector('[data-op="cast"]')?.addEventListener('click', () => {
        if (animating) return;
        animating = true;
        lastOp = '起卦中';
        const target = Array.from({ length: 6 }, () => (Math.random() < 0.5 ? 0 : 1));
        let step = 0;
        const tick = () => {
          if (!root.isConnected) { animating = false; return; }
          bits[step] = target[step];
          const curStep = step;
          step++;
          if (step < 6) {
            render(curStep);
            setTimeout(tick, 68);
          } else {
            animating = false;
            lastOp = '随机起卦';
            render(5);
          }
        };
        tick();
      });

      root.querySelector('[data-op="cuo"]')?.addEventListener('click', () => {
        if (animating) return;
        bits = bits.map(b => b ^ 1);
        lastOp = '错卦 · 按位取反';
        render(-1);
      });

      root.querySelector('[data-op="zong"]')?.addEventListener('click', () => {
        if (animating) return;
        bits = [...bits].reverse();
        lastOp = '综卦 · 上下颠倒';
        render(-1);
      });

      root.querySelector('[data-op="hu"]')?.addEventListener('click', () => {
        if (animating) return;
        // Nuclear hexagram (互卦): lower = [b1, b2, b3], upper = [b2, b3, b4]
        bits = [bits[1], bits[2], bits[3], bits[2], bits[3], bits[4]];
        lastOp = '互卦 · 中爻内蕴';
        render(-1);
      });

      root.querySelector('[data-op="matrix"]')?.addEventListener('click', () => {
        showMatrix = !showMatrix;
        render(-1);
      });

      root.querySelectorAll('[data-val]').forEach(cell => {
        cell.addEventListener('click', () => {
          if (animating) return;
          bits = valToBits(Number(cell.dataset.val));
          lastOp = '方图点选';
          render(-1);
        });
      });
    }

    render(-1);
  }

  // Extensible Micro-Lab Registry
  const registry = new Map();
  TARGET_IDS.forEach(id => registry.set(id, mountYijingLab));

  window.AtlasLabs = {
    has: id => registry.has(id),
    mount: (el, node) => {
      if (!el || !node) return false;
      const fn = registry.get(node.id);
      if (!fn) return false;
      fn(el, node);
      return true;
    },
    _HEX64: HEX64,
    _TRIGRAMS: TRIGRAMS
  };
})();
