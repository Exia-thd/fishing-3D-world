export interface DailyQuest {
  id: string;
  title: string;
  desc: string;
  progress: number;
  target: number;
  rewardVnd: number;
  completed: boolean;
}

export interface PlayerProgressionState {
  cashVnd: number;
  xp: number;
  level: number;
  totalCaught: number;
  visitedMaps: string[];
  quests: DailyQuest[];
}

const STORAGE_KEY = 'abyssal_horizon_poaching_save_v1';

export class DailyQuestManager {
  public state: PlayerProgressionState;
  public onQuestCompleted?: (q: DailyQuest) => void;

  constructor() {
    this.state = this.load();
  }

  private createFreshQuests(): DailyQuest[] {
    return [
      { id: 'q_catch_3', title: 'Khai Cần Lén Lút', desc: 'Câu trộm thành công 3 con cá', progress: 0, target: 3, rewardVnd: 500000, completed: false },
      { id: 'q_big_fish', title: 'Săn Hàng Khủng (>8 kg)', desc: 'Câu được 1 con cá nặng từ 8 kg trở lên', progress: 0, target: 1, rewardVnd: 1200000, completed: false },
      { id: 'q_stealth', title: 'Bóng Ma Bờ Hồ', desc: 'Câu dính cá khi đang cúi ẩn nấp [C] hoặc né thoát Bảo vệ', progress: 0, target: 1, rewardVnd: 800000, completed: false },
      { id: 'q_counter', title: 'Phản Xạ Naraka [E]', desc: 'Thực hiện 1 pha Counter-Surge [E] thành công', progress: 0, target: 1, rewardVnd: 700000, completed: false },
      { id: 'q_explore', title: 'Chinh Phục Hồ Mới', desc: 'Dịch chuyển [M] và câu cá tại 2 bản đồ khác nhau', progress: 1, target: 2, rewardVnd: 1000000, completed: false }
    ];
  }

  private load(): PlayerProgressionState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PlayerProgressionState;
        if (parsed && Array.isArray(parsed.quests) && parsed.quests.length > 0) return parsed;
      }
    } catch {}
    return {
      cashVnd: 1500000,
      xp: 0,
      level: 1,
      totalCaught: 0,
      visitedMaps: ['MAP_001'],
      quests: this.createFreshQuests()
    };
  }

  public save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch {}
  }

  public recordCatch(weightKg: number, morph: string, isStealthCrouched: boolean): number {
    const morphMult = morph === 'Normal' ? 1 : 2.8;
    const earned = Math.round((120000 + weightKg * 45000) * morphMult);
    this.state.cashVnd += earned;
    this.state.totalCaught += 1;
    this.addXp(Math.round(45 + weightKg * 8));

    this.advanceQuest('q_catch_3', 1);
    if (weightKg >= 8) this.advanceQuest('q_big_fish', 1);
    if (isStealthCrouched) this.advanceQuest('q_stealth', 1);
    this.save();
    return earned;
  }

  public recordCounterSurge() {
    this.addXp(35);
    this.advanceQuest('q_counter', 1);
    this.save();
  }

  public recordGuardEscape(): number {
    const bonus = 250000;
    this.state.cashVnd += bonus;
    this.addXp(50);
    this.advanceQuest('q_stealth', 1);
    this.save();
    return bonus;
  }

  public recordGuardCaughtFine(): number {
    const fine = Math.min(this.state.cashVnd, 300000);
    this.state.cashVnd -= fine;
    this.save();
    return fine;
  }

  public recordMapVisited(mapId: string) {
    if (!this.state.visitedMaps.includes(mapId)) {
      this.state.visitedMaps.push(mapId);
      const q = this.state.quests.find(x => x.id === 'q_explore');
      if (q && !q.completed) {
        q.progress = Math.min(q.target, this.state.visitedMaps.length);
        if (q.progress >= q.target) this.completeQuest(q);
      }
      this.save();
    }
  }

  private advanceQuest(id: string, delta: number) {
    const q = this.state.quests.find(x => x.id === id);
    if (!q || q.completed) return;
    q.progress = Math.min(q.target, q.progress + delta);
    if (q.progress >= q.target) this.completeQuest(q);
  }

  private completeQuest(q: DailyQuest) {
    q.completed = true;
    this.state.cashVnd += q.rewardVnd;
    this.addXp(120);
    this.onQuestCompleted?.(q);
  }

  private addXp(amount: number) {
    this.state.xp += amount;
    while (this.state.xp >= this.state.level * 200) {
      this.state.xp -= this.state.level * 200;
      this.state.level++;
    }
  }

  public static formatVnd(v: number): string {
    return v.toLocaleString('vi-VN') + 'đ';
  }
}
