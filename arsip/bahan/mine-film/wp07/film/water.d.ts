import type { Group } from 'three';
export function motion(site: {group: Group}, continuous?: boolean): (time: number, shot?: number, progress?: number) => void;
