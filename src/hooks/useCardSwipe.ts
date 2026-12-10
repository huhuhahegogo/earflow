import { useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { clampDragOffset, classifyHorizontalSwipe } from '../utils/swipeGesture';

interface UseCardSwipeOptions {
  onSwipeNext: () => void;
  onSwipePrev: () => void;
  disabled?: boolean;
}

export function useCardSwipe({
  onSwipeNext,
  onSwipePrev,
  disabled = false,
}: UseCardSwipeOptions) {
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const startTimeRef = useRef(0);
  const lockAxisRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const suppressClickUntilRef = useRef(0);

  const resetTouchState = () => {
    setIsDragging(false);
    setDragOffsetX(0);
    lockAxisRef.current = 'none';
  };

  const handleTouchStart = (e: TouchEvent) => {
    if (disabled || e.touches.length !== 1) return;
    const touch = e.touches[0];
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    lastXRef.current = touch.clientX;
    lastYRef.current = touch.clientY;
    startTimeRef.current = Date.now();
    lockAxisRef.current = 'none';
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (disabled || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startXRef.current;
    const dy = touch.clientY - startYRef.current;
    lastXRef.current = touch.clientX;
    lastYRef.current = touch.clientY;

    if (lockAxisRef.current === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lockAxisRef.current = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'horizontal' : 'vertical';
    }

    if (lockAxisRef.current === 'horizontal') {
      setIsDragging(true);
      setDragOffsetX(clampDragOffset(dx));
    }
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (disabled) {
      resetTouchState();
      return;
    }

    const changed = e.changedTouches[0];
    const endX = changed ? changed.clientX : lastXRef.current;
    const endY = changed ? changed.clientY : lastYRef.current;
    const dx = endX - startXRef.current;
    const dy = endY - startYRef.current;
    const elapsedMs = Date.now() - startTimeRef.current;
    const wasHorizontalDrag = lockAxisRef.current === 'horizontal' || Math.abs(dx) > 12;

    if (wasHorizontalDrag) {
      suppressClickUntilRef.current = Date.now() + 320;
    }

    const direction = classifyHorizontalSwipe({ dx, dy, elapsedMs });
    resetTouchState();

    if (direction === 'next') {
      onSwipeNext();
    } else if (direction === 'prev') {
      onSwipePrev();
    }
  };

  const shouldSuppressClick = () => Date.now() < suppressClickUntilRef.current;

  const dragStyle: CSSProperties =
    dragOffsetX !== 0
      ? {
          transform: `translate3d(${dragOffsetX}px, 0, 0) rotate(${(dragOffsetX * 0.025).toFixed(2)}deg)`,
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        }
      : {
          transform: 'translate3d(0, 0, 0)',
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        };

  return {
    dragStyle,
    shouldSuppressClick,
    touchHandlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: resetTouchState,
    },
  };
}
