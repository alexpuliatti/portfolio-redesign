import { getPhoto } from './photographyImages';

export const DEFAULT_LINE_GRADIENT =
  'linear-gradient(to bottom, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.22) 50%, rgba(255, 255, 255, 0.34))';

export const DEFAULT_LOOP_GRADIENT =
  'linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0.32) 50%, rgba(255, 255, 255, 0.1) 100%)';

const gradientCache = new Map();
const inFlightRequests = new Map();

function extractVerticalGradients(loadedImg) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  canvas.width = 1;
  canvas.height = 5;
  ctx.drawImage(loadedImg, 0, 0, 1, 5);

  const stops = [];
  for (let y = 0; y < 5; y += 1) {
    const [r, g, b] = ctx.getImageData(0, y, 1, 1).data;
    stops.push(`rgb(${r}, ${g}, ${b})`);
  }

  const [s0, s1, s2, s3, s4] = stops;

  return {
    gradient: `linear-gradient(to bottom, ${s0} 0%, ${s1} 25%, ${s2} 50%, ${s3} 75%, ${s4} 100%)`,
    loopGradient: `linear-gradient(to bottom, ${s0} 0%, ${s1} 12.5%, ${s2} 25%, ${s3} 37.5%, ${s4} 50%, ${s3} 62.5%, ${s2} 75%, ${s1} 87.5%, ${s0} 100%)`,
  };
}

function loadPhotoGradients(src) {
  if (!src) return Promise.resolve(null);

  const cached = gradientCache.get(src);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightRequests.get(src);
  if (existing) return existing;

  const photo = getPhoto(src);

  const promise = new Promise((resolve) => {
    const handleLoaded = (img) => {
      try {
        const extracted = extractVerticalGradients(img);
        if (extracted) {
          gradientCache.set(src, extracted);
        }
        resolve(extracted);
      } catch {
        resolve(null);
      }
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => handleLoaded(img);
    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = 'anonymous';
      fallback.onload = () => handleLoaded(fallback);
      fallback.onerror = () => resolve(null);
      fallback.src = `${import.meta.env.BASE_URL}${photo.webp[0].src}`;
    };
    img.src = `${import.meta.env.BASE_URL}${photo.thumb}`;
  }).finally(() => {
    inFlightRequests.delete(src);
  });

  inFlightRequests.set(src, promise);
  return promise;
}

export function getCachedPhotoGradient(src) {
  return src ? gradientCache.get(src)?.gradient ?? null : null;
}

export function loadPhotoGradient(src) {
  return loadPhotoGradients(src).then((result) => result?.gradient ?? null);
}

export function getCachedPhotoLoopGradient(src) {
  return src ? gradientCache.get(src)?.loopGradient ?? null : null;
}

export function loadPhotoLoopGradient(src) {
  return loadPhotoGradients(src).then((result) => result?.loopGradient ?? null);
}
