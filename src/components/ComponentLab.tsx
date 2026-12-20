import { useEffect, useState } from 'react';
import { Flame, Pause, Play, Shield, ShieldOff, Sparkles } from 'lucide-react';
import {
  COMPONENT_SPECS,
  ComponentId,
  TOTAL_PIXELS,
  toBinary6,
} from '../data/cmosData';

export function ComponentLab() {
  const [selectedId, setSelectedId] = useState<ComponentId>('bpw34');

  // Interactive states for the 7 monochrome 64-pixel components
  const [lightLevel, setLightLevel] = useState(72); // BPW34
  const [irShieldOn, setIrShieldOn] = useState(true); // IR-Cut
  const [rfGain, setRfGain] = useState(6); // LM324
  const [inputUa, setInputUa] = useState(12); // LM324
  const [capOn, setCapOn] = useState(true); // LM324
  const [useVirtualGnd, setUseVirtualGnd] = useState(true); // 2.5V Virtual ground
  const [muxChip, setMuxChip] = useState(0); // 0..3 (4 chips)
  const [muxBits, setMuxBits] = useState<[number, number, number, number]>([0, 1, 0, 1]); // S3..S0
  const [muxEnabled, setMuxEnabled] = useState(true); // EN low active
  const [socketMode, setSocketMode] = useState<'socket' | 'direct'>('socket'); // DIP IC socket
  const [chipPlugged, setChipPlugged] = useState(true);
  const [arduinoRunning, setArduinoRunning] = useState(true); // Arduino scan
  const [arduinoIdx, setArduinoIdx] = useState(0);

  useEffect(() => {
    if (selectedId !== 'arduino' || !arduinoRunning) return;
    const t = window.setInterval(() => {
      setArduinoIdx((prev) => (prev + 1) % TOTAL_PIXELS);
    }, 180);
    return () => window.clearInterval(t);
  }, [selectedId, arduinoRunning]);

  const currentSpec =
    COMPONENT_SPECS.find((c) => c.id === selectedId) ?? COMPONENT_SPECS[0];

  const muxLocalChannel = muxBits[0] * 8 + muxBits[1] * 4 + muxBits[2] * 2 + muxBits[3];
  const muxGlobalChannel = muxChip * 16 + muxLocalChannel;
  const toggleBit = (i: number) => {
    setMuxBits((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[i] = next[i] === 0 ? 1 : 0;
      return next;
    });
  };

  // Build waveform path for 2.5V Virtual Ground demo
  const buildWavePath = (vBias: boolean) => {
    const pts: string[] = [];
    for (let x = 0; x <= 280; x += 6) {
      const raw = Math.sin((x / 280) * Math.PI * 4) * 52;
      const yUnclipped = (vBias ? 90 : 148) - raw;
      const yClamped = Math.min(148, Math.max(22, yUnclipped));
      pts.push(`${x === 0 ? 'M' : 'L'} ${x + 40} ${yClamped.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  // Build amplifier wave path for LM324 demo
  const tiaVoltage = Math.min(5, 2.5 + (inputUa * rfGain) / 40);
  const buildTiaWave = (smooth: boolean) => {
    const baseY = 128 - ((tiaVoltage - 2.5) / 2.5) * 86;
    const pts: string[] = [];
    for (let x = 0; x <= 260; x += 5) {
      const noise = smooth ? 0 : Math.sin(x * 0.9) * 10 + Math.cos(x * 1.7) * 6;
      const y = Math.max(18, Math.min(144, baseY + noise));
      pts.push(`${x === 0 ? 'M' : 'L'} ${x + 30} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const renderInteractiveStage = () => {
    switch (selectedId) {
      case 'bpw34': {
        const speedSec = Math.max(0.55, 2.4 - (lightLevel / 100) * 1.8);
        const carrierCount = Math.max(1, Math.round((lightLevel / 100) * 5));
        return (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 overflow-hidden">
              <svg viewBox="0 0 420 200" className="w-full h-auto">
                <defs>
                  <linearGradient id="monoBeam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.1 + lightLevel / 220} />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <polygon points="150,8 270,8 300,82 120,82" fill="url(#monoBeam)" />
                <text x="210" y="24" textAnchor="middle" fontSize="12" fontWeight="700" fill="#B45309">
                  照到板子上的亮度 {lightLevel}%
                </text>

                {Array.from({ length: carrierCount }).map((_, i) => (
                  <circle
                    key={`ph-${i}`}
                    cx={165 + i * 22}
                    cy={40}
                    r="6"
                    fill="#F59E0B"
                    className="anim-photon-fall"
                    style={{
                      animationDuration: `${speedSec}s`,
                      animationDelay: `${i * 0.22}s`,
                    }}
                  />
                ))}

                <rect x="46" y="84" width="90" height="86" rx="10" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
                <rect x="138" y="84" width="144" height="86" rx="10" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" />
                <rect x="284" y="84" width="90" height="86" rx="10" fill="#DBEAFE" stroke="#0284C7" strokeWidth="2" />

                <text x="91" y="106" textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">P 型层</text>
                <text x="210" y="106" textAnchor="middle" fontSize="13" fontWeight="800" fill="#334155">本征 I 层（吸光区）</text>
                <text x="329" y="106" textAnchor="middle" fontSize="13" fontWeight="800" fill="#0369A1">N 型层</text>

                {Array.from({ length: carrierCount }).map((_, i) => (
                  <g key={`pair-${i}`}>
                    <circle
                      cx={200}
                      cy={126 + (i % 3) * 14}
                      r="6"
                      fill="#475569"
                      className="anim-carrier-left"
                      style={{
                        animationDuration: `${speedSec}s`,
                        animationDelay: `${i * 0.3}s`,
                      }}
                    />
                    <circle
                      cx={220}
                      cy={126 + (i % 3) * 14}
                      r="6"
                      fill="#0284C7"
                      className="anim-carrier-right"
                      style={{
                        animationDuration: `${speedSec}s`,
                        animationDelay: `${i * 0.3}s`,
                      }}
                    />
                  </g>
                ))}

                <text x="91" y="156" textAnchor="middle" fontSize="10" fill="#475569">正空穴往这跑</text>
                <text x="329" y="156" textAnchor="middle" fontSize="10" fill="#0369A1">负电子往这跑</text>

                <text x="210" y="191" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">
                  输出光电流 I光 ≈ {((lightLevel / 100) * 18.5).toFixed(1)} μA
                </text>
              </svg>
            </div>

            <label className="flex items-center gap-4">
              <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
                模拟手指遮挡 / 照度
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={lightLevel}
                onChange={(e) => setLightLevel(Number(e.target.value))}
                className="lab-slider flex-1"
              />
              <span className="font-mono font-bold tabular-nums text-sm text-amber-700 w-12 text-right">
                {lightLevel}%
              </span>
            </label>
          </div>
        );
      }

      case 'ircut': {
        return (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 overflow-hidden">
              <svg viewBox="0 0 420 200" className="w-full h-auto">
                {[95, 165, 235].map((x) => (
                  <g key={x}>
                    <line
                      x1={x}
                      y1={16}
                      x2={x}
                      y2={152}
                      stroke="#F8FAFC"
                      strokeWidth="5"
                      strokeLinecap="round"
                      className="anim-wire-flow"
                    />
                    <text x={x} y={182} textAnchor="middle" fontSize="11" fontWeight="700" fill="#E2E8F0">
                      可见光通过
                    </text>
                  </g>
                ))}

                <line
                  x1={320}
                  y1={16}
                  x2={320}
                  y2={irShieldOn ? 88 : 152}
                  stroke="#F59E0B"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="anim-wire-flow-fast"
                />
                {irShieldOn ? (
                  <g className="anim-photon-bounce" style={{ transformOrigin: '320px 88px' }}>
                    <circle cx={320} cy={88} r="7" fill="#F59E0B" />
                    <text x={320} y={70} textAnchor="middle" fontSize="10" fontWeight="700" fill="#FCD34D">
                      弹走！
                    </text>
                  </g>
                ) : (
                  <text x={320} y={182} textAnchor="middle" fontSize="11" fontWeight="700" fill="#FCD34D">
                    红外干扰！
                  </text>
                )}

                {irShieldOn && (
                  <g>
                    <rect
                      x="54"
                      y="86"
                      width="312"
                      height="18"
                      rx="6"
                      fill="#CBD5E1"
                      fillOpacity="0.92"
                      stroke="#64748B"
                      strokeWidth="2"
                    />
                    <text x="210" y="99" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0F172A">
                      IR-Cut 红外截止片（只挡红外干扰光）
                    </text>
                  </g>
                )}

                <rect x="54" y="148" width="312" height="16" rx="5" fill="#334155" />
              </svg>
            </div>

            <button
              type="button"
              onClick={() => setIrShieldOn(!irShieldOn)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                irShieldOn
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
              }`}
            >
              {irShieldOn ? <Shield className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
              {irShieldOn ? '已盖上红外截止片（点此拿开对比）' : '已拿开红外截止片（点此盖回保护）'}
            </button>
          </div>
        );
      }

      case 'lm324': {
        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-mono font-bold text-slate-700">
                  Vout = 2.5V + I光({inputUa}μA) × Rf({rfGain}×10kΩ)
                </span>
                <span className="font-mono font-bold tabular-nums text-[#0284C7]">
                  {tiaVoltage.toFixed(2)} V
                </span>
              </div>
              <svg viewBox="0 0 320 160" className="w-full h-auto bg-white rounded-lg border border-slate-200">
                <line x1="30" y1="128" x2="290" y2="128" stroke="#0D9488" strokeDasharray="5 5" strokeWidth="1.5" />
                <text x="32" y="142" fontSize="10" fill="#0F766E" fontWeight="600">2.5V 虚拟地</text>
                <line x1="30" y1="42" x2="290" y2="42" stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth="1" />
                <text x="32" y="36" fontSize="10" fill="#64748B">5.0V 上限</text>
                <path
                  d={buildTiaWave(capOn)}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex items-center gap-3 text-sm text-slate-700">
                <span className="font-medium whitespace-nowrap">光电流 I光</span>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={inputUa}
                  onChange={(e) => setInputUa(Number(e.target.value))}
                  className="lab-slider flex-1"
                />
                <span className="font-mono tabular-nums font-bold w-12 text-right">{inputUa}μA</span>
              </label>

              <label className="flex items-center gap-3 text-sm text-slate-700">
                <span className="font-medium whitespace-nowrap">反馈电阻 Rf</span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={rfGain}
                  onChange={(e) => setRfGain(Number(e.target.value))}
                  className="lab-slider flex-1"
                />
                <span className="font-mono tabular-nums font-bold w-12 text-right">×{rfGain}</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => setCapOn(!capOn)}
              className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                capOn
                  ? 'bg-[#0284C7] border-[#0284C7] text-white'
                  : 'bg-white border-amber-300 text-amber-800 hover:bg-amber-50'
              }`}
            >
              {capOn ? '去噪电容 Cf：已接上（波形光滑！）' : '去噪电容 Cf：已拔掉（波形在抖动！）'}
            </button>
          </div>
        );
      }

      case 'vground': {
        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <svg viewBox="0 0 360 175" className="w-full h-auto bg-white rounded-lg border border-slate-200">
                <line x1="40" y1="22" x2="320" y2="22" stroke="#CBD5E1" strokeDasharray="4 4" />
                <text x="12" y="26" fontSize="10" fill="#64748B" fontWeight="700">5V</text>

                <line x1="40" y1="90" x2="320" y2="90" stroke="#0D9488" strokeDasharray="6 4" strokeWidth="1.5" />
                <text x="6" y="94" fontSize="10" fill="#0F766E" fontWeight="700">2.5V</text>

                <line x1="40" y1="148" x2="320" y2="148" stroke="#0F172A" strokeWidth="2" />
                <text x="12" y="152" fontSize="10" fill="#0F172A" fontWeight="700">0V</text>

                <path
                  d={buildWavePath(useVirtualGnd)}
                  fill="none"
                  stroke={useVirtualGnd ? '#0D9488' : '#D97706'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <text x="180" y="168" textAnchor="middle" fontSize="11" fontWeight="700" fill={useVirtualGnd ? '#0F766E' : '#B45309'}>
                  {useVirtualGnd ? '有 2.5V 支点：波形上下摇摆超完整！' : '没有支点 (0V)：下半截撞地板被剪平啦！'}
                </text>
              </svg>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setUseVirtualGnd(true)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                  useVirtualGnd
                    ? 'bg-[#0D9488] border-[#0D9488] text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                开启 2.5V 虚拟地
              </button>
              <button
                type="button"
                onClick={() => setUseVirtualGnd(false)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                  !useVirtualGnd
                    ? 'bg-[#D97706] border-[#D97706] text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                关掉看看（0V 削底）
              </button>
            </div>
          </div>
        );
      }

      case 'mux': {
        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              {/* 4 multiplexer chips selector */}
              <div className="grid grid-cols-4 gap-2 mb-4">
                {[0, 1, 2, 3].map((chip) => {
                  const active = muxChip === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setMuxChip(chip)}
                      className={`py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      第 {chip + 1} 片 ({chip * 16}~{chip * 16 + 15})
                    </button>
                  );
                })}
              </div>

              {/* 16 channels inside the selected chip */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 mb-4">
                {Array.from({ length: 16 }, (_, idx) => {
                  const globalIdx = muxChip * 16 + idx;
                  const active = muxEnabled && idx === muxLocalChannel;
                  return (
                    <div
                      key={idx}
                      className={`py-2 rounded-lg text-center font-mono text-[11px] font-bold tabular-nums border transition-colors ${
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-500'
                      }`}
                    >
                      #{globalIdx}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-slate-700">
                  当前选通：
                  {muxEnabled ? (
                    <strong className="font-mono text-[#2563EB]">
                      第 {muxChip + 1} 片 C{muxLocalChannel} → 像素 #{muxGlobalChannel}
                    </strong>
                  ) : (
                    <strong className="text-amber-700">EN 为高电平，4 片道岔全部休息中！</strong>
                  )}
                </div>
                <span className="font-mono text-xs font-bold bg-slate-100 px-2.5 py-1 rounded text-slate-700">
                  6 位地址 {toBinary6(muxGlobalChannel)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(['S3 (8)', 'S2 (4)', 'S1 (2)', 'S0 (1)'] as const).map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleBit(i)}
                  className={`px-3 py-2 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    muxBits[i] === 1
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}: {muxBits[i]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setMuxEnabled(!muxEnabled)}
                className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  muxEnabled
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-amber-100 border-amber-300 text-amber-900'
                }`}
              >
                {muxEnabled ? 'EN = 0 (工作)' : 'EN = 1 (休息)'}
              </button>
            </div>
          </div>
        );
      }

      case 'socket': {
        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <svg viewBox="0 0 380 185" className="w-full h-auto">
                <rect x="65" y="132" width="250" height="24" rx="5" fill="#15803D" />
                <text x="190" y="148" textAnchor="middle" fontSize="11" fontWeight="700" fill="white">
                  洞洞板电路
                </text>

                {socketMode === 'socket' && (
                  <g>
                    <rect x="122" y="106" width="136" height="26" rx="5" fill="#334155" />
                    <text x="190" y="123" textAnchor="middle" fontSize="10" fontWeight="700" fill="#E2E8F0">
                      DIP 防烫插座（先焊这里）
                    </text>
                  </g>
                )}

                <g
                  style={{
                    transform:
                      socketMode === 'socket' && !chipPlugged
                        ? 'translateY(-38px)'
                        : 'translateY(0px)',
                    transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <rect
                    x="130"
                    y={socketMode === 'socket' ? 68 : 94}
                    width="120"
                    height="36"
                    rx="6"
                    fill={socketMode === 'direct' ? '#EA580C' : '#0F172A'}
                  />
                  <text
                    x="190"
                    y={socketMode === 'socket' ? 91 : 117}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill="white"
                  >
                    {socketMode === 'direct' ? '好烫！快晕倒啦' : 'LM324 芯片宝宝'}
                  </text>
                </g>

                {socketMode === 'direct' && (
                  <text x="190" y="54" textAnchor="middle" fontSize="13" fontWeight="800" fill="#C2410C">
                    电烙铁 350°C 直接烤到芯片引脚！
                  </text>
                )}
              </svg>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setSocketMode('socket');
                  setChipPlugged(true);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                  socketMode === 'socket'
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                使用 DIP 插座
              </button>
              {socketMode === 'socket' && (
                <button
                  type="button"
                  onClick={() => setChipPlugged(!chipPlugged)}
                  className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  {chipPlugged ? '轻轻拔出芯片' : '轻轻插回芯片'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSocketMode('direct')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                  socketMode === 'direct'
                    ? 'bg-[#EA580C] border-[#EA580C] text-white'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Flame className="w-4 h-4" />
                直接焊在板上（危险）
              </button>
            </div>
          </div>
        );
      }

      case 'arduino':
      default: {
        return (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row items-center gap-5">
              <div className="flex-1 text-center sm:text-left space-y-2">
                <div className="text-xs font-semibold text-cyan-700">Arduino 循环读取 64 个灰度值</div>
                <div className="font-mono text-2xl font-extrabold tabular-nums text-slate-900">
                  ADDR = {toBinary6(arduinoIdx)} ({arduinoIdx})
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  扫完 0~63 号共 64 个黑白亮度数字后，电脑算出最暗区域的中心，立刻更新鼠标位置 (X, Y)！
                </p>
              </div>
              <div className="grid grid-cols-8 gap-0.5 w-48 shrink-0 bg-slate-200 p-1 rounded-lg">
                {Array.from({ length: TOTAL_PIXELS }, (_, idx) => {
                  const row = Math.floor(idx / 8);
                  const col = idx % 8;
                  const isDark = row >= 2 && row <= 4 && col >= 2 && col <= 4;
                  return (
                    <div
                      key={idx}
                      className={`aspect-square rounded-[3px] transition-colors ${
                        idx === arduinoIdx
                          ? 'bg-[#0284C7] scale-110'
                          : isDark
                          ? 'bg-slate-800'
                          : 'bg-white'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setArduinoRunning(!arduinoRunning)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0891B2] hover:bg-[#0E7490] rounded-lg transition-colors cursor-pointer"
            >
              {arduinoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {arduinoRunning ? '暂停点名' : '继续自动点名'}
            </button>
          </div>
        );
      }
    }
  };

  return (
    <section id="components" className="py-16 sm:py-22 bg-[#F6F8FB]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="max-w-2xl mb-10">
          <p className="text-sm font-semibold text-[#D97706] mb-2">
            02 · 零件秘密博物馆
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            点开 7 个小帮手，亲手拉一拉、按一按
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            每一个电子零件都有一个好懂的童话外号。选中左边的零件，在右边互动实验室里试一试它的超能力吧！
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            {COMPONENT_SPECS.map((spec) => {
              const active = spec.id === selectedId;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => setSelectedId(spec.id)}
                  className={`text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F0F9FF] border-[#0284C7] shadow-sm'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      {spec.order}
                    </span>
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: spec.accent }}
                    >
                      {spec.nickname}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-1 truncate">
                    {spec.name}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 anim-pop-in" key={currentSpec.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
              <div>
                <p className="text-xs font-semibold" style={{ color: currentSpec.accent }}>
                  外号：{currentSpec.nickname} · {currentSpec.count}
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">
                  {currentSpec.order}. {currentSpec.name}
                </h3>
              </div>
            </div>

            <p className="text-base text-slate-700 font-medium leading-relaxed mb-5">
              {currentSpec.summary}
            </p>

            <div className="mb-6">{renderInteractiveStage()}</div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5 border-t border-slate-100">
              <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-200/70">
                <h4 className="text-xs font-bold text-slate-900 mb-1.5">
                  小学生秒懂比喻
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {currentSpec.kidStory}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-200/70">
                <h4 className="text-xs font-bold text-slate-900 mb-1.5">
                  真正的科学原理
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {currentSpec.scienceFact}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-[#F0F9FF] border border-[#BFDBFE] px-4 py-3 text-sm text-[#0C4A6E]">
              <strong>它在触控板里帮了什么忙？</strong> {currentSpec.roleNote}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
