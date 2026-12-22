// 发光植物与巨藻单独成包，便于并行烘焙
import { bakeFlora } from './flora.mjs';
export const bakeGlow = p => bakeFlora(p, 'glow');
