import { useRef, useState } from 'react';
import { ArrowDown, Cpu, Play } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { PipelineSimulator } from './components/PipelineSimulator';
import { ComponentLab } from './components/ComponentLab';
import { TouchpadDemo } from './components/TouchpadDemo';
import { MikutapStage, MikutapStageHandle } from './components/MikutapStage';
import { WsStatusWidget } from './components/WsStatusWidget';
import { useSensorSocket } from './hooks/useSensorSocket';

export default function App() {
  const [irCutEnabled, setIrCutEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [heroImgError, setHeroImgError] = useState(false);
  const mikutapRef = useRef<MikutapStageHandle>(null);

  const sensorWs = useSensorSocket({
    onRegionDown: (region) => {
      mikutapRef.current?.triggerRegionDown(region);
    },
    onRegionUp: (region, allReleased) => {
      mikutapRef.current?.triggerRegionUp(region, allReleased);
    },
  });

  const handleStartDemo = () => {
    setIsPlaying(true);
    const el = document.getElementById('pipeline');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen bg-[#F6F8FB] text-slate-900 flex flex-col">
      <Navbar onStartDemo={handleStartDemo} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-12 sm:py-18 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-12 items-stretch">
              <div className="flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#0284C7] mb-3">
                  Arduino 互动科学课 · 64 像素单色光感触控板
                </p>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
                  64 颗黑白小眼睛，怎么用影子控制电脑？
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  不用背难懂的电路公式！动动手点一点动画，看看这个用 64 颗光电二极管排成 8×8 的单色 CMOS 模型，怎么感应手指留下的黑影，算出位置变成好玩的触控板！
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleStartDemo}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    启动黑影扫描演示
                  </button>
                  <a
                    href="#mikutap"
                    className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0"
                  >
                    体验音画乐器
                    <ArrowDown className="w-4 h-4" />
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex items-center anim-float-gentle">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/arduino_mono_64px_bench_1797691095993.jpg"
                    alt="搭建在洞洞板上的 8x8 单色 64 像素黑白光电二极管阵列与 Arduino Uno 连接示意图"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover aspect-[4/3]"
                  />
                ) : (
                  <div className="w-full h-full aspect-[4/3] bg-gradient-to-br from-slate-100 to-sky-50 flex flex-col items-center justify-center p-8 text-center">
                    <Cpu className="w-12 h-12 text-[#0284C7] mb-3" />
                    <div className="text-base font-bold text-slate-800">
                      Arduino 64 像素单色光感实验板
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Clean Full-Width 4-Column Hardware Strip */}
            <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <div className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                  64 颗
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  BPW34 光电二极管（64 个黑白像素）
                </div>
              </div>
              <div>
                <div className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                  8 × 8
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  单色光感方阵（识别阴影明暗）
                </div>
              </div>
              <div>
                <div className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                  16 片
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  LM324 四运放放大 64 路微弱信号
                </div>
              </div>
              <div>
                <div className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                  4 片
                </div>
                <div className="text-sm text-slate-600 mt-1">
                  CD74HC4067 轮流选通 0~63 号像素
                </div>
              </div>
            </div>
          </div>
        </section>

        <PipelineSimulator
          irCutEnabled={irCutEnabled}
          onIrCutChange={setIrCutEnabled}
          isPlaying={isPlaying}
          onPlayingChange={setIsPlaying}
        />

        <ComponentLab />

        <TouchpadDemo />

        <MikutapStage
          ref={mikutapRef}
          wsConnected={sensorWs.status === 'connected'}
          wsPixels={sensorWs.pixels}
          wsActiveRegions={sensorWs.activeRegions}
        />
      </main>

      <WsStatusWidget
        status={sensorWs.status}
        url={sensorWs.url}
        onChangeUrl={sensorWs.setUrl}
        onReconnect={sensorWs.reconnect}
        activeRegions={sensorWs.activeRegions}
        fps={sensorWs.fps}
        latencyMs={sensorWs.latencyMs}
        lastError={sensorWs.lastError}
      />

      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div>
            光感小工坊 · Arduino 64 像素单色 CMOS 触控板原理演示
          </div>
          <div className="flex items-center gap-6">
            <a href="#pipeline" className="hover:text-slate-900 transition-colors">
              总原理
            </a>
            <a href="#components" className="hover:text-slate-900 transition-colors">
              零件秘密
            </a>
            <a href="#touchpad" className="hover:text-slate-900 transition-colors">
              触控板试玩
            </a>
            <a href="#mikutap" className="hover:text-slate-900 transition-colors">
              音画乐器
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
