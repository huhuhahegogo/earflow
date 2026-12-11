import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomManifestPayload,
  computeSquareCropRect,
  isValidImageDataUrl,
} from './homeIcon';

test('computeSquareCropRect center-crops landscape, portrait, and square images accurately', () => {
  assert.deepEqual(computeSquareCropRect(800, 600), { sx: 100, sy: 0, sSize: 600 });
  assert.deepEqual(computeSquareCropRect(600, 1000), { sx: 0, sy: 200, sSize: 600 });
  assert.deepEqual(computeSquareCropRect(180, 180), { sx: 0, sy: 0, sSize: 180 });
});

test('isValidImageDataUrl accepts valid PNG/JPEG/WebP base64 data URLs and rejects invalid strings', () => {
  assert.equal(isValidImageDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isValidImageDataUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isValidImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isValidImageDataUrl('/apple-touch-icon.png'), false);
  assert.equal(isValidImageDataUrl(null), false);
});

test('buildCustomManifestPayload produces valid standalone manifest with absolute origin URLs', () => {
  const manifest = buildCustomManifestPayload({
    origin: 'https://example.app/',
    icon192DataUrl: 'data:image/png;base64,AAA=',
    icon512DataUrl: 'data:image/png;base64,BBB=',
  });

  assert.equal(manifest.id, 'https://example.app/');
  assert.equal(manifest.start_url, 'https://example.app/');
  assert.equal(manifest.scope, 'https://example.app/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.name, 'EN UP — 漸進式英文聽力訓練');
  assert.equal(manifest.short_name, 'EN UP');
  assert.equal(manifest.short_name.length <= 12, true);
  assert.equal(manifest.icons.length, 2);
  assert.equal(manifest.icons[0].src, 'data:image/png;base64,AAA=');
  assert.equal(manifest.icons[1].sizes, '512x512');
});
