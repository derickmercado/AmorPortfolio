import manifest from '../content/image-manifest.json';
import type { PortfolioImage } from '../content/types';

interface Entry { width: number; height: number; widths: number[] }
const images = manifest as Record<string, Entry>;

export function imageEntry(image: PortfolioImage): Entry {
  const entry = images[image.src];
  if (!entry) throw new Error(`Image ${image.src} missing from image-manifest.json; run npm run assets`);
  return entry;
}

const srcSet = (image: PortfolioImage, ext: 'avif' | 'webp') =>
  imageEntry(image).widths.map((w) => `${image.src}-${w}.${ext} ${w}w`).join(', ');

/** URL of the largest generated size, used by the zoom viewer. */
export const largestSrc = (image: PortfolioImage, ext: 'avif' | 'webp' = 'webp') => {
  const w = imageEntry(image).widths;
  return `${image.src}-${w[w.length - 1]}.${ext}`;
};

interface Props {
  image: PortfolioImage;
  sizes: string;
  className?: string;
  eager?: boolean;
  /** Empty alt when the same image is described next to it. */
  decorative?: boolean;
}

/** AVIF with WebP fallback, responsive widths and intrinsic size to avoid layout shift. */
export function Picture({ image, sizes, className, eager, decorative }: Props) {
  const { width, height, widths } = imageEntry(image);
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(image, 'avif')} sizes={sizes} />
      <img
        className={className}
        src={`${image.src}-${widths[0]}.webp`}
        srcSet={srcSet(image, 'webp')}
        sizes={sizes}
        width={width}
        height={height}
        alt={decorative ? '' : image.alt}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        decoding="async"
      />
    </picture>
  );
}
