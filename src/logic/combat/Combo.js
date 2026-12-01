// The combo counts hits; it breaks when no hit lands within comboWindow (real seconds, like the screen shows it).
// Hitting the same enemy in a row adds at most comboSameTargetMax; another enemy in between starts a new run.
export class Combo {
  constructor(cfg) {
    this.cfg = cfg; // config.feedback (live)
    this.count = 0;
    this.timer = 0;
    this.last = null; // enemy struck last
    this.streak = 0; // hits in a row on that enemy
  }

  hit(enemy = null) {
    this.streak = enemy && enemy === this.last ? this.streak + 1 : 1;
    this.last = enemy;
    const max = this.cfg.comboSameTargetMax;
    if (max == null || this.streak <= max) this.count += 1;
    this.timer = this.cfg.comboWindow;
  }

  update(dt) {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) this.reset();
    }
  }

  // a running combo waits longer (the jump: its flight time + a little)
  extend(sec) { if (this.timer > 0) this.timer += sec; }

  reset() { this.count = 0; this.timer = 0; this.last = null; this.streak = 0; }
}
