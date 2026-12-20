import { PointerEvent, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Play, RotateCcw } from 'lucide-react';
import {
  GRID_SIZE,
  computeMonoFrame,
  computeShadowCenter,
  toBinary6,
} from '../data/cmosData';

export interface MikutapStageHandle {
  triggerRegionDown: (region: number) => void;
  triggerRegionUp: (region: number, allReleased: boolean) => void;
}

interface MikutapStageProps {
  wsConnected?: boolean;
  wsPixels?: number[] | null;
  wsActiveRegions?: number[];
}

export const MikutapStage = forwardRef<MikutapStageHandle, MikutapStageProps>(
  function MikutapStage({ wsConnected = false, wsPixels = null, wsActiveRegions = [] }, ref) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const isPadDownRef = useRef(false);
  const lastCellRef = useRef(-1);

  const [autoMode, setAutoMode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [fingerPos, setFingerPos] = useState<{ x: number; y: number }>({
    x: 3.5,
    y: 3.5,
  });
  const [lastIdx, setLastIdx] = useState(27);
  const [eventCount, setEventCount] = useState(0);

  useImperativeHandle(ref, () => ({
    triggerRegionDown(region: number) {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'mikutap-region-down', region },
        window.location.origin
      );
      const col = region % 8;
      const row = Math.floor(region / 8);
      setFingerPos({ x: col, y: Math.min(7, row * 2 + 0.5) });
      setLastIdx(Math.min(63, Math.min(7, row * 2) * 8 + col));
      setEventCount((c) => c + 1);
    },
    triggerRegionUp(region: number, allReleased: boolean) {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'mikutap-region-up', region, allReleased },
        window.location.origin
      );
    },
  }));

  const monoValues = useMemo(() => {
    if (wsConnected && wsPixels && wsPixels.length === 64) {
      return wsPixels.map((v) => Math.max(0, Math.min(255, Math.round((v / 1023) * 255))));
    }
    return computeMonoFrame(fingerPos, true);
  }, [wsConnected, wsPixels, fingerPos]);
  const shadowCenter = useMemo(
    () => computeShadowCenter(monoValues),
    [monoValues]
  );

  // Listen to pointer activity from inside the original Mikutap iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data;
      if (!data || data.type !== 'mikutap-pointer') return;
      const gx = Math.max(0, Math.min(GRID_SIZE - 1, data.nx * (GRID_SIZE - 1)));
      const gy = Math.max(0, Math.min(GRID_SIZE - 1, data.ny * (GRID_SIZE - 1)));
      const col = Math.min(GRID_SIZE - 1, Math.floor(data.nx * GRID_SIZE));
      const row = Math.min(GRID_SIZE - 1, Math.floor(data.ny * GRID_SIZE));
      setFingerPos({ x: gx, y: gy });
      setLastIdx(row * GRID_SIZE + col);
      setEventCount((c) => c + 1);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Forward ESC key to exit expanded view
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  const sendToIframe = (nx: number, ny: number, kind: 'down' | 'move' | 'up') => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'mikutap-touch', nx, ny, kind },
      window.location.origin
    );
  };

  const handlePadPointer = (
    e: PointerEvent<HTMLDivElement>,
    kind: 'down' | 'move' | 'up'
  ) => {
    if (kind === 'up') {
      isPadDownRef.current = false;
      sendToIframe(0.5, 0.5, 'up');
      return;
    }
    if (kind === 'move' && !isPadDownRef.current && e.pointerType === 'mouse') {
      return;
    }
    if (kind === 'down') {
      isPadDownRef.current = true;
    }

    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
    const gx = nx * (GRID_SIZE - 1);
    const gy = ny * (GRID_SIZE - 1);
    const col = Math.floor(nx * GRID_SIZE);
    const row = Math.floor(ny * GRID_SIZE);
    const idx = row * GRID_SIZE + col;

    setFingerPos({ x: gx, y: gy });
    setLastIdx(idx);

    if (kind === 'down' || idx !== lastCellRef.current) {
      lastCellRef.current = idx;
      setEventCount((c) => c + 1);
      sendToIframe(nx, ny, kind);
    }
  };

  const iframeSrc = autoMode
    ? '/mikutap/index.html?auto=1'
    : '/mikutap/index.html';

  const handleToggleAuto = () => {
    setAutoMode((prev) => !prev);
    setIframeKey((k) => k + 1);
  };

  const handleReload = () => {
    setIframeKey((k) => k + 1);
    setEventCount(0);
  };

  const handleQuickStart = () => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'mikutap-start' },
      window.location.origin
    );
  };

  return (
    <section
      id="mikutap"
      className="py-16 sm:py-22 bg-[#F6F8FB] border-t border-slate-200/80"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0F766E] mb-2">
              05 · 原版 Mikutap × 64 像素光感联动
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              直接使用原版 Mikutap 音库与动画
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              完整嵌入了 <span className="font-mono text-sm">AkariRin/mikutap</span> 原版程序、初音未来原版采样音库（main.json / track.json）与 PixiJS + GSAP 动画。点左侧原版画面，或在右侧 8×8 黑白触控板上滑动，两边会实时同步联动！
            </p>
          </div>

          <a
            href="https://github.com/AkariRin/mikutap"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-slate-500 hover:text-[#0284C7] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            原版仓库：AkariRin/mikutap
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleQuickStart}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                点击开始原版
              </button>
              <button
                type="button"
                onClick={handleToggleAuto}
                className={`px-3.5 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  autoMode
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {autoMode ? '切回手动演奏' : '原版自动演奏 (?auto=1)'}
              </button>
              <button
                type="button"
                onClick={handleReload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                重新加载
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-4 h-4" />
              放大体验
            </button>
          </div>

          {/* 2-Zone Fusion: Original Mikutap Iframe + Synced 8x8 Monochrome Sensor Pad */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_0.55fr] gap-6 items-stretch">
            <div
              className={
                expanded
                  ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col'
                  : 'relative min-h-[400px] sm:min-h-[460px] rounded-2xl overflow-hidden border border-slate-200 bg-[#FFCBCC]'
              }
            >
              {expanded && (
                <div className="h-12 px-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                  <span className="text-sm font-semibold">
                    原版 Mikutap 全屏体验（按 Esc 退出）
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpanded(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer"
                  >
                    <Minimize2 className="w-4 h-4" />
                    退出全屏
                  </button>
                </div>
              )}
              <iframe
                key={iframeKey}
                ref={iframeRef}
                src={iframeSrc}
                title="原版 Mikutap 互动音画"
                allow="autoplay"
                className={
                  expanded
                    ? 'w-full flex-1 border-0'
                    : 'w-full h-full min-h-[400px] sm:min-h-[460px] border-0 block'
                }
              />
            </div>

            {/* Right: Synced 8x8 Monochrome Sensor Controller */}
            <div className="flex flex-col justify-between bg-[#F8FAFC] rounded-2xl border border-slate-200 p-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  联动 8×8 黑白触控板
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  先点左侧“!开始!”加载原版音库，之后既可以直接点左边，也可以在这里拖动，驱动原版发声和动画！
                </p>

                <div
                  ref={padRef}
                  onPointerDown={(e) => handlePadPointer(e, 'down')}
                  onPointerMove={(e) => handlePadPointer(e, 'move')}
                  onPointerUp={(e) => handlePadPointer(e, 'up')}
                  onPointerLeave={(e) => handlePadPointer(e, 'up')}
                  className="relative mt-4 grid grid-cols-8 gap-0.5 p-2 rounded-xl bg-slate-900 aspect-square w-full select-none touch-none cursor-crosshair"
                >
                  {monoValues.map((val, idx) => (
                    <div
                      key={idx}
                      className={`aspect-square rounded-[3px] transition-colors duration-75 ${
                        idx === lastIdx ? 'ring-2 ring-[#39C5BB]' : ''
                      }`}
                      style={{ backgroundColor: `rgb(${val}, ${val}, ${val})` }}
                    />
                  ))}
                  <div
                    className="pointer-events-none absolute w-6 h-6 -ml-3 -mt-3 rounded-full border-2 border-[#39C5BB] transition-all duration-75"
                    style={{
                      left: `${((shadowCenter.x + 0.5) / GRID_SIZE) * 90 + 5}%`,
                      top: `${((shadowCenter.y + 0.5) / GRID_SIZE) * 90 + 5}%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs font-mono tabular-nums bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">当前像素</span>
                  <span className="font-bold text-slate-900">#{lastIdx}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">6 位地址</span>
                  <span className="font-bold text-[#0F766E]">
                    {toBinary6(lastIdx)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">重心位置</span>
                  <span className="font-bold text-slate-900">
                    ({shadowCenter.x.toFixed(1)}, {shadowCenter.y.toFixed(1)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">联动次数</span>
                  <span className="font-bold text-slate-900">{eventCount}</span>
                </div>
                {wsConnected && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">硬件激活区</span>
                    <span className="font-bold text-[#0284C7]">
                      {wsActiveRegions.length > 0 ? wsActiveRegions.join(',') : '无'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            说明：使用来自 AkariRin/mikutap（MIT License）的原始音库文件、PixiJS 渲染器与 GSAP 动画脚本，保留完整声音来源与作者署名（Hatsune Miku / daniwell）。
          </p>
        </div>
      </div>
    </section>
  );
});
