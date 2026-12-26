import * as THREE from 'three';
import { RealisticAssetManager } from '../assets/assetManager';
import { WorldSceneBuilder } from '../world/worldBuilder';

export type GuardAlertState = 'Patrol' | 'Suspicious' | 'Chase';

interface GuardInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  animIdle: THREE.AnimationAction | null;
  animWalk: THREE.AnimationAction | null;
  animRun: THREE.AnimationAction | null;
  curAnim: THREE.AnimationAction | null;
  coneMat: THREE.MeshBasicMaterial;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  state: GuardAlertState;
  waitTimer: number;
  lastSeenPos: THREE.Vector3;
}

/**
 * Patrolling Security Guards ("Bảo Vệ Tuần Tra") for Stealth Poaching Gameplay!
 * - Walks patrol loops along the lakefront / pier / harbor quay with visible 3D flashlight vision cones
 * - Detects standing/running/casting poachers (crouching [C] or stashing rod [X] cuts detection dramatically!)
 * - Suspicious -> Chase (sprints after player!) -> Caught (fine + fish confiscated) OR Escape bonus!
 */
export class PatrolGuardSystem {
  public group = new THREE.Group();
  public alertMeter01 = 0; // 0 = Safe, 0.3..0.99 = Suspicious, 1.0 = CHASE!
  public globalState: GuardAlertState = 'Patrol';
  public nearestGuardDistM = 999;

  private guards: GuardInstance[] = [];
  private wasChased = false;
  private catchCooldown = 0;

  public onEvent?: (msg: string, kind?: 'info' | 'warn' | 'alert' | 'good') => void;
  public onPlayerCaught?: () => void;
  public onPlayerEscaped?: () => void;

  constructor(private scene: THREE.Scene, private assets: RealisticAssetManager, private world: WorldSceneBuilder) {
    this.scene.add(this.group);
  }

  public async spawnForMap(routes: THREE.Vector3[][]) {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    this.guards = [];
    this.alertMeter01 = 0;
    this.globalState = 'Patrol';
    this.wasChased = false;
    this.catchCooldown = 3;

    for (let i = 0; i < routes.length; i++) {
      const wps = routes[i];
      if (!wps || wps.length < 2) continue;
      const loaded = await this.assets.cloneCharacter('ranger', true);
      if (!loaded) continue;

      const root = new THREE.Group();
      // Soldier.glb faces -Z -> rotate PI so local +Z is forward!
      loaded.root.rotation.y = Math.PI;
      root.add(loaded.root);

      // High-visibility Security Guard badge/beacon above head + 3D Flashlight Vision Cone on ground!
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0xffc83d })
      );
      beacon.position.set(0, 2.15, 0);
      root.add(beacon);

      const coneGeo = new THREE.ConeGeometry(4.2, 13.5, 18, 1, true);
      coneGeo.translate(0, -6.75, 0);
      coneGeo.rotateX(-Math.PI / 2); // Tip at guard chest, spreads forward along +Z!
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffd24c,
        transparent: true,
        opacity: 0.17,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const coneMesh = new THREE.Mesh(coneGeo, coneMat);
      coneMesh.position.set(0, 1.05, 0.3);
      root.add(coneMesh);

      root.position.copy(wps[0]);
      this.group.add(root);

      const mixer = new THREE.AnimationMixer(loaded.root);
      let animIdle: THREE.AnimationAction | null = null;
      let animWalk: THREE.AnimationAction | null = null;
      let animRun: THREE.AnimationAction | null = null;
      for (const c of loaded.animations) {
        const l = c.name.toLowerCase();
        if (l.includes('idle')) animIdle = mixer.clipAction(c);
        else if (l.includes('walk')) animWalk = mixer.clipAction(c);
        else if (l.includes('run')) animRun = mixer.clipAction(c);
      }
      if (animWalk) animWalk.play();

      this.guards.push({
        root,
        mixer,
        animIdle,
        animWalk,
        animRun,
        curAnim: animWalk,
        coneMat,
        waypoints: wps,
        wpIdx: 1,
        state: 'Patrol',
        waitTimer: 0,
        lastSeenPos: wps[0].clone()
      });
    }
  }

  public tick(
    dt: number,
    playerPos: THREE.Vector3,
    playerIsCrouching: boolean,
    playerRodStashed: boolean,
    playerIsActivelyFishing: boolean,
    playerNoiseRadiusM: number
  ) {
    if (this.catchCooldown > 0) this.catchCooldown -= dt;
    this.nearestGuardDistM = 999;

    let maxDetectionRate = -0.22; // Natural cool-down when hidden!
    let anyChase = false;
    let anySuspicious = false;

    for (const g of this.guards) {
      const toPlayer = playerPos.clone().sub(g.root.position);
      const dist = Math.hypot(toPlayer.x, toPlayer.z);
      this.nearestGuardDistM = Math.min(this.nearestGuardDistM, dist);

      const guardFwd = new THREE.Vector3(Math.sin(g.root.rotation.y), 0, Math.cos(g.root.rotation.y));
      const flatToPlayer = new THREE.Vector3(toPlayer.x, 0, toPlayer.z);
      const dirToPlayer = dist > 0.1 ? flatToPlayer.clone().multiplyScalar(1 / dist) : guardFwd.clone();
      const angleDot = guardFwd.dot(dirToPlayer);

      // Stealth visibility calculation:
      // Crouching [C] + Stashed rod [X] makes you almost invisible unless right under the flashlight!
      const visionRange = playerIsCrouching ? 8.5 : playerRodStashed ? 10.0 : 15.5;
      const inVisionCone = dist < visionRange && angleDot > 0.62;
      const heardPoacher = dist < Math.min(11, playerNoiseRadiusM * 0.65) && !playerIsCrouching;
      const illegalActBonus = playerIsActivelyFishing ? 1.55 : playerRodStashed ? 0.25 : 0.85;

      if (inVisionCone || heardPoacher) {
        const proximity = Math.max(0.25, 1.35 - dist / Math.max(4, visionRange));
        maxDetectionRate = Math.max(maxDetectionRate, 0.58 * proximity * illegalActBonus);
        g.lastSeenPos.copy(playerPos);
      }

      // Guard Movement FSM
      let speed = 0;
      let moveTarget: THREE.Vector3 | null = null;

      if (this.alertMeter01 >= 0.98 && dist < 30) {
        g.state = 'Chase';
        anyChase = true;
        moveTarget = playerPos;
        speed = 5.4; // Player sprint (7.0) can outrun guard if managing stamina!
        g.coneMat.color.setHex(0xff3838);
        g.coneMat.opacity = 0.30;

        if (dist < 2.25 && this.catchCooldown <= 0) {
          this.catchCooldown = 6.0;
          this.alertMeter01 = 0;
          this.wasChased = false;
          this.globalState = 'Patrol';
          this.onPlayerCaught?.();
          return;
        }
      } else if (this.alertMeter01 >= 0.30 && dist < 22) {
        g.state = 'Suspicious';
        anySuspicious = true;
        moveTarget = g.lastSeenPos;
        speed = 2.6;
        g.coneMat.color.setHex(0xff922b);
        g.coneMat.opacity = 0.24;
      } else {
        g.state = 'Patrol';
        g.coneMat.color.setHex(0xffd24c);
        g.coneMat.opacity = 0.16;
        if (g.waitTimer > 0) {
          g.waitTimer -= dt;
          // Look around slowly while pausing on patrol
          g.root.rotation.y += Math.sin(performance.now() * 0.002) * 0.45 * dt;
        } else {
          moveTarget = g.waypoints[g.wpIdx];
          speed = 2.25;
          if (Math.hypot(moveTarget.x - g.root.position.x, moveTarget.z - g.root.position.z) < 0.8) {
            g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
            g.waitTimer = 1.8;
            moveTarget = null;
            speed = 0;
          }
        }
      }

      if (moveTarget && speed > 0) {
        const dx = moveTarget.x - g.root.position.x;
        const dz = moveTarget.z - g.root.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.15) {
          const nx = g.root.position.x + (dx / d) * speed * dt;
          const nz = g.root.position.z + (dz / d) * speed * dt;
          const ny = this.world.sampleSurfaceWithRocks(nx, nz);
          if (ny > -0.35) {
            g.root.position.set(nx, ny, nz);
          }
          const targetYaw = Math.atan2(dx, dz);
          let diff = ((targetYaw - g.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          g.root.rotation.y += diff * Math.min(1, 8 * dt);
        }
      }

      // Play guard's native Soldier.glb Idle / Walk / Run skeletal animation!
      if (g.mixer) {
        const desired = speed > 4.2 ? g.animRun : speed > 0.2 ? g.animWalk : g.animIdle;
        if (desired && desired !== g.curAnim) {
          desired.reset().fadeIn(0.18).play();
          g.curAnim?.fadeOut(0.18);
          g.curAnim = desired;
        }
        g.mixer.update(dt);
      }
    }

    const prevAlert = this.alertMeter01;
    this.alertMeter01 = Math.max(0, Math.min(1, this.alertMeter01 + maxDetectionRate * dt));

    if (this.alertMeter01 >= 0.98) {
      this.globalState = 'Chase';
      if (!this.wasChased) {
        this.wasChased = true;
        this.onEvent?.('🚨 BỊ PHÁT HIỆN CÂU TRỘM! Chạy [Shift] thoát xa Bảo vệ hoặc cúi [C] trốn sau đá!', 'warn');
      }
    } else if (this.alertMeter01 >= 0.30 || anySuspicious) {
      this.globalState = 'Suspicious';
      if (prevAlert < 0.30) {
        this.onEvent?.('👀 Bảo vệ nghi ngờ! Nhấn [C] cúi ẩn nấp hoặc [X] cất cần ngay!', 'alert');
      }
    } else {
      this.globalState = 'Patrol';
      if (this.wasChased && !anyChase) {
        this.wasChased = false;
        this.onPlayerEscaped?.();
      }
    }
  }
}
