import { PointerEvent, useMemo, useRef, useState } from 'react';
import { Hand, MousePointer2, RotateCcw } from 'lucide-react';
import { computeMonoFrame, computeShadowCenter } from '../data/cmosData';

interface TargetBubble {
  id: number;
  x: number; // 0..100 %
  y: number; // 0..100 %
  label: string;
}

const INITIAL_TARGETS: TargetBubble[] = [
  { id: 1, x: 24, y: 28, label: '点亮 1' },
  { id: 2, x: 74, y: 26, label: '点亮 2' },
  { id: 3, x: 52, y: 54, label: '点亮 3' },
  { id: 4, x: 28, y: 76, label: '点亮 4' },
  { id: 5, x: 76, y: 74, label: '点亮 5' },
];

export function TouchpadDemo() {
  const padRef = useRef<HTMLDivElement>(null);
  const [fingerPos, setFingerPos] = useState<{ x: number; y: number } | null>({
    x: 3.5,
    y: 3.5,
  });
  const [caughtIds, setCaughtIds] = useState<number[]>([]);
  const [imgError, setImgError] = useState(false);

  const pixelValues = useMemo(
    () => computeMonoFrame(fingerPos, true),
    [fingerPos]
  );

  const detectedPos = useMemo(
    () => computeShadowCenter(pixelValues),
    [pixelValues]
  );

  const cursorPctX = Math.max(6, Math.min(94, (detectedPos.x / 7) * 86 + 7));
  const cursorPctY = Math.max(8, Math.min(92, (detectedPos.y / 7) * 82 + 9));

  const updatePointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const gridX = relX * 7;
    const gridY = relY * 7;
    setFingerPos({ x: gridX, y: gridY });

    const curX = (gridX / 7) * 86 + 7;
    const curY = (gridY / 7) * 82 + 9;
    INITIAL_TARGETS.forEach((t) => {
      if (Math.hypot(curX - t.x, curY - t.y) < 13) {
        setCaughtIds((prev) => (prev.includes(t.id) ? prev : [...prev, t.id]));
      }
    });
  };

  return (
    <section
      id="touchpad"
      className="py-16 sm:py-22 bg-white border-t border-slate-200/80"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="max-w-2xl mb-8">
          <p className="text-sm font-semibold text-[#0284C7] mb-2">
            03 · 触控板互动试玩
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            亲手试玩：用 64 格黑影操控电脑光标
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            在左边 8×8（64 像素）黑白感应板上滑动鼠标或手指，看看光滑的黑影怎么移动，再遥控右边屏幕的光标碰到全部 5 个目标点！
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-8 mb-14">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div className="text-sm text-slate-600">
              当前最暗像素：<strong className="font-mono text-slate-900">#{detectedPos.darkestIndex}</strong>（亮度{' '}
              <strong className="font-mono tabular-nums text-slate-900">{detectedPos.darkestValue}</strong>）
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm font-medium text-slate-700 font-mono tabular-nums">
                已点亮 {caughtIds.length} / {INITIAL_TARGETS.length}
              </div>
              <button
                type="button"
                onClick={() => setCaughtIds([])}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重新挑战
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* Left: Interactive 8x8 (64 pixels) Monochrome Sensor Pad */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-2.5 text-sm">
                <span className="font-bold text-slate-900">
                  黑白 8×8 光电板（移动手指到这里）
                </span>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  X: {detectedPos.x.toFixed(2)} · Y: {detectedPos.y.toFixed(2)}
                </span>
              </div>

              <div
                ref={padRef}
                onPointerMove={updatePointer}
                onPointerDown={updatePointer}
                className="relative grid grid-cols-8 gap-1 p-2.5 rounded-2xl bg-slate-900 aspect-square max-h-[380px] w-full mx-auto select-none touch-none cursor-crosshair overflow-hidden"
              >
                {pixelValues.map((val, idx) => {
                  const isDark = val < 140;
                  return (
                    <div
                      key={idx}
                      className="rounded-md flex items-center justify-center transition-colors duration-75"
                      style={{ backgroundColor: `rgb(${val}, ${val}, ${val})` }}
                    >
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums leading-none ${
                          isDark ? 'text-white/95' : 'text-slate-700'
                        }`}
                      >
                        {val}
                      </span>
                    </div>
                  );
                })}

                {detectedPos.hasFinger && (
                  <div
                    className="pointer-events-none absolute w-10 h-10 -ml-5 -mt-5 rounded-full border-2 border-[#38BDF8] bg-[#0284C7]/20 flex items-center justify-center transition-transform duration-75"
                    style={{
                      left: `${((detectedPos.x + 0.5) / 8) * 92 + 4}%`,
                      top: `${((detectedPos.y + 0.5) / 8) * 92 + 4}%`,
                    }}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-3 text-center">
                64 个数字越小的格子越黑！蓝圈就是电脑算出来的手指中心点。
              </p>
            </div>

            {/* Right: Mini Computer Screen Controlled by Shadow Center */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-2.5 text-sm">
                <span className="font-bold text-slate-900">
                  电脑屏幕（由阴影重心遥控）
                </span>
                <span className="text-xs font-medium text-[#0284C7]">
                  {caughtIds.length === INITIAL_TARGETS.length
                    ? '全部点亮成功！太棒啦！'
                    : '滑动左侧触控板去碰圆点'}
                </span>
              </div>

              <div className="relative flex-1 min-h-[300px] max-h-[380px] rounded-2xl border-2 border-slate-800 bg-gradient-to-br from-[#F8FAFC] to-[#E0F2FE] overflow-hidden">
                <div className="h-7 bg-slate-800 px-3 flex items-center justify-between text-[11px] text-slate-300 font-mono">
                  <span>64 像素触控板测试窗</span>
                  <span className="tabular-nums">
                    ({Math.round(cursorPctX)}%, {Math.round(cursorPctY)}%)
                  </span>
                </div>

                {INITIAL_TARGETS.map((target) => {
                  const caught = caughtIds.includes(target.id);
                  return (
                    <div
                      key={target.id}
                      className={`absolute -ml-7 -mt-7 w-14 h-14 rounded-full flex items-center justify-center text-[11px] font-bold transition-all duration-200 border-2 ${
                        caught
                          ? 'bg-slate-900 border-slate-900 text-white scale-95'
                          : 'bg-white border-[#0284C7] text-[#0369A1] shadow-sm'
                      }`}
                      style={{
                        left: `${target.x}%`,
                        top: `calc(${target.y}% + 12px)`,
                      }}
                    >
                      {caught ? '完成' : target.label}
                    </div>
                  );
                })}

                <div
                  className="pointer-events-none absolute -ml-2 -mt-1 transition-all duration-75 ease-out"
                  style={{
                    left: `${cursorPctX}%`,
                    top: `calc(${cursorPctY}% + 12px)`,
                  }}
                >
                  <div className="relative">
                    <div className="absolute -inset-2 rounded-full border border-[#0284C7]/60 anim-pulse-ring" />
                    <MousePointer2
                      className="w-7 h-7 text-slate-900 fill-white drop-shadow-md"
                      strokeWidth={2}
                    />
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 mt-3 text-center">
                格子越多（8×8 = 64 格），光标跟着手指滑动就越顺滑、越精准！
              </p>
            </div>
          </div>
        </div>

        {/* 3-Step Visual Breakdown */}
        <div
          id="howto"
          className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8 items-center pt-6 border-t border-slate-200/80"
        >
          <div>
            <p className="text-sm font-semibold text-slate-600 mb-2">
              04 · 定位小秘诀
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              电脑是怎么靠 64 个黑白格子找到手指的？
            </h3>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              其实就像小朋友玩跷跷板一样简单！只需要三步，Arduino 和电脑就能配合得又快又准：
            </p>

            <div className="mt-6 space-y-4">
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
                <div className="text-xs font-mono font-bold text-[#0284C7]">01</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  先把 64 格亮度全部记下来
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  没遮挡的格子数值高（接近 236），被手指挡住的格子变黑、数值低（接近 28）。
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
                <div className="text-xs font-mono font-bold text-[#0284C7]">02</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  越黑的格子，给它越大的“重量”
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  用“最大亮度 − 当前亮度”算出黑度，把手指下面最暗的那一片标成重点。
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
                <div className="text-xs font-mono font-bold text-[#0284C7]">03</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  找出平衡重心，控制电脑鼠标
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  算出所有黑格子的加权平均位置 (X, Y)，手指滑到哪，屏幕上的光标就丝滑跟到哪！
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {!imgError ? (
              <img
                src="/src/assets/images/touchpad_64px_story_1797691096457.jpg"
                alt="手指悬停在 8x8 黑白 64 像素传感器板上投下阴影，并控制电脑光标"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-auto object-cover aspect-[16/9]"
              />
            ) : (
              <div className="aspect-[16/9] bg-gradient-to-br from-slate-100 to-sky-50 flex flex-col items-center justify-center p-6 text-center">
                <Hand className="w-10 h-10 text-[#0284C7] mb-2" />
                <div className="text-sm font-bold text-slate-800">
                  8×8 黑白影子感应示意图
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
