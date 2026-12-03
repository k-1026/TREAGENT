// @mkkellogg/gaussian-splats-3d 0.4.7은 타입 파일이 없어서, scene_core.ts가 쓰는 부분만 적는다
declare module '@mkkellogg/gaussian-splats-3d' {
  import type { Object3D } from 'three';
  export const SceneFormat: { Splat: number; KSplat: number; Ply: number; Spz: number };
  export class DropInViewer extends Object3D {
    constructor(options?: Record<string, unknown>);
  }
}
