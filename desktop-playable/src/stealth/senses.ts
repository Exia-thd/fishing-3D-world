import type * as THREE from 'three';
import type { HideSpot } from '../world/zones';

/** Mọi điều bên truy đuổi được phép biết về người chơi. Không ai đọc thẳng vị trí nếu chưa nhìn hoặc nghe thấy. */
export interface PlayerSense {
  pos: THREE.Vector3; vel: { x: number; z: number };
  crouching: boolean; rodStashed: boolean; fishing: boolean; noiseM: number;
  /** Chỗ nấp có mái đang chui vào, và bụi lau đang cúi trong đó. */
  hidden: HideSpot | null; reeds: HideSpot | null;
  diving: boolean; swimming: boolean; boating: boolean; canopy: boolean;
  /** Đứng yên và nín thở. */
  hush: boolean;
}
export type EventKind = 'info' | 'warn' | 'alert' | 'good';
