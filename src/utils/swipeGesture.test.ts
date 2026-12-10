import test from 'node:test';
import assert from 'node:assert/strict';
import { clampDragOffset, classifyHorizontalSwipe } from './swipeGesture';

test('classifyHorizontalSwipe detects deliberate left and right swipes', () => {
  assert.equal(classifyHorizontalSwipe({ dx: -80, dy: 8, elapsedMs: 220 }), 'next');
  assert.equal(classifyHorizontalSwipe({ dx: 85, dy: -10, elapsedMs: 240 }), 'prev');
});

test('classifyHorizontalSwipe detects fast short flicks', () => {
  assert.equal(classifyHorizontalSwipe({ dx: -34, dy: 5, elapsedMs: 70 }), 'next');
  assert.equal(classifyHorizontalSwipe({ dx: 36, dy: -4, elapsedMs: 80 }), 'prev');
});

test('classifyHorizontalSwipe ignores vertical scrolling and tiny tap jitter', () => {
  assert.equal(classifyHorizontalSwipe({ dx: -30, dy: 75, elapsedMs: 180 }), null);
  assert.equal(classifyHorizontalSwipe({ dx: 12, dy: 3, elapsedMs: 120 }), null);
  assert.equal(classifyHorizontalSwipe({ dx: -30, dy: 2, elapsedMs: 300 }), null);
});

test('clampDragOffset preserves 1:1 tracking inside range and damps overflow', () => {
  assert.equal(clampDragOffset(50, 120), 50);
  assert.equal(clampDragOffset(-90, 120), -90);
  assert.equal(clampDragOffset(170, 120), 130);
  assert.equal(clampDragOffset(-170, 120), -130);
});
