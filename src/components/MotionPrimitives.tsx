import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  format?: (val: number) => string;
  className?: string;
}

/**
 * Smoothly rolls numeric displays (XP, streak, accuracy, counts) using GPU-friendly rAF
 * while keeping tabular numerals aligned and respecting prefers-reduced-motion.
 */
export function CountUpNumber({
  value,
  durationMs = 520,
  format = (v) => v.toString(),
  className,
}: CountUpNumberProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplayValue(value);
      return;
    }

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (prefersReduced) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }

    const startVal = prevValueRef.current === null ? 0 : prevValueRef.current;
    prevValueRef.current = value;

    if (startVal === value) {
      setDisplayValue(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (value - startVal) * eased);
      setDisplayValue(current);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className={className}>{format(displayValue)}</span>;
}

interface SpeakerWaveIndicatorProps {
  active: boolean;
  inverted?: boolean;
  showBars?: boolean;
  iconClassName?: string;
}

const WAVE_BAR_DELAYS = [0, 140, 280, 90];

/**
 * Speaker icon paired with expanding water-ripple ring + animated audio waveform bars
 * using pure GPU transform & opacity that smoothly converge when playback ends.
 */
export function SpeakerWaveIndicator({
  active,
  inverted = false,
  showBars = true,
  iconClassName = 'w-4 h-4',
}: SpeakerWaveIndicatorProps) {
  const barColor = inverted ? 'bg-white' : 'bg-[#2563EB]';
  const ringBorder = inverted ? 'border-white/75' : 'border-[#2563EB]/60';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span className="relative inline-flex items-center justify-center">
        {active && (
          <span
            aria-hidden="true"
            className={`ef-ripple-ring absolute -inset-1 rounded-full border ${ringBorder} pointer-events-none`}
          />
        )}
        <Volume2
          className={`${iconClassName} relative z-10 transition-transform duration-200 ${
            active ? 'scale-110' : 'scale-100'
          }`}
        />
      </span>

      {showBars && (
        <span
          aria-hidden="true"
          data-testid="inline-waveform"
          data-playing={active ? 'true' : 'false'}
          className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 transition-[transform,opacity] duration-200 ${
            active ? 'opacity-100 scale-100' : 'opacity-35 scale-90'
          }`}
        >
          {WAVE_BAR_DELAYS.map((delayMs, idx) => (
            <span
              key={idx}
              data-active={active ? 'true' : 'false'}
              style={{
                animationDelay: `${delayMs}ms`,
                transform: active ? undefined : 'scaleY(0.24)',
              }}
              className={`ef-wave-bar w-[2px] h-full rounded-full ${barColor}`}
            />
          ))}
        </span>
      )}
    </span>
  );
}
