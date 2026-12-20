export const GRID_SIZE = 8;
export const TOTAL_PIXELS = 64;

export function toBinary6(n: number): string {
  return Math.max(0, Math.min(63, n)).toString(2).padStart(6, '0');
}

export function toBinary4(n: number): string {
  return Math.max(0, Math.min(15, n)).toString(2).padStart(4, '0');
}

export interface FingerPosition {
  x: number; // 0..7
  y: number; // 0..7
}

// Compute 8x8 (64 pixels) monochrome grayscale values (0..255) from a hovering finger shadow
export function computeMonoFrame(
  finger: FingerPosition | null,
  irCutEnabled: boolean
): number[] {
  return Array.from({ length: TOTAL_PIXELS }, (_, idx) => {
    if (!finger) return irCutEnabled ? 236 : 250;
    const row = Math.floor(idx / GRID_SIZE);
    const col = idx % GRID_SIZE;
    const dist = Math.hypot(col - finger.x, row - finger.y);
    const shadow = Math.exp(-(dist * dist) / 2.2) * 208;
    const irLeak = irCutEnabled ? 0 : 28;
    return Math.max(16, Math.min(255, Math.round(236 - shadow + irLeak)));
  });
}

// Compute weighted center of mass of the darkest pixels under the finger on an 8x8 array
export function computeShadowCenter(monoValues: number[]): {
  x: number;
  y: number;
  hasFinger: boolean;
  darkestIndex: number;
  darkestValue: number;
} {
  let totalWeight = 0;
  let sumX = 0;
  let sumY = 0;
  let darkestIndex = 0;
  let darkestValue = 255;

  monoValues.forEach((val, idx) => {
    if (val < darkestValue) {
      darkestValue = val;
      darkestIndex = idx;
    }
    const darkness = Math.max(0, 220 - val);
    const weight = darkness * darkness;
    const row = Math.floor(idx / GRID_SIZE);
    const col = idx % GRID_SIZE;
    sumX += col * weight;
    sumY += row * weight;
    totalWeight += weight;
  });

  if (totalWeight < 100) {
    return { x: 3.5, y: 3.5, hasFinger: false, darkestIndex, darkestValue };
  }

  return {
    x: sumX / totalWeight,
    y: sumY / totalWeight,
    hasFinger: true,
    darkestIndex,
    darkestValue,
  };
}

export type FingerPathId = 'circle' | 'swipe' | 'zigzag' | 'vertical';

export const FINGER_PATHS: { id: FingerPathId; name: string }[] = [
  { id: 'circle', name: '画圆圈' },
  { id: 'swipe', name: '左右滑' },
  { id: 'zigzag', name: '走 Z 字' },
  { id: 'vertical', name: '上下滑' },
];

export function sampleFingerPath(pathId: FingerPathId, step: number): FingerPosition {
  const t = (step % 32) / 32;
  if (pathId === 'circle') {
    const angle = t * Math.PI * 2;
    return {
      x: 3.5 + Math.cos(angle) * 2.1,
      y: 3.5 + Math.sin(angle) * 2.1,
    };
  }
  if (pathId === 'swipe') {
    const wave = Math.sin(t * Math.PI * 2);
    return { x: 3.5 + wave * 2.5, y: 3.5 };
  }
  if (pathId === 'vertical') {
    const wave = Math.sin(t * Math.PI * 2);
    return { x: 3.5, y: 3.5 + wave * 2.5 };
  }
  // zigzag across 8x8 rows
  const s = step % 64;
  const row = Math.floor(s / 8);
  const col = row % 2 === 0 ? s % 8 : 7 - (s % 8);
  return { x: col, y: row };
}

export type ComponentId =
  | 'bpw34'
  | 'ircut'
  | 'lm324'
  | 'vground'
  | 'mux'
  | 'socket'
  | 'arduino';

export interface ComponentSpec {
  id: ComponentId;
  order: string;
  name: string;
  nickname: string;
  count: string;
  accent: string;
  summary: string;
  kidStory: string;
  scienceFact: string;
  roleNote: string;
}

export const COMPONENT_SPECS: ComponentSpec[] = [
  {
    id: 'bpw34',
    order: '01',
    name: 'BPW34 光电二极管',
    nickname: '光能小门卫',
    count: '64 颗 · 排成 8×8',
    accent: '#D97706',
    summary: '每一颗就是一个黑白像素点，把照过来的明暗变成小小的电流。',
    kidStory:
      '想象它是一扇神奇的太阳能小门。光线小精灵撞进门里，就会推开里面的电子宝宝，形成一条流动的小溪。手指一遮挡，光变少了，小溪立刻变慢！64 颗排得密密的，抓手指位置更准！',
    scienceFact:
      '内部是 PIN 结构（P 型 — 本征 I 型 — N 型）。光子被 I 层吸收后产生电子-空穴对，在电场作用下形成光电流，实现“光 → 电”的线性转换。',
    roleNote: '64 颗小门卫排成 8×8 大方阵，分辨率比小阵列高很多，鼠标移动更细腻顺滑！',
  },
  {
    id: 'ircut',
    order: '02',
    name: '红外截止滤光片',
    nickname: '隐形光大保镖',
    count: '整板覆盖 1 片',
    accent: '#475569',
    summary: '挡住眼睛看不见的“红外光”，让影子的明暗判断更准更干脆。',
    kidStory:
      '阳光和灯管里藏着人类看不见的“红外光小怪兽”，它们有时候能穿过阴影偷溜进来。大保镖站在最前面，把红外光弹回去，保证只看真正的可见光影子！',
    scienceFact:
      '硅光电二极管对近红外光响应很强。整板覆盖 IR-Cut 滤光片可以滤掉红外波段干扰，让 64 路黑白亮度信号更干净稳定。',
    roleNote: '挡住环境里多余的红外光后，手指遮挡时的黑白对比度更明显，光标不易乱跳。',
  },
  {
    id: 'lm324',
    order: '03',
    name: 'LM324 跨阻放大器',
    nickname: '超级大喇叭',
    count: '16 片 · 共 64 路',
    accent: '#0284C7',
    summary: '把像蚊子叫一样小的电流，放大成 Arduino 听得清的电压！',
    kidStory:
      '光电二极管挤出的电流只有微安级，Arduino 根本听不见。每片 LM324 里有 4 个小喇叭，16 片刚好凑齐 64 个！旁边的小电容就像海绵垫，吸收多余的“杂音抖动”。',
    scienceFact:
      '运放利用“虚短”让反相端跟随 2.5V 虚拟地，电流全部流过反馈电阻 Rf，满足 Vout = I光 × Rf。并联电容 Cf 用于抑制自激和噪声。',
    roleNote: '64 路独立放大电路，让每一格的微小阴影变化都能变成清晰的大幅度电压！',
  },
  {
    id: 'vground',
    order: '04',
    name: '虚拟地 (2.5V 偏置)',
    nickname: '跷跷板的支点',
    count: '2 颗 10kΩ + 1 缓冲运放',
    accent: '#0D9488',
    summary: '给电路搭一个正中间的“起跑线”，让信号上下都能自由摇摆。',
    kidStory:
      'Arduino 只有 0V 到 5V 的电，没有负数。如果信号从 0V 起步，往下一摆就会“撞到地板被剪平”！我们把 5V 对半切成 2.5V 当跷跷板支点，信号就能安心上下荡秋千啦！',
    scienceFact:
      '用两个 10kΩ 电阻把 5V 分压为 2.5V，再经电压跟随器缓冲成低阻抗参考电位，给 64 路运放提供统一的基准点，避免输出信号被削底。',
    roleNote: '统一的 2.5V 参考电位，让 64 格传感器可以用同一把尺子比谁更亮、谁更暗。',
  },
  {
    id: 'mux',
    order: '05',
    name: 'CD74HC4067 多路复用器',
    nickname: '超级火车道岔',
    count: '4 片 × 16 路 = 64 路',
    accent: '#2563EB',
    summary: '4 片道岔一起配合，用 6 位密码控制 64 条铁轨轮流向 Arduino 报数。',
    kidStory:
      '一片 CD74HC4067 能管 16 颗小眼睛，所以我们请来 4 片当队长！用 2 个开关（M1 M0）选“哪一队”，再用 4 个开关（S3~S0）选“队里第几号”，拼成 6 位密码就能叫到全部 0~63 号！',
    scienceFact:
      '每片含 16 个 CMOS 模拟开关（EN 拉低工作）。4 片复用器共用 S0~S3 地址线，配合片选信号，实现 64 通道顺序扫描读出。',
    roleNote: '快速轮流扫一遍 64 格，既省下了 Arduino 模拟引脚，又能跟上手指滑动！',
  },
  {
    id: 'socket',
    order: '06',
    name: 'DIP IC 插座',
    nickname: '防烫安全小床',
    count: '垫在芯片下方',
    accent: '#EA580C',
    summary: '先把插座焊到洞洞板上，等冷却了再把芯片轻轻按进去。',
    kidStory:
      '电烙铁烫得像开水一样！如果直接焊芯片，芯片宝宝可能会被烫晕。给它准备一张弹性金属小床，焊好小床再请芯片“入住”，哪片坏了还能一秒拔下来换新的！',
    scienceFact:
      '内部弹性金属触点夹紧芯片引脚，底部焊在洞洞板上，既隔绝焊接高温损伤，也方便 64 通道大规模调试与更换元件。',
    roleNote: '芯片数量变多以后，可插拔插座让检查故障和更换芯片变得特别省心！',
  },
  {
    id: 'arduino',
    order: '07',
    name: 'Arduino 与重心算法',
    nickname: '报数员与小侦探',
    count: '1 块 Uno + 电脑程序',
    accent: '#0891B2',
    summary: 'Arduino 收集 64 个黑白亮度数字，电脑找出黑影中心操控鼠标！',
    kidStory:
      'Arduino 就像勤快的点名员：从 000000 一路喊到 111111，记下 64 个格子的明暗发给电脑。电脑里的小侦探把最暗的那片找出来，算出平衡中心，那就是手指的位置！',
    scienceFact:
      'Arduino 循环切换 6 位地址并读取模拟电压，构建 8×8 黑白灰度矩阵；电脑程序通过加权重心公式计算阴影中心 (X, Y)，转换成鼠标光标移动。',
    roleNote: '64 个像素一起参与计算，哪怕手指只轻轻挪动一点点，重心也能精准察觉！',
  },
];

export const PIPELINE_STEPS = [
  { id: 'light', short: '光照', title: '环境光照下来', desc: '明亮的光均匀照在 8×8 黑白传感器板上。' },
  { id: 'shadow', short: '挡光', title: '手指投下黑影', desc: '手指靠近哪一片，那一小块的格子就变暗。' },
  { id: 'diode', short: '光电流', title: '变成小电流', desc: '64 颗 BPW34 把明暗强弱转换成微安级电流。' },
  { id: 'amp', short: '电压', title: '放大成电压', desc: '16 片 LM324 在 2.5V 支点上放大 64 路电压。' },
  { id: 'mux', short: '选通', title: '4 片道岔点名', desc: '4 片 CD74HC4067 按 6 位密码轮流送出 0~63 号。' },
  { id: 'cursor', short: '光标', title: '算出手指位置', desc: '电脑读取 64 个灰度值，算出黑影重心移动光标！' },
] as const;
