import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#132238]/92 backdrop-blur-md border border-white/20 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg whitespace-nowrap"
    >
      <span className="h-2 w-2 rounded-full bg-[#F59E0B] animate-pulse" />
      <span>離線模式 — 本地題庫與語音仍可使用</span>
    </div>
  );
}
