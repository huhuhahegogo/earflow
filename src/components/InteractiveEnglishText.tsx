import { useMemo } from 'react';
import { X } from 'lucide-react';
import {
  tokenizeInteractiveEnglish,
  type InteractiveTranslationInfo,
} from '../utils/interactiveText';
import { SpeakerWaveIndicator } from './MotionPrimitives';

export interface ActiveTokenSelection {
  speakKey: string;
  info: InteractiveTranslationInfo;
}

interface InteractiveEnglishTextProps {
  text: string;
  extraPhrases?: readonly string[];
  keyPrefix: string;
  speakingId: string | null;
  selectedSpeakKey?: string | null;
  onSpeakToken: (speakKey: string, speakText: string, kind: 'phrase' | 'word') => void;
  stopPropagation?: boolean;
  onBeforeSpeak?: () => void;
  className?: string;
  tokenClassName?: string;
}

export function InteractiveEnglishText({
  text,
  extraPhrases,
  keyPrefix,
  speakingId,
  selectedSpeakKey = null,
  onSpeakToken,
  stopPropagation = false,
  onBeforeSpeak,
  className = '',
  tokenClassName = '',
}: InteractiveEnglishTextProps) {
  const segments = useMemo(
    () => tokenizeInteractiveEnglish(text, extraPhrases),
    [text, extraPhrases]
  );

  return (
    <span className={className}>
      {segments.map((segment, idx) => {
        if (segment.kind === 'separator') {
          return <span key={`${keyPrefix}-sep-${idx}`}>{segment.displayText}</span>;
        }

        const tokenKind = segment.kind;
        const tokenKey = `${keyPrefix}-tok-${idx}`;
        const isSpeaking = speakingId === tokenKey;
        const isSelected = selectedSpeakKey === tokenKey;
        const isPhrase = tokenKind === 'phrase';

        return (
          <button
            key={tokenKey}
            type="button"
            data-token-kind={tokenKind}
            data-speak-text={segment.speakText}
            data-speaking={isSpeaking ? 'true' : 'false'}
            aria-label={
              isPhrase
                ? `朗讀並翻譯片語 ${segment.speakText}`
                : `朗讀並翻譯單字 ${segment.speakText}`
            }
            onClick={(e) => {
              if (stopPropagation) {
                e.stopPropagation();
              }
              onBeforeSpeak?.();
              onSpeakToken(tokenKey, segment.speakText, tokenKind);
            }}
            className={`inline align-baseline text-left font-inherit rounded-[6px] px-[2px] -mx-[2px] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D97706] ${
              isSpeaking
                ? 'bg-[#FDE68A] text-[#92400E] ring-1 ring-[#F59E0B]/80'
                : isSelected
                ? 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#F5D06F]'
                : 'hover:bg-[#FEF3C7]/80 hover:text-[#92400E] active:bg-[#FDE68A]'
            } ${
              isPhrase
                ? 'underline decoration-dotted decoration-[#60A5FA]/85 underline-offset-[4px]'
                : ''
            } ${tokenClassName}`}
          >
            {segment.displayText}
          </button>
        );
      })}
    </span>
  );
}

interface TokenTranslationCardProps {
  selection: ActiveTokenSelection;
  isSpeaking: boolean;
  onReplay: () => void;
  onClose: () => void;
}

export function TokenTranslationCard({
  selection,
  isSpeaking,
  onReplay,
  onClose,
}: TokenTranslationCardProps) {
  const { info } = selection;
  const kindLabel = info.kind === 'phrase' ? '片語' : info.partOfSpeech || '單字';

  return (
    <div
      role="region"
      aria-label="單字或片語翻譯"
      data-testid="token-translation-card"
      className="ef-feedback-enter rounded-[16px] bg-gradient-to-br from-[#FFFDF4] to-[#FEF5D4] border border-[#F3CC6D] px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_6px_18px_-10px_rgba(180,83,9,0.24)]"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
          <span
            data-testid="token-translation-en"
            className="text-[15px] font-bold text-[#2D1E0B] leading-snug"
          >
            {info.text}
          </span>
          <span className="text-[11px] font-semibold text-[#B45309]">{kindLabel}</span>
          {info.phonetic && (
            <span className="text-[11px] font-mono text-[#8A6732]">{info.phonetic}</span>
          )}
        </div>
        <p
          data-testid="token-translation-zh"
          className="text-[13.5px] font-medium text-[#5C3D0C] leading-snug"
        >
          {info.meaningZh}
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="token-translation-replay"
          aria-label={`再唸一次 ${info.text}`}
          onClick={onReplay}
          className={`ef-pressable w-8 h-8 rounded-full border flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
            isSpeaking
              ? 'bg-[#D97706] border-[#B45309] text-white shadow-[0_4px_12px_-4px_rgba(217,119,6,0.5)]'
              : 'bg-white/95 border-[#F3CC6D] text-[#B45309] hover:bg-[#FEF3C7]'
          }`}
        >
          <SpeakerWaveIndicator
            active={isSpeaking}
            inverted={isSpeaking}
            showBars={false}
            iconClassName="w-3.5 h-3.5"
          />
        </button>
        <button
          type="button"
          data-testid="token-translation-close"
          aria-label="關閉單字翻譯"
          onClick={onClose}
          className="ef-pressable w-7 h-7 rounded-full text-[#9A7231] hover:text-[#451A03] hover:bg-[#FDE68A]/55 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
