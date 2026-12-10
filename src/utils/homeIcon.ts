export const DEFAULT_HOME_ICON_URL = '/apple-touch-icon.png';
export const DEFAULT_MANIFEST_URL = '/manifest.webmanifest';
export const CUSTOM_HOME_ICON_STORAGE_KEY = 'earflow_custom_home_icon_v1';

export interface CropRect {
  sx: number;
  sy: number;
  sSize: number;
}

/**
 * Pure center-crop geometry: computes the largest centered square inside an image of any aspect ratio.
 */
export function computeSquareCropRect(width: number, height: number): CropRect {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const sSize = Math.min(safeW, safeH);
  const sx = Math.floor((safeW - sSize) / 2);
  const sy = Math.floor((safeH - sSize) / 2);
  return { sx, sy, sSize };
}

export function isValidImageDataUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value.trim());
}

export function buildCustomManifestPayload(params: {
  origin: string;
  icon192DataUrl: string;
  icon512DataUrl: string;
}) {
  const normalizedOrigin = params.origin.replace(/\/+$/, '');
  const rootUrl = `${normalizedOrigin}/`;
  return {
    id: rootUrl,
    name: 'EarFlow — 漸進式英文聽力訓練',
    short_name: 'EarFlow',
    description:
      '從初階 A1 到高階 C1 的漸進式英文聽力訓練應用程式，結合語速調節、聽寫填空、語序重組與單字片語翻卡。',
    theme_color: '#B6D6FA',
    background_color: '#E9F1FA',
    display: 'standalone',
    orientation: 'portrait',
    start_url: rootUrl,
    scope: rootUrl,
    icons: [
      {
        src: params.icon192DataUrl,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: params.icon512DataUrl,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}

let activeManifestBlobUrl: string | null = null;
const iconChangeListeners = new Set<(iconUrl: string | null) => void>();

export function subscribeHomeIconChange(listener: (iconUrl: string | null) => void): () => void {
  iconChangeListeners.add(listener);
  return () => {
    iconChangeListeners.delete(listener);
  };
}

function notifyIconListeners(iconUrl: string | null): void {
  for (const listener of iconChangeListeners) {
    listener(iconUrl);
  }
}

export function loadStoredCustomHomeIcon(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_HOME_ICON_STORAGE_KEY);
    return isValidImageDataUrl(raw) ? raw : null;
  } catch {
    return null;
  }
}

function renderImageToSquarePng(img: HTMLImageElement, targetSize: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法初始化圖片畫布');
  }
  // Fill opaque white background first so iOS never turns transparent pixels black
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetSize, targetSize);
  const { sx, sy, sSize } = computeSquareCropRect(img.naturalWidth || img.width, img.naturalHeight || img.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, targetSize, targetSize);
  return canvas.toDataURL('image/png');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('圖片格式無法讀取，請更換 PNG 或 JPG 圖片'));
    img.src = src;
  });
}

/**
 * Converts an uploaded image File into a crisp 180x180 opaque square PNG data URL
 * suitable for iOS apple-touch-icon and localStorage persistence.
 */
export async function processUploadedHomeIcon(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('請選擇圖片檔案（PNG、JPG 或 WebP）');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return renderImageToSquarePng(img, 180);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function upsertHeadLink(selector: string, rel: string, href: string, extra?: Record<string, string>): void {
  let link = document.head.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      link.setAttribute(k, v);
    }
  }
}

/**
 * Applies either a custom PNG data URL or restores the default icon across
 * apple-touch-icon, standard favicon links, and the Web App Manifest.
 */
export function applyHomeIconToDocument(customDataUrl: string | null): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  if (activeManifestBlobUrl) {
    URL.revokeObjectURL(activeManifestBlobUrl);
    activeManifestBlobUrl = null;
  }

  if (customDataUrl && isValidImageDataUrl(customDataUrl)) {
    // Replace all apple-touch-icon links so iOS Safari picks up the new data URL cleanly
    const existingAppleLinks = document.head.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (existingAppleLinks.length > 0) {
      existingAppleLinks.forEach((el) => {
        el.href = customDataUrl;
      });
    } else {
      upsertHeadLink('link[rel="apple-touch-icon"]', 'apple-touch-icon', customDataUrl, {
        sizes: '180x180',
      });
    }

    document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => {
      el.href = customDataUrl;
    });

    const payload = buildCustomManifestPayload({
      origin: window.location.origin,
      icon192DataUrl: customDataUrl,
      icon512DataUrl: customDataUrl,
    });
    const manifestBlob = new Blob([JSON.stringify(payload)], { type: 'application/manifest+json' });
    activeManifestBlobUrl = URL.createObjectURL(manifestBlob);
    upsertHeadLink('link[rel="manifest"]', 'manifest', activeManifestBlobUrl);
  } else {
    document.head.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]').forEach((el) => {
      el.href = DEFAULT_HOME_ICON_URL;
    });
    const icon192 = document.head.querySelector<HTMLLinkElement>('link[rel="icon"][sizes="192x192"]');
    if (icon192) icon192.href = '/pwa-192x192.png';
    const icon512 = document.head.querySelector<HTMLLinkElement>('link[rel="icon"][sizes="512x512"]');
    if (icon512) icon512.href = '/pwa-512x512.png';
    const shortcutIcon = document.head.querySelector<HTMLLinkElement>('link[rel="shortcut icon"]');
    if (shortcutIcon) shortcutIcon.href = DEFAULT_HOME_ICON_URL;
    const manifestLink = document.head.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink) manifestLink.href = DEFAULT_MANIFEST_URL;
  }
}

export function saveAndApplyCustomHomeIcon(customDataUrl: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      if (customDataUrl && isValidImageDataUrl(customDataUrl)) {
        window.localStorage.setItem(CUSTOM_HOME_ICON_STORAGE_KEY, customDataUrl);
      } else {
        window.localStorage.removeItem(CUSTOM_HOME_ICON_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors while still applying in-session
    }
  }
  applyHomeIconToDocument(customDataUrl);
  notifyIconListeners(customDataUrl);
}
