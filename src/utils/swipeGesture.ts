export type SwipeDirection = 'next' | 'prev' | null;

export interface SwipeGestureInput {
  dx: number;
  dy: number;
  elapsedMs: number;
}

/**
 * Pure horizontal swipe classifier for touch flashcards.
 * Distinguishes intentional horizontal swipes (distance or quick flick)
 * from vertical scrolling and small tap jitter.
 */
export function classifyHorizontalSwipe({
  dx,
  dy,
  elapsedMs,
}: SwipeGestureInput): SwipeDirection {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX <= absY * 1.2) {
    return null;
  }

  const safeElapsed = Math.max(1, elapsedMs);
  const velocityPxPerMs = absX / safeElapsed;
  const passedDistance = absX >= 48;
  const passedQuickFlick = absX >= 28 && velocityPxPerMs >= 0.35;

  if (!passedDistance && !passedQuickFlick) {
    return null;
  }

  return dx < 0 ? 'next' : 'prev';
}

/**
 * Applies gentle rubber-band resistance beyond maxOffset so live thumb dragging feels tactile.
 */
export function clampDragOffset(dx: number, maxOffset = 120): number {
  if (dx > maxOffset) return maxOffset + (dx - maxOffset) * 0.2;
  if (dx < -maxOffset) return -maxOffset + (dx + maxOffset) * 0.2;
  return dx;
}
