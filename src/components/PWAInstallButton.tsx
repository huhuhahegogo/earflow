import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Download, ImagePlus, PlusSquare, RotateCcw, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEFAULT_HOME_ICON_URL,
  loadStoredCustomHomeIcon,
  processUploadedHomeIcon,
  saveAndApplyCustomHomeIcon,
  subscribeHomeIconChange,
} from '../utils/homeIcon';

interface PWAInstallButtonProps {
  variant?: 'icon' | 'card';
}

export function PWAInstallButton({ variant = 'card' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [customIconUrl, setCustomIconUrl] = useState<string | null>(() => loadStoredCustomHomeIcon());
  const [iconError, setIconError] = useState<string | null>(null);
  const [isProcessingIcon, setIsProcessingIcon] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeHomeIconChange((nextUrl) => {
      setCustomIconUrl(nextUrl);
    });
  }, []);

  const currentIconSrc = customIconUrl ?? DEFAULT_HOME_ICON_URL;
  const hasCustomIcon = customIconUrl !== null;

  const handleOpenPicker = () => {
    setIconError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIconError(null);
    setIsProcessingIcon(true);
    try {
      const processedDataUrl = await processUploadedHomeIcon(file);
      saveAndApplyCustomHomeIcon(processedDataUrl);
    } catch (err) {
      setIconError(err instanceof Error ? err.message : '圖片處理失敗，請換一張圖片試試');
    } finally {
      setIsProcessingIcon(false);
    }
  };

  const handleResetIcon = () => {
    setIconError(null);
    saveAndApplyCustomHomeIcon(null);
  };

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowIOSGuide(true);
  };

  // Automatically suppress header icon button once launched as a standalone Home Screen app
  if (variant === 'icon') {
    if (isInstalled || (!isInstallable && !isIOS)) {
      return null;
    }

    return (
      <>
        <button
          type="button"
          onClick={handleAction}
          aria-label="安裝 App 到主畫面"
          title="加入主畫面"
          className="ef-pressable ef-glass-icon-btn w-9 h-9 rounded-full flex items-center justify-center text-[#2563EB] hover:text-[#1D4ED8]"
        >
          <Download className="w-4 h-4" />
        </button>
        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-guide-title"
              className="ef-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F1F38]/40 backdrop-blur-sm p-4"
              onClick={() => setShowIOSGuide(false)}
            >
              <div
                className="ef-sheet-enter w-full max-w-[360px] rounded-[28px] p-5 space-y-4 bg-white border border-white/95 shadow-[0_24px_60px_-16px_rgba(15,26,46,0.35)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={currentIconSrc}
                      alt="EarFlow 主畫面圖示預覽"
                      className="w-14 h-14 rounded-[14px] border border-[#DCE9F9] shadow-[0_6px_16px_-6px_rgba(30,64,175,0.28)] object-cover shrink-0"
                    />
                    <div>
                      <h3
                        id="ios-install-guide-title"
                        className="font-display text-base font-bold text-[#132238]"
                      >
                        加入 iOS 主畫面
                      </h3>
                      <p className="text-xs text-[#566D8A]">
                        像原生 App 一樣全螢幕開啟 EarFlow
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label="關閉加入主畫面說明"
                    className="ef-pressable ef-glass-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#566D8A] hover:text-[#132238] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <ol className="space-y-2.5 text-xs text-[#334B69]">
                  <li className="ef-inset-well rounded-[16px] p-3 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-xs">
                      <Share className="w-3.5 h-3.5" />
                    </span>
                    <span className="leading-relaxed">
                      1. 用 <strong>Safari</strong> 開啟本頁後，點擊底部工具列的{' '}
                      <strong>「分享」</strong>圖示。
                    </span>
                  </li>
                  <li className="ef-inset-well rounded-[16px] p-3 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-xs">
                      <PlusSquare className="w-3.5 h-3.5" />
                    </span>
                    <span className="leading-relaxed">
                      2. 往下滑選擇 <strong>「加入主畫面」</strong>，再點右上角{' '}
                      <strong>「新增」</strong>即完成。
                    </span>
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="ef-pressable ef-primary-pill-cta w-full h-11 rounded-full text-sm font-semibold"
                >
                  我知道了
                </button>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  const guideModal =
    showIOSGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-guide-title"
            className="ef-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F1F38]/40 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="ef-sheet-enter w-full max-w-[360px] rounded-[28px] p-5 space-y-4 bg-white border border-white/95 shadow-[0_24px_60px_-16px_rgba(15,26,46,0.35)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleOpenPicker}
                    aria-label="更換主畫面圖示圖片"
                    className="ef-pressable relative w-14 h-14 rounded-[14px] shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <img
                      src={currentIconSrc}
                      alt="EarFlow 主畫面圖示預覽"
                      className="w-14 h-14 rounded-[14px] border border-[#DCE9F9] shadow-[0_6px_16px_-6px_rgba(30,64,175,0.28)] object-cover"
                    />
                    <span className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full bg-[#2563EB] text-white border-2 border-white flex items-center justify-center shadow-xs">
                      <Camera className="w-2.5 h-2.5" />
                    </span>
                  </button>
                  <div>
                    <h3
                      id="ios-install-guide-title"
                      className="font-display text-base font-bold text-[#132238]"
                    >
                      加入 iOS 主畫面
                    </h3>
                    <p className="text-xs text-[#566D8A]">
                      可點左側圖示自由更換照片再加入
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="關閉加入主畫面說明"
                  className="ef-pressable ef-glass-icon-btn w-8 h-8 rounded-full flex items-center justify-center text-[#566D8A] hover:text-[#132238] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 text-xs text-[#334B69]">
                <li className="ef-inset-well rounded-[16px] p-3 flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-xs">
                    <Share className="w-3.5 h-3.5" />
                  </span>
                  <span className="leading-relaxed">
                    1. 用 <strong>Safari</strong> 開啟本頁後，點擊底部工具列的{' '}
                    <strong>「分享」</strong>圖示。
                  </span>
                </li>
                <li className="ef-inset-well rounded-[16px] p-3 flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-xs">
                    <PlusSquare className="w-3.5 h-3.5" />
                  </span>
                  <span className="leading-relaxed">
                    2. 往下滑選擇 <strong>「加入主畫面」</strong>，再點右上角{' '}
                    <strong>「新增」</strong>即完成。
                  </span>
                </li>
              </ol>

              <p className="text-[11px] text-[#647B98] leading-relaxed px-0.5">
                提示：更換圖示後重新執行「加入主畫面」，手機桌面就會套用新的圖片。
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenPicker}
                  disabled={isProcessingIcon}
                  className="ef-pressable ef-glass-icon-btn flex-1 h-11 rounded-full text-xs font-semibold text-[#132238] inline-flex items-center justify-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>{isProcessingIcon ? '處理中...' : '更換圖示'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="ef-pressable ef-primary-pill-cta flex-1 h-11 rounded-full text-sm font-semibold"
                >
                  我知道了
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <section className="ef-glass-card rounded-[24px] p-4 space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          data-testid="home-icon-file-input"
          aria-label="選擇手機主畫面圖示圖片"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={isProcessingIcon}
              aria-label="點擊更換主畫面圖示"
              className="ef-pressable relative w-12 h-12 rounded-[12px] shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <img
                src={currentIconSrc}
                alt="EarFlow App 圖示"
                data-testid="home-icon-preview"
                className="w-12 h-12 rounded-[12px] border border-[#DCE9F9] shadow-[0_6px_14px_-6px_rgba(30,64,175,0.28)] object-cover"
              />
              <span className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full bg-[#2563EB] text-white border-2 border-white flex items-center justify-center shadow-xs">
                <Camera className="w-2.5 h-2.5" />
              </span>
            </button>

            <div className="min-w-0">
              <div className="text-sm font-bold text-[#132238] truncate">
                {isInstalled ? '主畫面 App 圖示' : '加入手機主畫面'}
              </div>
              <p className="text-xs text-[#566D8A] leading-snug">
                {isInstalled
                  ? '可自由更換圖片後重新加入主畫面'
                  : isInstallable
                  ? '可自訂圖示並一鍵安裝成獨立 App'
                  : '可自訂圖示，用 iOS Safari 全螢幕開啟'}
              </p>
            </div>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={handleAction}
              className="ef-pressable ef-primary-pill-cta min-h-[38px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              {isInstallable ? (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>安裝</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>步驟</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="pt-2.5 border-t border-dashed border-[#CBE0F8] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleOpenPicker}
            disabled={isProcessingIcon}
            className="ef-pressable flex-1 min-h-[36px] px-3 rounded-full bg-[#EDF5FF] hover:bg-[#DCEBFC] border border-[#CBE0F8] text-xs font-semibold text-[#132238] inline-flex items-center justify-center gap-1.5"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{isProcessingIcon ? '正在套用圖片...' : '更換主畫面圖片'}</span>
          </button>

          {hasCustomIcon && (
            <button
              type="button"
              onClick={handleResetIcon}
              className="ef-pressable min-h-[36px] px-3 rounded-full bg-white/90 hover:bg-white border border-[#DCE9F9] text-xs font-medium text-[#526885] hover:text-[#132238] inline-flex items-center justify-center gap-1 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>恢復預設</span>
            </button>
          )}
        </div>

        {iconError && (
          <p role="alert" className="text-xs font-medium text-[#DC2626] px-0.5">
            {iconError}
          </p>
        )}
      </section>
      {guideModal}
    </>
  );
}
