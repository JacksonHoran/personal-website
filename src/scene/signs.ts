import * as THREE from 'three';
import type { SceneText } from '@/content/schema';

export interface Fonts {
  display: string;
  body: string;
}

/** What a sign gets to draw with. Sizes are in world units, so the numbers match the scene. */
export interface Brush {
  x: CanvasRenderingContext2D;
  w: number;
  h: number;
  fonts: Fonts;
}

const PIXELS_PER_UNIT = 200;

/** A picture painted on a canvas and hung in the 3D world. It repaints when its words change. */
export class Sign<T extends readonly string[] = readonly string[]> {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly texture: THREE.CanvasTexture;
  private readonly brush: Brush;
  private painted: string | null = null;

  constructor(
    w: number,
    h: number,
    /** The content field a click on this sign should open in the editor. */
    readonly field: string,
    private readonly read: (text: SceneText) => T,
    private readonly draw: (brush: Brush, words: T) => void,
    fonts: Fonts,
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = w * PIXELS_PER_UNIT;
    canvas.height = h * PIXELS_PER_UNIT;
    const x = canvas.getContext('2d')!;
    x.scale(PIXELS_PER_UNIT, PIXELS_PER_UNIT);
    this.brush = { x, w, h, fonts };
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true }),
    );
    this.mesh.userData.field = field;
  }

  update(text: SceneText) {
    const words = this.read(text);
    const key = words.join('\n');
    if (key === this.painted) return;
    this.painted = key;
    const { x, w, h } = this.brush;
    x.clearRect(0, 0, w, h);
    x.save();
    this.draw(this.brush, words);
    x.restore();
    this.texture.needsUpdate = true;
  }
}

/** Sets the font and shrinks it until the words fit the width. Returns the size used. */
export function fitFont(
  x: CanvasRenderingContext2D,
  words: string,
  weight: number,
  size: number,
  family: string,
  width: number,
) {
  x.font = `${weight} ${size}px ${family}`;
  const wide = x.measureText(words).width;
  if (wide <= width) return size;
  const fitted = (size * width) / wide;
  x.font = `${weight} ${fitted}px ${family}`;
  return fitted;
}

/** One line of words, centered on a plain rounded board. */
export const board =
  (background: string, ink: string, size: number) =>
  ({ x, w, h, fonts }: Brush, [words]: readonly [string]) => {
    x.fillStyle = background;
    x.beginPath();
    x.roundRect(0, 0, w, h, Math.min(w, h) * 0.12);
    x.fill();
    x.fillStyle = ink;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    fitFont(x, words, 800, h * size, fonts.display, w * 0.88);
    x.fillText(words, w / 2, h * 0.53);
  };
