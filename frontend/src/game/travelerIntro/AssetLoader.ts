import rawManifest from '../../assets/traveler/intro/manifest.json';

export type AtlasName = 'airport' | 'character' | 'vehicles' | 'aircraft' | 'expressions' | 'environment' | 'pressBodies' | 'pressArms' | 'mouths' | 'turns';
export interface Sprite { atlas: AtlasName; rect: number[] }
export interface IntroAssets { images: Partial<Record<AtlasName, HTMLImageElement>>; sprites: Record<string, Sprite>; }
const urls: Partial<Record<AtlasName, string>> = {
  airport: new URL('../../assets/traveler/intro/airport-base.webp', import.meta.url).href,
  character: new URL('../../assets/traveler/intro/character.webp', import.meta.url).href,
  vehicles: new URL('../../assets/traveler/intro/vehicles.webp', import.meta.url).href,
  aircraft: new URL('../../assets/traveler/intro/aircraft.webp', import.meta.url).href,
  expressions: new URL('../../assets/traveler/intro/expressions.webp', import.meta.url).href,
  environment: new URL('../../assets/traveler/intro/environment.webp', import.meta.url).href,
  pressBodies: new URL('../../assets/traveler/intro/press-bodies-v2.webp', import.meta.url).href,
  pressArms: new URL('../../assets/traveler/intro/press-arms-v2.webp', import.meta.url).href,
  mouths: new URL('../../assets/traveler/intro/mouths-v2.webp', import.meta.url).href,
  turns: new URL('../../assets/traveler/intro/turns-v2.webp', import.meta.url).href,
};
export const INTRO_ASSET_COUNT=Object.keys(urls).length;
export async function loadIntroAssets(onProgress: (loaded: number, total: number) => void, signal: AbortSignal): Promise<IntroAssets> {
  let loaded = 0;
  const entries = Object.entries(urls) as [AtlasName, string][];
  const images: IntroAssets['images'] = {};
  await Promise.all(entries.map(async ([key, url]) => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`No se pudo cargar ${key} (${response.status}).`);
    const blob = await response.blob();
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    try {
      image.src = objectUrl;
      await image.decode();
      if (signal.aborted) { image.src = ''; throw new DOMException('Aborted', 'AbortError'); }
      images[key] = image;
      onProgress(++loaded, entries.length);
    } finally { URL.revokeObjectURL(objectUrl); }
  }));
  return { images, sprites: rawManifest.sprites as Record<string, Sprite> };
}
export function drawSprite(ctx: CanvasRenderingContext2D, assets: IntroAssets, name: string, x: number, y: number, width: number, height: number) {
  const sprite = assets.sprites[name];
  if (!sprite) return;
  const image = assets.images[sprite.atlas];
  if (!image) return;
  const [sx, sy, sw, sh] = sprite.rect;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}
export function spriteRatio(assets: IntroAssets, name: string) {
  const r = assets.sprites[name]?.rect;
  return r ? r[2] / r[3] : 1;
}
