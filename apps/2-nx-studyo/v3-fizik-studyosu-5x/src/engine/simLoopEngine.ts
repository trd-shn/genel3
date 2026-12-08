// SimLoopLab — Real mechanics experiments with exact equations
// Ask → Test → Doubt → Show. The physics stays real.

export type ExperimentId = 'pulley' | 'bounces' | 'collision' | 'pendulum';

export interface ExperimentMeta {
  id: ExperimentId;
  name: string;
  question: string;
  doubt: string;
  show: string;
  formula: string;
}

export const EXPERIMENTS: ExperimentMeta[] = [
  {
    id: 'pulley',
    name: 'Makara Dengesi',
    question: '1 kg, 10 kg’ı kaldırabilir mi?',
    doubt: '10 ip tam 10 kg taşır. Dengelenir ama yükselmez.',
    show: '12 ip ideal makaralarla kaldırır. 11’i bile yeterdi. 1 kg, yükün 12 kat uzağa düşer.',
    formula: 'F_yük = N × F_ip',
  },
  {
    id: 'bounces',
    name: '1001 Sekme',
    question: '1001 kez sekebilir mi?',
    doubt: 'Her sekmede enerji kaybolur. Sekme hızı e ile çarpılır.',
    show: 'e = 0.99 ise yüzlerce sekme sürer; toplam süre sonlu, sekme sayısı devasa.',
    formula: 'vₙ₊₁ = e × vₙ',
  },
  {
    id: 'collision',
    name: 'Beton Duvar',
    question: '120 km/h ile betona çarparsan?',
    doubt: 'Hız değil, aniden durmak sorun. Ezilme mesafesi her şeyi belirler.',
    show: 'Ezilme mesafesi uzadıkça tepe ivme (g) düşer. 0.5 m ezilme ≈ 11g.',
    formula: 'a = v² / (2d)',
  },
  {
    id: 'pendulum',
    name: 'Sarkaç',
    question: 'Sarkaç her salınımda aynı sürede mi döner?',
    doubt: 'Kütle ve açı değil; yalnızca ip uzunluğu ve g belirler.',
    show: 'T = 2π√(L/g). L = 1 m ise T ≈ 2.01 sn — her salınımda aynı.',
    formula: 'T = 2π√(L/g)',
  },
];

export interface PulleyState {
  loadKg: number;
  effortKg: number;
  ropes: number;
  loadY: number; // 0..1 (0 = bottom, 1 = top)
  effortY: number;
  verdict: 'rises' | 'balances' | 'falls';
  ratio: number;
}

export interface BouncesState {
  dropHeight: number; // m
  restitution: number; // e
  y: number;
  vy: number;
  bounceCount: number;
  totalTime: number;
  peakHeight: number;
  done: boolean;
}

export interface CollisionState {
  speedKmh: number;
  massKg: number;
  crumpleM: number; // m
  x: number; // position along track (m)
  phase: 'approach' | 'crumple' | 'rest';
  peakG: number;
  energyKj: number;
  time: number;
}

export interface PendulumState {
  lengthM: number;
  angle: number;
  angVel: number;
  period: number;
  measuredPeriod: number;
  cycles: number;
  lastCrossTime: number;
  crossing: 'down' | 'up' | null;
}

export class SimLoopEngine {
  public time = 0;

  // Pulley
  public pulley: PulleyState = { loadKg: 10, effortKg: 1, ropes: 12, loadY: 0.35, effortY: 0.65, verdict: 'balances', ratio: 1 };
  // Bounces
  public bounces: BouncesState = { dropHeight: 2, restitution: 0.92, y: 0, vy: 0, bounceCount: 0, totalTime: 0, peakHeight: 0, done: false };
  // Collision
  public collision: CollisionState = { speedKmh: 120, massKg: 1000, crumpleM: 0.5, x: 0, phase: 'approach', peakG: 0, energyKj: 0, time: 0 };
  // Pendulum
  public pendulum: PendulumState = { lengthM: 1, angle: 0.6, angVel: 0, period: 2.006, measuredPeriod: 0, cycles: 0, lastCrossTime: 0, crossing: null };

  private g = 9.81;

  constructor() {
    this.resetBounces();
    this.resetCollision();
    this.updatePendulumPeriod();
  }

  // ---------- Pulley ----------
  public setPulley(loadKg: number, effortKg: number, ropes: number) {
    this.pulley.loadKg = loadKg;
    this.pulley.effortKg = effortKg;
    this.pulley.ropes = ropes;
    this.updatePulleyVerdict();
  }

  private updatePulleyVerdict() {
    const p = this.pulley;
    const lift = p.ropes * p.effortKg;
    p.ratio = lift / p.loadKg;
    p.verdict = p.ratio > 1.02 ? 'rises' : p.ratio < 0.98 ? 'falls' : 'balances';
  }

  public stepPulley(dt: number) {
    const p = this.pulley;
    const speed = 0.22 * Math.min(2.5, Math.abs(p.ratio - 1) + 0.25);
    if (p.verdict === 'rises') {
      p.loadY = Math.min(0.92, p.loadY + speed * dt);
      p.effortY = Math.max(0.08, p.effortY - speed * p.ropes * dt * 0.55);
    } else if (p.verdict === 'falls') {
      p.loadY = Math.max(0.08, p.loadY - speed * dt);
      p.effortY = Math.min(0.92, p.effortY + speed * p.ropes * dt * 0.55);
    }
  }

  // ---------- Bounces ----------
  public setBounces(dropHeight: number, restitution: number) {
    this.bounces.dropHeight = dropHeight;
    this.bounces.restitution = restitution;
    this.resetBounces();
  }

  public resetBounces() {
    const b = this.bounces;
    b.y = b.dropHeight;
    b.vy = 0;
    b.bounceCount = 0;
    b.totalTime = 0;
    b.peakHeight = b.dropHeight;
    b.done = false;
  }

  public stepBounces(dt: number) {
    const b = this.bounces;
    if (b.done) return;
    const steps = 4;
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      b.vy += this.g * sdt;
      b.y -= b.vy * sdt;
      b.totalTime += sdt;
      if (b.y <= 0 && b.vy > 0) {
        b.y = 0;
        b.bounceCount++;
        b.vy = -b.vy * b.restitution;
        if (Math.abs(b.vy) < 0.12 || b.bounceCount > 1001) {
          b.done = true;
          b.vy = 0;
          break;
        }
      }
      if (b.y > b.peakHeight) b.peakHeight = b.y;
    }
  }

  // ---------- Collision ----------
  public setCollision(speedKmh: number, massKg: number, crumpleM: number) {
    this.collision.speedKmh = speedKmh;
    this.collision.massKg = massKg;
    this.collision.crumpleM = crumpleM;
    this.resetCollision();
  }

  public resetCollision() {
    const c = this.collision;
    c.x = 0;
    c.phase = 'approach';
    c.time = 0;
    const v = c.speedKmh / 3.6;
    c.energyKj = (0.5 * c.massKg * v * v) / 1000;
    c.peakG = (v * v) / (2 * c.crumpleM * this.g);
  }

  public stepCollision(dt: number) {
    const c = this.collision;
    if (c.phase === 'rest') return;
    const v = c.speedKmh / 3.6;
    const wallX = 14; // m
    if (c.phase === 'approach') {
      c.x += v * dt;
      c.time += dt;
      if (c.x >= wallX) {
        c.x = wallX;
        c.phase = 'crumple';
      }
    } else if (c.phase === 'crumple') {
      // Decelerate over crumple distance: v(t) = v0 * (1 - t/T), T = 2d/v0
      const T = (2 * c.crumpleM) / v;
      c.time += dt;
      const frac = Math.min(1, c.time / T);
      c.x = wallX + c.crumpleM * (2 * frac - frac * frac);
      if (frac >= 1) {
        c.phase = 'rest';
        c.x = wallX + c.crumpleM;
      }
    }
  }

  // ---------- Pendulum ----------
  public setPendulum(lengthM: number) {
    this.pendulum.lengthM = lengthM;
    this.updatePendulumPeriod();
  }

  private updatePendulumPeriod() {
    this.pendulum.period = 2 * Math.PI * Math.sqrt(this.pendulum.lengthM / this.g);
  }

  public resetPendulum() {
    this.pendulum.angle = 0.6;
    this.pendulum.angVel = 0;
    this.pendulum.cycles = 0;
    this.pendulum.measuredPeriod = 0;
    this.pendulum.lastCrossTime = this.time;
    this.pendulum.crossing = null;
  }

  public stepPendulum(dt: number) {
    const p = this.pendulum;
    const steps = 4;
    const sdt = dt / steps;
    const prevAngle = p.angle;
    for (let i = 0; i < steps; i++) {
      const acc = -(this.g / p.lengthM) * Math.sin(p.angle);
      p.angVel += acc * sdt;
      p.angle += p.angVel * sdt;
    }
    // Measure period on downward zero-crossings
    if (prevAngle > 0 && p.angle <= 0 && p.angVel < 0) {
      const measured = this.time - p.lastCrossTime;
      if (p.lastCrossTime > 0) {
        p.measuredPeriod = measured;
        p.cycles++;
      }
      p.lastCrossTime = this.time;
      p.crossing = 'down';
    } else if (prevAngle < 0 && p.angle >= 0 && p.angVel > 0) {
      p.crossing = 'up';
    }
  }

  public step(dt: number) {
    this.time += dt;
    this.stepPulley(dt);
    this.stepBounces(dt);
    this.stepCollision(dt);
    this.stepPendulum(dt);
  }
}
