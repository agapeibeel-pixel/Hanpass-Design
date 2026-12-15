// Always measure the source artboard. The editor zoom and screen DPI are display-only.
export function outputSize({ width, height }, scale = 1) {
  const w = Math.ceil(width * scale);
  const h = Math.ceil(height * scale);
  return {
    w, h,
    supported: [1, 2].includes(scale) && w > 0 && h > 0 && w <= 8192 && h <= 8192 && w * h <= 24_000_000,
  };
}
