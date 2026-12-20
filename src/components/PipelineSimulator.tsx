import { useEffect, useMemo, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldOff,
  StepForward,
  Sun,
} from 'lucide-react';
import {
  FINGER_PATHS,
  FingerPathId,
  PIPELINE_STEPS,
  TOTAL_PIXELS,
  computeMonoFrame,
  computeShadowCenter,
  sampleFingerPath,
  toBinary6,
} from '../data/cmosData';

interface PipelineSimulatorProps {
  irCutEnabled: boolean;
  onIrCutChange: (enabled: boolean) => void;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
}

export function PipelineSimulator({
  irCutEnabled,
  onIrCutChange,
  isPlaying,
  onPlayingChange,
}: PipelineSimulatorProps) {
  const [scanIndex, setScanIndex] = useState(0);
  const [pathStep, setPathStep] = useState(0);
  const [pathId, setPathId] = useState<FingerPathId>('circle');
  const [speedMs, setSpeedMs] = useState(190);

  const fingerPos = useMemo(
    () => sampleFingerPath(pathId, pathStep),
    [pathId, pathStep]
  );
  const monoValues = useMemo(
    () => computeMonoFrame(fingerPos, irCutEnabled),
    [fingerPos, irCutEnabled]
  );
  const shadowInfo = useMemo(
    () => computeShadowCenter(monoValues),
    [monoValues]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setScanIndex((prev) => {
        const next = (prev + 1) % TOTAL_PIXELS;
        if (next % 8 === 0) {
          setPathStep((s) => (s + 1) % 64);
        }
        return next;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs]);

  const handleStep = () => {
    onPlayingChange(false);
    setScanIndex((prev) => {
      const next = (prev + 1) % TOTAL_PIXELS;
      if (next % 8 === 0) setPathStep((s) => (s + 1) % 64);
      return next;
    });
  };

  const handleReset = () => {
    onPlayingChange(false);
    setScanIndex(0);
    setPathStep(0);
  };

  const activeValue = monoValues[scanIndex];
  const binaryAddr = toBinary6(scanIndex);
  const muxChipNum = Math.floor(scanIndex / 16) + 1;
  const muxLocalCh = scanIndex % 16;
  const photocurrentUa = ((activeValue / 255) * 18.5).toFixed(1);
  const amplifiedVoltage = (2.5 + (activeValue / 255) * 2.1).toFixed(2);
  const stageIdx = Math.floor((scanIndex / TOTAL_PIXELS) * 6);

  return (
    <section
      id="pipeline"
      className="py-14 sm:py-20 bg-white border-y border-slate-200/80"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0284C7] mb-2">
              01 · 核心原理总览
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              一道黑影，怎么在 64 个格子里变成鼠标？
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              我们的 8×8 单色阵列只看黑白明暗！手指挡住哪里，哪一片的光线就变暗、电流就变小。跟着动画看 4 片道岔怎么飞快扫完 0~63 号格子，算出手指位置。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
              模拟手指动作
            </span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              {FINGER_PATHS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPathId(p.id);
                    setPathStep(0);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    pathId === p.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live 6-step Progress Chain */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-6">
          {PIPELINE_STEPS.map((step, i) => {
            const isActive = isPlaying ? stageIdx === i : false;
            return (
              <div
                key={step.id}
                className={`px-3 py-2.5 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-[#EFF6FF] border-[#0284C7] text-[#0369A1]'
                    : 'bg-slate-50 border-slate-200/70 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-400">
                  <span>0{i + 1}</span>
                  {i < 5 && <span aria-hidden="true">→</span>}
                </div>
                <div className="text-sm font-bold text-slate-900 mt-0.5 whitespace-nowrap">
                  {step.short}
                </div>
              </div>
            );
          })}
        </div>

        {/* Main Animated Workbench Stage */}
        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-7">
          {/* Top Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onPlayingChange(!isPlaying)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? '暂停扫描' : '自动播放'}
              </button>
              <button
                type="button"
                onClick={handleStep}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <StepForward className="w-4 h-4" />
                单步下一个
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                重置
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onIrCutChange(!irCutEnabled)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  irCutEnabled
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {irCutEnabled ? (
                  <Shield className="w-4 h-4" />
                ) : (
                  <ShieldOff className="w-4 h-4" />
                )}
                {irCutEnabled ? '红外截止片：已盖上' : '红外截止片：已拿开'}
              </button>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 whitespace-nowrap">
                <span>扫描速度</span>
                <input
                  type="range"
                  min={70}
                  max={650}
                  step={20}
                  value={720 - speedMs}
                  onChange={(e) => setSpeedMs(720 - Number(e.target.value))}
                  className="lab-slider w-20"
                  aria-label="扫描速度"
                />
              </label>
            </div>
          </div>

          {/* 4-Column Animated Signal Flow */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.92fr_0.96fr_1.05fr] gap-5 items-stretch">
            {/* Stage A: 8x8 (64 pixels) Monochrome BPW34 Sensor Array */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    64 颗 BPW34 黑白阵列
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    8×8 排布，只感应明暗（0~255）
                  </p>
                </div>
                <Sun
                  className={`w-5 h-5 ${
                    irCutEnabled ? 'text-amber-500' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              </div>

              <div className="relative h-7 mb-2 overflow-hidden rounded-lg bg-slate-900 flex items-center justify-around">
                {[0, 1, 2, 3, 4, 5].map((k) => (
                  <span
                    key={k}
                    className={`w-1.5 h-1.5 rounded-full bg-white ${
                      isPlaying ? 'anim-photon-fall' : ''
                    }`}
                    style={{ animationDelay: `${k * 0.24}s` }}
                  />
                ))}
                {!irCutEnabled && (
                  <span className="text-[11px] font-semibold text-amber-300 bg-slate-800 px-2 py-0.5 rounded">
                    红外干扰混入
                  </span>
                )}
              </div>

              {/* Pure grayscale 8x8 sensor board */}
              <div className="relative grid grid-cols-8 gap-0.5 flex-1 p-1.5 rounded-xl bg-slate-300 aspect-square w-full">
                {monoValues.map((val, idx) => {
                  const isActive = idx === scanIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setScanIndex(idx)}
                      className={`aspect-square rounded-[4px] transition-transform cursor-pointer ${
                        isActive
                          ? 'scale-125 ring-2 ring-[#0284C7] z-10'
                          : 'hover:ring-1 hover:ring-[#0284C7]/60'
                      }`}
                      style={{ backgroundColor: `rgb(${val}, ${val}, ${val})` }}
                      title={`#${idx} 号像素 · 亮度 ${val}`}
                      aria-label={`第 ${idx} 号像素，亮度 ${val}`}
                    />
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 mt-2.5 text-center">
                点击任意一颗小方格，立刻查看它的信号
              </p>
            </div>

            {/* Stage B: 16x LM324 Amplifier + 2.5V Virtual Ground */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  16 片 LM324 + 2.5V 支点
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  64 路微弱电流放大成清晰电压
                </p>
              </div>

              <div className="my-4 space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-600">光电流 I光</span>
                    <span className="font-mono font-bold tabular-nums text-amber-700">
                      {photocurrentUa} μA
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-150"
                      style={{ width: `${Math.max(6, (activeValue / 255) * 100)}%` }}
                    />
                  </div>
                </div>

                <svg viewBox="0 0 220 34" className="w-full h-8" aria-hidden="true">
                  <line
                    x1="8"
                    y1="17"
                    x2="195"
                    y2="17"
                    stroke="#CBD5E1"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <line
                    x1="8"
                    y1="17"
                    x2="195"
                    y2="17"
                    stroke="#0284C7"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className={isPlaying ? 'anim-wire-flow-fast' : ''}
                  />
                  <polygon points="194,10 212,17 194,24" fill="#0284C7" />
                  <rect
                    x="66"
                    y="3"
                    width="84"
                    height="28"
                    rx="8"
                    fill="#EFF6FF"
                    stroke="#0284C7"
                    strokeWidth="1.5"
                  />
                  <text
                    x="108"
                    y="21"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#0369A1"
                  >
                    × Rf 放大
                  </text>
                </svg>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-600">放大后电压 Vout</span>
                    <span className="font-mono font-bold tabular-nums text-[#0284C7]">
                      {amplifiedVoltage} V
                    </span>
                  </div>
                  <div className="relative h-4 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#0284C7] rounded-full transition-all duration-150"
                      style={{ width: `${(Number(amplifiedVoltage) / 5) * 100}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-teal-600"
                      style={{ left: '50%' }}
                      title="2.5V 虚拟地参考线"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400 mt-1">
                    <span>0V</span>
                    <span className="text-teal-700 font-semibold">2.5V 支点</span>
                    <span>5V</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 leading-relaxed">
                正在读 <span className="font-mono font-bold text-slate-900">#{scanIndex}</span> 号（亮度{' '}
                <span className="font-mono font-bold tabular-nums text-slate-900">{activeValue}</span>）：
                {activeValue < 110 ? '正被手指遮住变暗！' : '亮堂堂，没有被遮挡。'}
              </div>
            </div>

            {/* Stage C: 4x CD74HC4067 Multiplexers (6-bit address 0..63) */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  4 片道岔 CD74HC4067
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  6 位二进制密码选通 0~63 号
                </p>
              </div>

              <div className="my-3 flex flex-col items-center">
                {/* 2 chip-select bits + 4 channel bits */}
                <div className="grid grid-cols-6 gap-1 w-full mb-3">
                  {(['M1', 'M0', 'S3', 'S2', 'S1', 'S0'] as const).map((pin, idx) => {
                    const bit = binaryAddr[idx];
                    const isChipBit = idx < 2;
                    return (
                      <div
                        key={pin}
                        className={`rounded-md py-1.5 text-center border transition-colors ${
                          bit === '1'
                            ? isChipBit
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-[#0284C7] border-[#0284C7] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="text-[9px] font-mono opacity-80">{pin}</div>
                        <div className="text-sm font-mono font-bold tabular-nums">
                          {bit}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 4 chip indicator bar */}
                <div className="grid grid-cols-4 gap-1.5 w-full mb-3">
                  {[1, 2, 3, 4].map((chip) => {
                    const active = chip === muxChipNum;
                    return (
                      <div
                        key={chip}
                        className={`rounded-lg py-1.5 text-center text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-[#EFF6FF] border-[#0284C7] text-[#0369A1]'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        第{chip}片
                      </div>
                    );
                  })}
                </div>

                <div className="w-full rounded-lg bg-slate-900 text-white px-3 py-2.5 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span>C{muxLocalCh}</span>
                  <span className="text-sky-300">→ COM</span>
                  <span>#{scanIndex}</span>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 leading-relaxed">
                密码 <span className="font-mono font-bold text-[#0284C7]">{binaryAddr}</span>：选中第{' '}
                <strong>{muxChipNum}</strong> 片道岔的第 <strong>{muxLocalCh}</strong> 路！
              </div>
            </div>

            {/* Stage D: Computed Shadow Center & Cursor Output */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  电脑输出：手指重心光标
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  8×8 灰度重心 → 鼠标坐标
                </p>
              </div>

              <div className="relative grid grid-cols-8 gap-0.5 flex-1 p-1.5 rounded-xl bg-slate-900 aspect-square w-full">
                {monoValues.map((val, idx) => (
                  <div
                    key={idx}
                    className={`aspect-square rounded-[4px] transition-colors duration-150 ${
                      idx === shadowInfo.darkestIndex ? 'ring-1 ring-sky-400' : ''
                    }`}
                    style={{ backgroundColor: `rgb(${val}, ${val}, ${val})` }}
                  />
                ))}

                <div
                  className="pointer-events-none absolute w-7 h-7 -ml-3.5 -mt-3.5 rounded-full border-2 border-[#38BDF8] bg-[#0284C7]/25 flex items-center justify-center transition-all duration-200"
                  style={{
                    left: `${((shadowInfo.x + 0.5) / 8) * 100}%`,
                    top: `${((shadowInfo.y + 0.5) / 8) * 100}%`,
                  }}
                >
                  <div className="w-2 h-2 rounded-full bg-white shadow" />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 mt-2.5 text-center font-mono tabular-nums">
                算出位置：X = {shadowInfo.x.toFixed(2)} · Y = {shadowInfo.y.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
