import { FormEvent, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { WsConnectionStatus } from '../hooks/useSensorSocket';

interface WsStatusWidgetProps {
  status: WsConnectionStatus;
  url: string;
  onChangeUrl: (url: string) => void;
  onReconnect: () => void;
  activeRegions: number[];
  fps: number | null;
  latencyMs: number | null;
  lastError: string | null;
}

export function WsStatusWidget({
  status,
  url,
  onChangeUrl,
  onReconnect,
  activeRegions,
  fps,
  latencyMs,
  lastError,
}: WsStatusWidgetProps) {
  const [open, setOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(url);

  useEffect(() => {
    setDraftUrl(url);
  }, [url]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draftUrl.trim()) return;
    onChangeUrl(draftUrl.trim());
  };

  const statusText =
    status === 'connected'
      ? '已连接'
      : status === 'connecting'
      ? '连接中'
      : '断开';

  const dotColor =
    status === 'connected'
      ? 'bg-emerald-500'
      : status === 'connecting'
      ? 'bg-amber-400'
      : 'bg-slate-400';

  const isHttpsMixed =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    url.startsWith('ws://');

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end">
      {open && (
        <div className="mb-2 w-[310px] rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-xl p-4 text-slate-900">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-bold">
              {status === 'connected' ? (
                <Wifi className="w-4 h-4 text-emerald-600" />
              ) : (
                <WifiOff className="w-4 h-4 text-slate-500" />
              )}
              <span>硬件串口引擎 ({statusText})</span>
            </div>
            <button
              type="button"
              onClick={onReconnect}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0284C7] bg-[#F0F9FF] hover:bg-[#E0F2FE] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              重连
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2 mb-3">
            <label className="block text-xs font-medium text-slate-600">
              WebSocket 地址
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="ws://localhost:8765"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0284C7] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                应用
              </button>
            </div>
          </form>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center font-mono tabular-nums mb-2.5">
            <div>
              <div className="text-[10px] text-slate-500">帧率</div>
              <div className="text-xs font-bold text-slate-900">
                {fps !== null && status === 'connected' ? `${fps} FPS` : '--'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">延迟</div>
              <div className="text-xs font-bold text-slate-900">
                {latencyMs !== null && status === 'connected'
                  ? `${latencyMs} ms`
                  : '--'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">触发区</div>
              <div className="text-xs font-bold text-[#0284C7] truncate">
                {activeRegions.length > 0 ? activeRegions.join(',') : '无'}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            {status === 'connected'
              ? '已接入实时 64 像素光感数据，同时保留鼠标/键盘测试。'
              : lastError ?? '未检测到硬件连接，每 3 秒自动重连；鼠标/键盘可继续正常使用。'}
          </p>

          {isHttpsMixed && status !== 'connected' && (
            <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5 leading-relaxed">
              提示：当前页面是 HTTPS，浏览器可能拦截 ws:// 明文连接；本地 HTTP 打开或改用 wss:// 即可直连。
            </p>
          )}
        </div>
      )}

      {/* Compact Collapsible Corner Toggle Bar */}
      <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 backdrop-blur-md shadow-md px-3 py-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          aria-expanded={open}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`}
            aria-hidden="true"
          />
          <span>{statusText}</span>
          {status === 'connected' && fps !== null && (
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {fps}fps
            </span>
          )}
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>

        <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={onReconnect}
          title="手动重连 WebSocket"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:text-[#0369A1] px-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          重连
        </button>
      </div>
    </div>
  );
}
