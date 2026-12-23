import type { Scene } from 'three';
export function sediment(inPond?: boolean): {scene: Scene; animate(progress: number): void; turbidity: {value:number}};
