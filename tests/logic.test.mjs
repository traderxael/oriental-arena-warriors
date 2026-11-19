import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Logic = require('../js/logic.js');

test('waveComposition: oleada 1 es exacta', () => {
  assert.deepEqual(Logic.waveComposition(1), {
    ronin: 3,
    bandido: 0,
    lancero: 0,
    brute: 0,
    maxAlive: 8,
  });
});

test('waveComposition: oleada 5 incluye lancero y 1 brute', () => {
  const w5 = Logic.waveComposition(5);
  assert.ok(w5.lancero >= 1, 'oleada 5 debe incluir al menos 1 lancero');
  assert.equal(w5.brute, 1);
});

test('waveComposition: oleada 10 incluye 1 brute (múltiplo de 5)', () => {
  assert.equal(Logic.waveComposition(10).brute, 1);
});

test('waveComposition: oleada 4 no incluye lanceros ni brute', () => {
  const w4 = Logic.waveComposition(4);
  assert.equal(w4.lancero, 0);
  assert.equal(w4.brute, 0);
});

test('waveComposition: oleada 20 no supera 25 vivos ni 25 totales', () => {
  const w20 = Logic.waveComposition(20);
  assert.equal(w20.maxAlive, 25);
  const total = w20.ronin + w20.bandido + w20.lancero + w20.brute;
  assert.ok(total <= 25, `total ${total} debe ser <= 25`);
});

test('waveComposition: counts totales nunca superan 25 en oleadas altas', () => {
  for (const wave of [15, 20, 25, 30, 50, 100]) {
    const w = Logic.waveComposition(wave);
    const total = w.ronin + w.bandido + w.lancero + w.brute;
    assert.ok(total <= 25, `oleada ${wave}: total ${total} debe ser <= 25`);
    assert.ok(w.maxAlive <= 25);
  }
});

test('waveComposition: maxAlive escala con tope 25', () => {
  assert.equal(Logic.waveComposition(1).maxAlive, 8);
  assert.equal(Logic.waveComposition(10).maxAlive, 25);
});

test('enemyStats: hp de brute > hp de ronin en oleada 1', () => {
  const brute = Logic.enemyStats('brute', 1);
  const ronin = Logic.enemyStats('ronin', 1);
  assert.ok(brute.hp > ronin.hp);
});

test('enemyStats: hp y damage crecen con la oleada', () => {
  const w1 = Logic.enemyStats('ronin', 1);
  const w5 = Logic.enemyStats('ronin', 5);
  assert.ok(w5.hp > w1.hp);
  assert.ok(w5.damage > w1.damage);
});

test('enemyStats: hp tiene clamp de 800', () => {
  const w100 = Logic.enemyStats('brute', 100);
  assert.ok(w100.hp <= 800);
  assert.equal(w100.hp, 800);
});

test('enemyStats: tipo desconocido lanza Error claro', () => {
  assert.throws(() => Logic.enemyStats('dragon', 1), /unknown type/i);
  assert.throws(() => Logic.enemyStats(undefined, 1), /unknown type/i);
});

test('enemyStats: devuelve las 5 propiedades requeridas', () => {
  const s = Logic.enemyStats('lancero', 3);
  for (const key of ['hp', 'speed', 'damage', 'range', 'attackCooldown']) {
    assert.equal(typeof s[key], 'number');
    assert.ok(Number.isFinite(s[key]));
  }
});

test('comboDamage: multiplicadores 1.0 / 1.15 / 1.4', () => {
  assert.equal(Logic.comboDamage(100, 1), 100);
  assert.equal(Logic.comboDamage(100, 2), 115);
  assert.equal(Logic.comboDamage(100, 3), 140);
});

test('inArc: true en rango y frontal', () => {
  assert.equal(Logic.inArc(0, 0, Math.PI / 2, 2, 3), true);
  assert.equal(Logic.inArc(0.4, 0, Math.PI / 2, 2, 3), true);
});

test('inArc: false fuera de rango', () => {
  assert.equal(Logic.inArc(0, 0, Math.PI / 2, 5, 3), false);
});

test('inArc: dist negativa se trata como fuera de rango (false)', () => {
  assert.equal(Logic.inArc(0, 0, Math.PI / 2, -1, 3), false);
});

test('inArc: false detrás del atacante', () => {
  assert.equal(Logic.inArc(Math.PI, 0, Math.PI / 2, 2, 3), false);
});

test('inArc: normaliza ángulos envolventes (±π)', () => {
  // facing casi π, target casi -π: diferencia angular pequeña, debe ser true
  assert.equal(Logic.inArc(-Math.PI + 0.1, Math.PI - 0.1, Math.PI / 2, 2, 3), true);
});

test('scoreFor: scoreFor(3, 12, 95) === 365', () => {
  assert.equal(Logic.scoreFor(3, 12, 95), 365);
});

test('scoreFor: enteros ≥ 0 con entradas negativas', () => {
  const s = Logic.scoreFor(-1, -5, -10);
  assert.equal(s, 0);
  assert.ok(Number.isInteger(s));
});

test('readBest: null storage devuelve 0', () => {
  assert.equal(Logic.readBest(null), 0);
});

test('readBest: JSON corrupto devuelve 0', () => {
  const storage = {
    getItem() {
      return '{corrupto!!!';
    },
  };
  assert.equal(Logic.readBest(storage), 0);
});

test('readBest: valor guardado válido se lee y sanea', () => {
  const storage = {
    getItem() {
      return '1234';
    },
  };
  assert.equal(Logic.readBest(storage), 1234);
});

test('readBest: valor negativo se sanea a 0', () => {
  const storage = {
    getItem() {
      return '-50';
    },
  };
  assert.equal(Logic.readBest(storage), 0);
});

test('readBest: storage que lanza devuelve 0', () => {
  const storage = {
    getItem() {
      throw new Error('bloqueado (incógnito)');
    },
  };
  assert.equal(Logic.readBest(storage), 0);
});

test('writeBest: no lanza si storage lanza', () => {
  const storage = {
    setItem() {
      throw new Error('cuota excedida');
    },
  };
  assert.doesNotThrow(() => Logic.writeBest(storage, 500));
});

test('writeBest: sanea valor y roundtrip con readBest', () => {
  let saved = null;
  const storage = {
    getItem() {
      return saved;
    },
    setItem(_key, value) {
      saved = value;
    },
  };
  Logic.writeBest(storage, 777.9);
  assert.equal(Logic.readBest(storage), 777);
});

test('writeBest: null storage no lanza', () => {
  assert.doesNotThrow(() => Logic.writeBest(null, 100));
});

// ---- Supervivencia / Duelo (v2) ----

function mapStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _map: m,
  };
}

test('survivalComposition: t=0 es oleada 1 con composición de waveComposition(1)', () => {
  const c = Logic.survivalComposition(0);
  const w1 = Logic.waveComposition(1);
  assert.equal(c.wave, 1);
  assert.equal(c.ronin, w1.ronin);
  assert.equal(c.bandido, w1.bandido);
  assert.equal(c.lancero, w1.lancero);
  assert.equal(c.brute, w1.brute);
  assert.equal(c.maxAlive, 8);
});

test('survivalComposition: la oleada avanza cada 40 s', () => {
  assert.equal(Logic.survivalComposition(39.9).wave, 1);
  assert.equal(Logic.survivalComposition(40).wave, 2);
  assert.equal(Logic.survivalComposition(120).wave, 4);
});

test('survivalComposition: maxAlive = min(8+floor(t/30), 20)', () => {
  assert.equal(Logic.survivalComposition(0).maxAlive, 8);
  assert.equal(Logic.survivalComposition(30).maxAlive, 9);
  assert.equal(Logic.survivalComposition(360).maxAlive, 20);
  assert.equal(Logic.survivalComposition(3600).maxAlive, 20);
});

test('survivalComposition: counts coinciden con waveComposition de su oleada', () => {
  for (const t of [0, 45, 200, 1000]) {
    const c = Logic.survivalComposition(t);
    const w = Logic.waveComposition(c.wave);
    assert.deepEqual(
      { ronin: c.ronin, bandido: c.bandido, lancero: c.lancero, brute: c.brute },
      { ronin: w.ronin, bandido: w.bandido, lancero: w.lancero, brute: w.brute },
    );
  }
});

test('survivalComposition: entradas negativas/NaN se sanean a oleada 1', () => {
  for (const bad of [-10, NaN, undefined]) {
    const c = Logic.survivalComposition(bad);
    assert.equal(c.wave, 1);
    assert.ok(c.maxAlive >= 8);
  }
});

test('survivalScore: kills*10 + floor(sec)*2 + pickups*25', () => {
  assert.equal(Logic.survivalScore(12, 95.7, 3), 120 + 190 + 75);
});

test('survivalScore: entradas negativas dan entero ≥ 0', () => {
  const s = Logic.survivalScore(-5, -10, -2);
  assert.equal(s, 0);
  assert.ok(Number.isInteger(s));
});

test('duelStats: valores exactos del maestro', () => {
  assert.deepEqual(Logic.duelStats(), {
    hp: 600, speed: 3.4, damage: 16, range: 2.8, attackCooldown: 1.1,
  });
});

test('duelScore: victoria con vida y tiempo', () => {
  assert.equal(Logic.duelScore(true, 300, 120), 500 + 1500 + 360);
});

test('duelScore: derrota sin bonus de victoria', () => {
  assert.equal(Logic.duelScore(false, 0, 400), 0);
});

test('duelScore: bonus de tiempo se corta en 300 s', () => {
  assert.equal(Logic.duelScore(true, 100, 900), 500 + 500 + 0);
});

test('duelScore: hp negativo se sanea a 0', () => {
  assert.equal(Logic.duelScore(true, -50, 0), 500 + 0 + 600);
});

test('readBest/writeBest: claves por modo aisladas entre sí y de hordas', () => {
  const s = mapStorage();
  Logic.writeBest(s, 100);
  Logic.writeBest(s, 200, 'oaw_best_survival');
  Logic.writeBest(s, 300, 'oaw_best_duel');
  assert.equal(Logic.readBest(s), 100);
  assert.equal(Logic.readBest(s, 'oaw_best_survival'), 200);
  assert.equal(Logic.readBest(s, 'oaw_best_duel'), 300);
  assert.equal(s._map.size, 3);
});

test('writeBest: clave por modo roundtrip y saneo, hordas intacto', () => {
  const s = mapStorage();
  Logic.writeBest(s, 777.9, 'oaw_best_survival');
  assert.equal(Logic.readBest(s, 'oaw_best_survival'), 777);
  assert.equal(Logic.readBest(s), 0);
});

/* ---------- Helpers de animación (Fase 5: rigs GLB) ---------- */

test('clipRole: clips HumanSp de Rodin mapean a walk/idle/death', () => {
  assert.equal(Logic.clipRole('HumanSpJogging'), 'walk');
  assert.equal(Logic.clipRole('HumanSpWalking'), 'walk');
  assert.equal(Logic.clipRole('HumanSpOffensiveIdle'), 'idle');
  assert.equal(Logic.clipRole('HumanSpDying'), 'death');
});

test('clipRole: nombres genéricos y mayúsculas; desconocido → null', () => {
  assert.equal(Logic.clipRole('walk'), 'walk');
  assert.equal(Logic.clipRole('RUN'), 'walk');
  assert.equal(Logic.clipRole('Idle'), 'idle');
  assert.equal(Logic.clipRole('death'), 'death');
  assert.equal(Logic.clipRole('SomeRandomClip'), null);
  assert.equal(Logic.clipRole(''), null);
  assert.equal(Logic.clipRole(null), null);
});

test('stripRootMotion: cero en X/Z de Hips.position, conserva Y (caída/bounce)', () => {
  const tracks = [
    { name: 'Hips.position', values: [1, 2, 3, 4, 5, 6] },
    { name: 'Hips.quaternion', values: [0, 0, 0, 1] },
    { name: 'Spine.position', values: [7, 8, 9] },
  ];
  Logic.stripRootMotion(tracks);
  assert.deepEqual(Array.from(tracks[0].values), [0, 2, 0, 0, 5, 0]);
  assert.deepEqual(Array.from(tracks[1].values), [0, 0, 0, 1]);
  assert.deepEqual(Array.from(tracks[2].values), [7, 8, 9]);
});

test('stripRootMotion: alias root/hips en minúsculas y entradas inválidas no lanzan', () => {
  const tracks = [
    { name: 'root.position', values: new Float32Array([9, 1, 9]) },
    { name: 'hips.position', values: new Float32Array([8, 2, 8]) },
    { name: 'Hips.position' },
    null,
  ];
  Logic.stripRootMotion(tracks);
  assert.deepEqual(Array.from(tracks[0].values), [0, 1, 0]);
  assert.deepEqual(Array.from(tracks[1].values), [0, 2, 0]);
  assert.doesNotThrow(() => Logic.stripRootMotion(null));
  assert.doesNotThrow(() => Logic.stripRootMotion([]));
});

test('stripRootMotion: soporta prefijos de jerarquía (Armature/Hips, mixamorig:Hips)', () => {
  const tracks = [
    { name: 'Armature/Hips.position', values: [3, 1.2, -4, 6, 1.1, -8] },
    { name: 'mixamorig:Hips.position', values: [2, 0.9, 5] },
    { name: 'RightHand.position', values: [1, 2, 3] },
  ];
  Logic.stripRootMotion(tracks);
  assert.deepEqual(Array.from(tracks[0].values), [0, 1.2, 0, 0, 1.1, 0]);
  assert.deepEqual(Array.from(tracks[1].values), [0, 0.9, 0]);
  assert.deepEqual(Array.from(tracks[2].values), [1, 2, 3]);
});

test('pickHandBone: prefiere RightHand exacto sobre los dedos', () => {
  assert.equal(
    Logic.pickHandBone(['RightHandThumb1', 'LeftHand', 'RightHand', 'Hips']),
    'RightHand'
  );
});

test('pickHandBone: regex hand_r / r_hand como alternativa', () => {
  assert.equal(Logic.pickHandBone(['LeftHand', 'hand_r']), 'hand_r');
  assert.equal(Logic.pickHandBone(['mixamorig:RightHand']), 'mixamorig:RightHand');
  assert.equal(Logic.pickHandBone(['Hips', 'Spine']), null);
  assert.equal(Logic.pickHandBone([]), null);
});

test('pickHandBone: override manual gana si existe; si no, cae al regex', () => {
  assert.equal(Logic.pickHandBone(['LeftHand', 'RightHand'], 'LeftHand'), 'LeftHand');
  assert.equal(Logic.pickHandBone(['LeftHand', 'RightHand'], 'NoExiste'), 'RightHand');
});

/* ---------- Helpers de rendimiento y auto-guard (Fase 7) ---------- */

test('computePerfStats: calcula fps, avgMs y p95 sobre ventana de muestras', () => {
  const samples = Array.from({ length: 20 }, (_, i) => (i === 19 ? 40 : 16));
  const stats = Logic.computePerfStats(samples);
  assert.equal(stats.count, 20);
  assert.ok(stats.avgMs > 16 && stats.avgMs < 18);
  assert.equal(stats.p95, 40);
  assert.ok(stats.fps > 55 && stats.fps < 63);
});

test('computePerfStats: entrada vacía o inválida devuelve ceros seguros', () => {
  assert.deepEqual(Logic.computePerfStats([]), { fps: 0, avgMs: 0, p95: 0, count: 0 });
  assert.deepEqual(Logic.computePerfStats(null), { fps: 0, avgMs: 0, p95: 0, count: 0 });
});

test('shouldDowngradeQuality: dispara solo con >=120 frames y media >33 ms', () => {
  assert.equal(Logic.shouldDowngradeQuality(new Array(119).fill(45)), false);
  assert.equal(Logic.shouldDowngradeQuality(new Array(120).fill(33)), false);
  assert.equal(Logic.shouldDowngradeQuality(new Array(120).fill(34)), true);
});

/* ---------- Li Wei (Task 1): héroe monje + especial Palma de Qi ----------
   Los módulos ES del juego importan 'three' (devDependency exacta 0.160.0,
   la misma versión fijada en el import map del CDN). `window` se aliasa a
   globalThis para replicar el navegador (window.Logic, eventos combat:hit). */

globalThis.window = globalThis;
const THREE = await import('three');
const { HEROES } = await import('../js/heroes.js');
const { Combat } = await import('../js/combat.js');
const { Enemies } = await import('../js/enemies.js');
const { VFX } = await import('../js/vfx.js');

function liweiHero() {
  return HEROES.find((h) => h.id === 'liwei');
}

/** Jugador mínimo compatible con Combat.trySpecial (sin escena real). */
function mockPlayer(hero, opts = {}) {
  const group = new THREE.Group();
  group.rotation.y = opts.facing || 0;
  return {
    hero,
    group,
    alive: true,
    specialCooldownUntil: 0,
    arenaRadius: opts.arenaRadius != null ? opts.arenaRadius : 38,
    damageMult: 1,
  };
}

/** Enemigo mínimo compatible con Combat (interfaz Enemy de enemies.js). */
function mockEnemy(x, z, hp = 100) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  return {
    group,
    hp,
    maxHp: hp,
    alive: true,
    type: 'ronin',
    attackCooldownUntil: 0,
    windupUntil: 0,
    pendingDamage: 0,
    stunnedUntil: 0,
    takeDamage(n) {
      this.hp = Math.max(0, this.hp - Math.max(0, Number(n) || 0));
      if (this.hp <= 0) {
        this.alive = false;
        this.group.visible = false;
      }
    },
  };
}

test('Li Wei hero exists with correct structure', () => {
  const liwei = liweiHero();
  assert.ok(liwei, 'liwei debe existir en HEROES');
  assert.equal(liwei.name, 'Li Wei');
  assert.equal(liwei.theme, 'Artes Marciales');
  assert.equal(liwei.weapon, 'Báculo');
  for (const key of ['hp', 'speed', 'damage', 'range', 'comboWindow', 'fuerza', 'velocidad', 'defensa']) {
    assert.equal(typeof liwei.stats[key], 'number', `stats.${key} debe ser numérico`);
    assert.ok(Number.isFinite(liwei.stats[key]), `stats.${key} finito`);
  }
  assert.equal(liwei.special.name, 'Palma de Qi');
  assert.equal(typeof liwei.special.cooldown, 'number');
  assert.match(liwei.special.desc, /empuje/i);
  assert.equal(typeof liwei.builder, 'function');
});

test('Li Wei builder returns valid THREE.Group with shadows', () => {
  const group = liweiHero().builder();
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, 'hero:liwei');
  let meshes = 0;
  group.traverse((n) => {
    if (n.isMesh) {
      meshes += 1;
      assert.equal(n.castShadow, true, 'castShadow en todas las mallas');
      assert.equal(n.receiveShadow, true, 'receiveShadow en todas las mallas');
    }
  });
  assert.ok(meshes > 0, 'el builder debe producir mallas');
});

test('Li Wei builder respeta el presupuesto de 25k triángulos', () => {
  const group = liweiHero().builder();
  let tris = 0;
  group.traverse((n) => {
    if (n.isMesh && n.geometry) {
      const g = n.geometry;
      tris += g.index ? g.index.count / 3 : ((g.getAttribute('position') || {}).count || 0) / 3;
    }
  });
  assert.ok(tris > 0 && tris <= 25000, `triángulos=${tris} debe estar en (0, 25000]`);
});

test('Palma de Qi: cono frontal — 25 daño, empuje 6 m, stun 0.8 s, cooldown 9 s', () => {
  const player = mockPlayer(liweiHero());
  const enemy = mockEnemy(0, 3); // 3 m al frente (+Z con yaw 0)
  const ok = Combat.trySpecial(player, [enemy], 10);
  assert.equal(ok, true);
  assert.equal(enemy.hp, 75, '25 de daño');
  assert.ok(Math.abs(enemy.group.position.z - 9) < 1e-6, 'empujado 6 m (3 → 9)');
  assert.equal(enemy.stunnedUntil, 10.8, 'stun de 0.8 s');
  assert.equal(player.specialCooldownUntil, 19, 'cooldown de 9 s');
});

test('Palma de Qi: respeta el cono de 120° (±60°) y no golpea la retaguardia', () => {
  const at = (deg, dist) => {
    const a = (deg * Math.PI) / 180;
    return mockEnemy(Math.sin(a) * dist, Math.cos(a) * dist);
  };
  const inside = [at(0, 3), at(55, 3), at(-55, 3)];
  const outside = [at(70, 3), at(-70, 3), at(180, 2)];
  const player = mockPlayer(liweiHero());
  Combat.trySpecial(player, [...inside, ...outside], 0);
  for (const e of inside) assert.equal(e.hp, 75, 'dentro del cono recibe 25');
  for (const e of outside) assert.equal(e.hp, 100, 'fuera del cono queda intacto');
});

test('Palma de Qi: alcance máximo 4 m', () => {
  const player = mockPlayer(liweiHero());
  const near = mockEnemy(0, 3.9);
  const far = mockEnemy(0, 4.1);
  Combat.trySpecial(player, [near, far], 0);
  assert.equal(near.hp, 75, 'a 3.9 m alcanza');
  assert.equal(far.hp, 100, 'a 4.1 m no alcanza');
});

test('Palma de Qi: empuje limitado al borde de la arena', () => {
  const player = mockPlayer(liweiHero(), { arenaRadius: 6 });
  const enemy = mockEnemy(0, 3.5); // dentro del cono (≤ 4 m)
  Combat.trySpecial(player, [enemy], 0);
  // 3.5 + 6 = 9.5 → clamp a arenaRadius - 0.7 = 5.3 (mismo criterio que Goro)
  assert.ok(Math.abs(enemy.group.position.z - 5.3) < 1e-6, `z=${enemy.group.position.z}`);
});

test('Palma de Qi: cooldown y jugador muerto bloquean el especial', () => {
  const player = mockPlayer(liweiHero());
  const e1 = mockEnemy(0, 3);
  assert.equal(Combat.trySpecial(player, [e1], 10), true);
  const e2 = mockEnemy(0, 3);
  assert.equal(Combat.trySpecial(player, [e2], 15), false, 'en cooldown no ejecuta');
  assert.equal(e2.hp, 100);
  assert.equal(Combat.trySpecial(player, [e2], 19), true, 'listo tras 9 s');
  assert.equal(e2.hp, 75);
  const dead = mockPlayer(liweiHero());
  dead.alive = false;
  assert.equal(Combat.trySpecial(dead, [mockEnemy(0, 3)], 30), false);
});

test('Palma de Qi: cancela el windup enemigo y retrasa su próximo ataque', () => {
  const player = mockPlayer(liweiHero());
  const enemy = mockEnemy(0, 2);
  enemy.windupUntil = 5;
  enemy.pendingDamage = 12;
  enemy.attackCooldownUntil = 0;
  Combat.trySpecial(player, [enemy], 4);
  assert.equal(enemy.windupUntil, 0, 'windup cancelado');
  assert.equal(enemy.pendingDamage, 0, 'daño pendiente anulado');
  assert.ok(enemy.attackCooldownUntil >= 4.8, 'no puede atacar durante el stun');
});

test('Palma de Qi: el daño escala con damageMult del jugador', () => {
  const player = mockPlayer(liweiHero());
  player.damageMult = 2;
  const enemy = mockEnemy(0, 3);
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 50, '25 × 2 = 50');
});

test('Enemies: el stun de qi enraíza al enemigo 0.8 s y luego reanuda la IA', () => {
  const scene = new THREE.Scene();
  const map = { spawnPoints: [new THREE.Vector3(6, 0, 6)], radius: 38 };
  const enemy = Enemies.spawn('bandido', 1, map, scene);
  enemy.group.position.set(0, 0, 3); // dentro del cono (≤ 4 m)
  const player = mockPlayer(liweiHero());
  Combat.trySpecial(player, [enemy], 2);
  assert.equal(enemy.stunnedUntil, 2.8);
  const z0 = enemy.group.position.z; // tras el empuje: 9
  // Durante el stun no persigue ni entra en windup
  enemy.update(0.05, { x: 0, z: 0 }, 2.4, player);
  assert.equal(enemy.group.position.z, z0, 'enraizado durante el stun');
  assert.equal(enemy.windupUntil, 0);
  // Expirado el stun, vuelve a perseguir al jugador
  enemy.update(0.05, { x: 0, z: 0 }, 3.0, player);
  assert.ok(enemy.group.position.z < z0, 'reanuda la persecución tras el stun');
});

test('VFX.qiPush: onda en cono que expande, se desvanece y se retira', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.qiPush({ x: 1, z: 2 }, 0.7);
  assert.equal(added.length, 1, 'añade una onda a la escena');
  const wave = added[0];
  assert.ok(wave.isMesh);
  assert.equal(wave.rotation.y, 0.7, 'orientada al frente del jugador');
  assert.equal(wave.position.x, 1);
  assert.equal(wave.position.z, 2);
  const s0 = wave.scale.x;
  const o0 = wave.material.opacity;
  VFX.update(0.1, 1);
  assert.ok(wave.scale.x > s0, 'la onda expande');
  assert.ok(wave.material.opacity < o0, 'la onda se desvanece');
  VFX.update(1, 2); // vida superada
  assert.equal(added.length, 0, 'retirada de la escena al expirar');
  VFX.clearTransient();
});

test('Regresión: Tajo Giratorio de Goro sigue siendo 360° con empuje 2.5 m', () => {
  const goro = HEROES.find((h) => h.id === 'goro');
  const player = mockPlayer(goro);
  const behind = mockEnemy(0, -2);
  const front = mockEnemy(0, 2);
  Combat.trySpecial(player, [behind, front], 0);
  assert.equal(behind.hp, 50, '50 de daño también detrás');
  assert.equal(front.hp, 50);
  assert.ok(Math.abs(behind.group.position.z - -4.5) < 1e-6, 'empuje radial 2.5 m');
  assert.ok(Math.abs(front.group.position.z - 4.5) < 1e-6);
  assert.equal(behind.stunnedUntil, 0, 'Goro no aturde');
});

test('Regresión: Desenvaine Relámpago de Akane sigue siendo línea de 8 m', () => {
  const akane = HEROES.find((h) => h.id === 'akane');
  const player = mockPlayer(akane);
  const inLine = mockEnemy(0.5, 7);
  const side = mockEnemy(3, 3);
  const far = mockEnemy(0, 9);
  Combat.trySpecial(player, [inLine, side, far], 0);
  assert.equal(inLine.hp, 40, '60 de daño en la línea');
  assert.equal(side.hp, 100, 'fuera del grosor de línea');
  assert.equal(far.hp, 100, 'más allá de 8 m');
});

/* ---------- Mei (Task 2): wushu + espadas de mariposa duales ----------
   Nota: el brief nombraba los pivotes 'weaponL'/'weaponR' en el builder pero
   su test contaba nodos llamados 'weapon'; se verifica la intención real
   (dos pivotes de arma, izquierdo y derecho) con los nombres del builder. */

function meiHero() {
  return HEROES.find((h) => h.id === 'mei');
}

test('Mei hero exists with correct structure', () => {
  const mei = meiHero();
  assert.ok(mei, 'mei debe existir en HEROES');
  assert.equal(mei.name, 'Mei');
  assert.equal(mei.theme, 'Artes Marciales');
  assert.equal(mei.weapon, 'Espadas de mariposa');
  assert.equal(mei.epithet, 'La Bailarina del Viento');
  assert.equal(mei.kanji, '舞');
  for (const key of ['hp', 'speed', 'damage', 'range', 'comboWindow', 'fuerza', 'velocidad', 'defensa']) {
    assert.equal(typeof mei.stats[key], 'number', `stats.${key} debe ser numérico`);
    assert.ok(Number.isFinite(mei.stats[key]), `stats.${key} finito`);
  }
  assert.deepEqual(mei.stats, { hp: 90, speed: 7.2, damage: 14, range: 2.2, comboWindow: 0.48, fuerza: 55, velocidad: 98, defensa: 45 });
  assert.equal(mei.special.name, 'Salto del Fénix');
  assert.equal(mei.special.cooldown, 10);
  assert.match(mei.special.desc, /3 golpes aéreos en 1\.8 s/);
  assert.equal(typeof mei.builder, 'function');
});

test('Mei builder returns valid THREE.Group with dual weapons', () => {
  const group = meiHero().builder();
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, 'hero:mei');
  // Dos pivotes de arma (izquierdo + derecho), cada uno con su longitud.
  const weaponL = group.getObjectByName('weaponL');
  const weaponR = group.getObjectByName('weaponR');
  assert.ok(weaponL, 'pivote weaponL presente');
  assert.ok(weaponR, 'pivote weaponR presente');
  assert.equal(weaponL.userData.weaponLength, 0.65);
  assert.equal(weaponR.userData.weaponLength, 0.65);
  let meshes = 0;
  group.traverse((n) => {
    if (n.isMesh) {
      meshes += 1;
      assert.equal(n.castShadow, true, 'castShadow en todas las mallas');
      assert.equal(n.receiveShadow, true, 'receiveShadow en todas las mallas');
    }
  });
  assert.ok(meshes > 0, 'el builder debe producir mallas');
});

test('Mei builder respeta el presupuesto de 25k triángulos', () => {
  const group = meiHero().builder();
  let tris = 0;
  group.traverse((n) => {
    if (n.isMesh && n.geometry) {
      const g = n.geometry;
      tris += g.index ? g.index.count / 3 : ((g.getAttribute('position') || {}).count || 0) / 3;
    }
  });
  assert.ok(tris > 0 && tris <= 25000, `triángulos=${tris} debe estar en (0, 25000]`);
});

/* ---------- Salto del Fénix (Task 2): especial aéreo de Mei ----------
   3 ticks secuenciales de 18 daño (54 total) en 1.8 s, radio 3 m (360°),
   knockup radial leve por tick, arco de salto del jugador e i-frames 1.8 s.
   Los ticks los aplica Combat.tickSpecials(player, enemies, now) por frame. */

test('Salto del Fénix: 3 golpes aéreos de 18 daño en 1.8 s, radio 3 m (360°)', () => {
  const player = mockPlayer(meiHero());
  const front = mockEnemy(0, 1.5);
  const behind = mockEnemy(0, -1.5);
  const far = mockEnemy(0, 3.5);
  const ok = Combat.trySpecial(player, [front, behind, far], 10);
  assert.equal(ok, true);
  assert.equal(player.specialCooldownUntil, 20, 'cooldown de 10 s');
  assert.equal(front.hp, 100, 'sin daño instantáneo: los golpes son secuenciales');
  // Tick 1 en t+0.3, tick 2 en t+0.9, tick 3 en t+1.5 (offsets del especial)
  Combat.tickSpecials(player, [front, behind, far], 10.2);
  assert.equal(front.hp, 100, 'aún no hay golpe (0.2 < 0.3)');
  Combat.tickSpecials(player, [front, behind, far], 10.35);
  assert.equal(front.hp, 82, 'golpe 1: 18 de daño');
  Combat.tickSpecials(player, [front, behind, far], 10.95);
  assert.equal(front.hp, 64, 'golpe 2: 18 de daño');
  Combat.tickSpecials(player, [front, behind, far], 11.55);
  assert.equal(front.hp, 46, 'golpe 3: 54 de daño total');
  assert.equal(behind.hp, 46, 'el radio es 360°: también golpea detrás');
  assert.equal(far.hp, 100, 'a 3.5 m queda fuera del radio de 3 m');
  // Tras 1.8 s el especial termina: ni más daño ni estado residual
  Combat.tickSpecials(player, [front, behind, far], 11.85);
  assert.equal(front.hp, 46, 'no hay golpes extra tras 1.8 s');
  assert.equal(player.meiSpecial, null, 'estado del especial limpiado');
});

test('Salto del Fénix: knockup radial leve (0.5 m por golpe) con clamp de arena', () => {
  const player = mockPlayer(meiHero());
  const enemy = mockEnemy(0, 1.5);
  Combat.trySpecial(player, [enemy], 0);
  Combat.tickSpecials(player, [enemy], 0.35);
  assert.ok(Math.abs(enemy.group.position.z - 2.0) < 1e-6, 'tras el golpe 1: 1.5 → 2.0');
  Combat.tickSpecials(player, [enemy], 0.95);
  assert.ok(Math.abs(enemy.group.position.z - 2.5) < 1e-6, 'tras el golpe 2: 2.0 → 2.5');
  Combat.tickSpecials(player, [enemy], 1.55);
  assert.ok(Math.abs(enemy.group.position.z - 3.0) < 1e-6, 'tras el golpe 3: 2.5 → 3.0');
  assert.equal(enemy.stunnedUntil, 0, 'knockup, no stun: no modifica stunnedUntil');
  // Clamp al borde de la arena (mismo criterio que Goro/Li Wei: radius - 0.7)
  const edge = mockPlayer(meiHero(), { arenaRadius: 6 });
  edge.group.position.set(0, 0, 3);
  const nearWall = mockEnemy(0, 5.0); // a 2 m del jugador, dentro del radio
  Combat.trySpecial(edge, [nearWall], 0);
  Combat.tickSpecials(edge, [nearWall], 0.35);
  assert.ok(Math.abs(nearWall.group.position.z - 5.3) < 1e-6, 'empuje limitado a 5.3');
  Combat.tickSpecials(edge, [nearWall], 1.55);
  assert.ok(Math.abs(nearWall.group.position.z - 5.3) < 1e-6, 'sigue limitado tras los 3 golpes');
  assert.equal(nearWall.hp, 46, 'los 3 golpes alcanzan aunque el empuje se clampe');
});

test('Salto del Fénix: arco de salto del jugador y retorno al suelo a 1.8 s', () => {
  const player = mockPlayer(meiHero());
  Combat.trySpecial(player, [], 0);
  Combat.tickSpecials(player, [], 0);
  assert.equal(player.group.position.y, 0, 'despega desde el suelo');
  Combat.tickSpecials(player, [], 0.45);
  assert.ok(player.group.position.y > 0.5, 'elevado durante el especial');
  Combat.tickSpecials(player, [], 0.9);
  assert.ok(Math.abs(player.group.position.y - Combat.MEI_JUMP_HEIGHT) < 1e-6, 'ápice del salto a mitad (0.9 s)');
  Combat.tickSpecials(player, [], 1.79);
  assert.ok(player.group.position.y > 0, 'sigue en el aire hasta el final');
  Combat.tickSpecials(player, [], 1.8);
  assert.equal(player.group.position.y, 0, 'aterriza exactamente a 1.8 s');
  assert.equal(player.meiSpecial, null);
});

test('Salto del Fénix: invulnerabilidad de 1.8 s (invulnerableUntil del jugador)', () => {
  const player = mockPlayer(meiHero());
  player.time = 10; // reloj interno de player.js (avanza con el mismo dt que playTime)
  Combat.trySpecial(player, [], 10);
  assert.equal(player.invulnerableUntil, 11.8, 'i-frames hasta t + 1.8');
  // No recorta una invulnerabilidad previa más larga (p. ej. dash encadenado)
  const player2 = mockPlayer(meiHero());
  player2.time = 10;
  player2.invulnerableUntil = 12.5;
  Combat.trySpecial(player2, [], 10);
  assert.equal(player2.invulnerableUntil, 12.5, 'conserva la invulnerabilidad más larga');
});

test('Salto del Fénix: integración con createPlayer — isInvulnerable() bloquea el daño', async () => {
  const { createPlayer } = await import('../js/player.js');
  const scene = new THREE.Scene();
  const p = createPlayer('mei', scene, { radius: 38 });
  p.time = 5;
  assert.equal(p.isInvulnerable(), false, 'vulnerable antes del especial');
  Combat.trySpecial(p, [], 5);
  assert.equal(p.isInvulnerable(), true, 'inmune durante el salto');
  p.time = 6.7;
  assert.equal(p.isInvulnerable(), true, 'sigue inmune a 1.7 s');
  p.time = 6.81;
  assert.equal(p.isInvulnerable(), false, 'vulnerable de nuevo tras 1.8 s');
  p.dispose();
});

test('Salto del Fénix: cooldown y jugador muerto bloquean el especial', () => {
  const player = mockPlayer(meiHero());
  const e1 = mockEnemy(0, 1.5);
  assert.equal(Combat.trySpecial(player, [e1], 10), true);
  const e2 = mockEnemy(0, 1.5);
  assert.equal(Combat.trySpecial(player, [e2], 15), false, 'en cooldown no ejecuta');
  Combat.tickSpecials(player, [e2], 15.5);
  assert.equal(e2.hp, 100, 'sin ticks de un especial no iniciado');
  assert.equal(Combat.trySpecial(player, [e2], 20), true, 'listo tras 10 s');
  Combat.tickSpecials(player, [e2], 20.35);
  assert.equal(e2.hp, 82);
  const dead = mockPlayer(meiHero());
  dead.alive = false;
  assert.equal(Combat.trySpecial(dead, [mockEnemy(0, 1.5)], 30), false);
});

test('Salto del Fénix: el daño escala con damageMult del jugador', () => {
  const player = mockPlayer(meiHero());
  player.damageMult = 2;
  const enemy = mockEnemy(0, 1.5, 200);
  Combat.trySpecial(player, [enemy], 0);
  Combat.tickSpecials(player, [enemy], 0.35);
  Combat.tickSpecials(player, [enemy], 0.95);
  Combat.tickSpecials(player, [enemy], 1.55);
  assert.equal(enemy.hp, 92, '18 × 2 × 3 = 108 de daño');
});

test('Salto del Fénix: tickSpecials es inocuo sin especial activo o sin jugador', () => {
  const player = mockPlayer(meiHero());
  const enemy = mockEnemy(0, 1.5);
  assert.doesNotThrow(() => Combat.tickSpecials(player, [enemy], 5));
  assert.equal(enemy.hp, 100);
  assert.equal(player.group.position.y, 0);
  assert.doesNotThrow(() => Combat.tickSpecials(null, [enemy], 5));
  // Un especial de otro héroe no deja estado de Mei ni eleva al jugador
  const goro = mockPlayer(HEROES.find((h) => h.id === 'goro'));
  Combat.trySpecial(goro, [enemy], 0);
  assert.ok(!goro.meiSpecial, 'Goro no deja estado de especial de Mei');
  Combat.tickSpecials(goro, [enemy], 0.5);
  assert.equal(goro.group.position.y, 0);
});

test('VFX.phoenixKicks: 3 arcos giratorios que expanden, se desvanecen y se retiran', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.phoenixKicks({ x: 1, z: 2 }, 0.7);
  assert.equal(added.length, 3, 'añade un arco por cada golpe aéreo');
  for (const ring of added) {
    assert.ok(ring.isMesh);
    assert.equal(ring.position.x, 1);
    assert.equal(ring.position.z, 2);
    assert.equal(ring.visible, false, 'ocultos hasta su instante de golpe');
  }
  assert.equal(added[0].rotation.y, 0.7, 'orientados al frente del jugador');
  VFX.update(0.35, 1); // primer arco activo (delay 0.3)
  assert.equal(added[0].visible, true, 'el primer arco aparece con el golpe 1');
  assert.ok(added[0].scale.x > 0.4, 'el arco expande');
  assert.ok(added[0].material.opacity > 0, 'visible con opacidad');
  assert.equal(added[1].visible, false, 'el segundo arco aún espera');
  const rot0 = added[0].rotation.y;
  VFX.update(0.1, 1.1);
  assert.ok(added[0].rotation.y !== rot0, 'el arco gira (puntapié giratorio)');
  VFX.update(2, 3); // vida superada para los tres
  assert.equal(added.length, 0, 'retirados de la escena al expirar');
  VFX.clearTransient();
});

/* ---------- Shen (Task 3): cultivador + espada de qi + Ráfaga de Qi ----------
   Adaptaciones del brief (mismo criterio que la nota de Mei en Task 2):
   - El test del brief pedía castShadow/receiveShadow en TODAS las mallas,
     pero el builder deja la hoja/punta emisivas sin sombra a propósito
     (energía pura). Se verifica la intención real del builder.
   - El snippet de combate del brief era una sola línea; el especial
     (verbatim) son 3 proyectiles en abanico de 30°. Cada rayo usa el cono
     estrecho del plan (dot > 0.98 ≈ ±11.5°) y atraviesa enemigos: 38 daño
     por proyectil impactado.
   - enemy.takeDamage(38, player, knockback) no existe en enemies.js (sólo
     takeDamage(n)): se usa la API de daño de Combat, sin knockback ni stun.
   - Los proyectiles son SOLO visuales (opción A del plan): el daño es
     instantáneo en trySpecial; VFX.qiBarrage sigue el patrón qiPush/
     phoenixKicks (geometría compartida + limpieza en clearTransient). */

function shenHero() {
  return HEROES.find((h) => h.id === 'shen');
}

test('Shen hero exists with correct structure and ranged special', () => {
  const shen = shenHero();
  assert.ok(shen, 'shen debe existir en HEROES');
  assert.equal(shen.name, 'Shen');
  assert.equal(shen.theme, 'Cultivador');
  assert.equal(shen.weapon, 'Espada de qi');
  assert.equal(shen.epithet, 'El Espadachín Ascendido');
  assert.equal(shen.kanji, '剑');
  for (const key of ['hp', 'speed', 'damage', 'range', 'comboWindow', 'fuerza', 'velocidad', 'defensa']) {
    assert.equal(typeof shen.stats[key], 'number', `stats.${key} debe ser numérico`);
    assert.ok(Number.isFinite(shen.stats[key]), `stats.${key} finito`);
  }
  assert.deepEqual(shen.stats, { hp: 95, speed: 5.5, damage: 22, range: 14, comboWindow: 0.65, fuerza: 65, velocidad: 60, defensa: 50 });
  assert.equal(shen.special.name, 'Ráfaga de Qi');
  assert.equal(shen.special.cooldown, 11);
  assert.match(shen.special.desc, /3 proyectiles de qi en abanico 30°/);
  assert.match(shen.special.desc, /38 daño cada uno/);
  assert.equal(typeof shen.builder, 'function');
});

test('Shen builder returns valid THREE.Group with floating qi sword', () => {
  const group = shenHero().builder();
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, 'hero:shen');
  const weapon = group.getObjectByName('weapon');
  assert.ok(weapon, 'pivote de arma flotante presente');
  assert.equal(weapon.userData.weaponLength, 1.1);
  assert.ok(weapon.position.x > 0.3, 'flota separada de la mano derecha');
  // Espada 100% procedural: hoja + punta + guarda + empuñadura, sin GLB.
  assert.equal(weapon.children.length, 4, '4 partes procedurales, sin katana fallback');
  const blade = weapon.children.find((n) => n.isMesh && n.material.emissive && n.material.emissive.getHex() === 0x4ecdc4);
  assert.ok(blade, 'hoja emisiva cian (#4ecdc4)');
  assert.ok(blade.material.emissiveIntensity > 0, 'emissiveIntensity activa');
  assert.equal(blade.material.transparent, true, 'hoja translúcida de energía');
  let meshes = 0;
  let glowing = 0;
  group.traverse((n) => {
    if (!n.isMesh) return;
    meshes += 1;
    const emissive = n.material.emissive && n.material.emissive.getHex() !== 0x000000;
    if (emissive) {
      glowing += 1;
      assert.equal(n.castShadow, false, 'la energía de qi no proyecta sombra');
      assert.equal(n.receiveShadow, false);
    } else {
      assert.equal(n.castShadow, true, 'castShadow en el resto de mallas');
      assert.equal(n.receiveShadow, true, 'receiveShadow en el resto de mallas');
    }
  });
  assert.ok(meshes > 0, 'el builder debe producir mallas');
  assert.ok(glowing >= 2, 'hoja y punta emisivas');
});

test('Shen builder respeta el presupuesto de 25k triángulos', () => {
  const group = shenHero().builder();
  let tris = 0;
  group.traverse((n) => {
    if (n.isMesh && n.geometry) {
      const g = n.geometry;
      tris += g.index ? g.index.count / 3 : ((g.getAttribute('position') || {}).count || 0) / 3;
    }
  });
  assert.ok(tris > 0 && tris <= 25000, `triángulos=${tris} debe estar en (0, 25000]`);
});

test('Ráfaga de Qi: 38 daño instantáneo, sin knockback ni stun, cooldown 11 s', () => {
  const player = mockPlayer(shenHero());
  const enemy = mockEnemy(0, 6);
  const ok = Combat.trySpecial(player, [enemy], 10);
  assert.equal(ok, true);
  assert.equal(enemy.hp, 62, '38 de daño del proyectil central');
  assert.equal(enemy.group.position.z, 6, 'sin knockback: la posición no cambia');
  assert.equal(enemy.stunnedUntil, 0, 'sin stun');
  assert.equal(player.specialCooldownUntil, 21, 'cooldown de 11 s');
});

test('Ráfaga de Qi: abanico de 30° con rayos en -15°/0°/+15°', () => {
  const at = (deg, dist) => {
    const a = (deg * Math.PI) / 180;
    return mockEnemy(Math.sin(a) * dist, Math.cos(a) * dist);
  };
  const player = mockPlayer(shenHero());
  const center = at(0, 8);
  const left = at(-14, 8);    // a 1° del rayo -15°: impactado por él
  const right = at(14, 8);    // a 1° del rayo +15°: impactado por él
  const outsideL = at(-27, 8); // a 12° del rayo -15°: fuera del cono estrecho
  const outsideR = at(27, 8);
  const behind = at(180, 3);
  Combat.trySpecial(player, [center, left, right, outsideL, outsideR, behind], 0);
  assert.equal(center.hp, 62, 'centro: 1 proyectil = 38');
  assert.equal(left.hp, 62, 'rayo izquierdo alcanza');
  assert.equal(right.hp, 62, 'rayo derecho alcanza');
  assert.equal(outsideL.hp, 100, 'fuera del abanico queda intacto');
  assert.equal(outsideR.hp, 100);
  assert.equal(behind.hp, 100, 'no golpea la retaguardia');
});

test('Ráfaga de Qi: 38 daño CADA proyectil — zona de solape recibe 2 impactos (76)', () => {
  const player = mockPlayer(shenHero());
  const a = (7.5 * Math.PI) / 180;
  const enemy = mockEnemy(Math.sin(a) * 6, Math.cos(a) * 6, 200);
  Combat.trySpecial(player, [enemy], 0);
  // A 7.5° del rayo central y 7.5° del rayo +15°: ambos conos (±11.5°) lo alcanzan.
  assert.equal(enemy.hp, 124, '2 proyectiles × 38 = 76 de daño');
});

test('Ráfaga de Qi: atraviesa enemigos — golpea a todos en la línea', () => {
  const player = mockPlayer(shenHero());
  const near = mockEnemy(0, 3);
  const mid = mockEnemy(0, 7);
  const far = mockEnemy(0, 12);
  Combat.trySpecial(player, [near, mid, far], 0);
  assert.equal(near.hp, 62, 'el proyectil no se detiene en el primero');
  assert.equal(mid.hp, 62);
  assert.equal(far.hp, 62);
});

test('Ráfaga de Qi: alcance máximo 14 m', () => {
  const player = mockPlayer(shenHero());
  const near = mockEnemy(0, 13.9);
  const far = mockEnemy(0, 14.1);
  Combat.trySpecial(player, [near, far], 0);
  assert.equal(near.hp, 62, 'a 13.9 m alcanza');
  assert.equal(far.hp, 100, 'a 14.1 m no alcanza');
});

test('Ráfaga de Qi: el daño escala con damageMult del jugador', () => {
  const player = mockPlayer(shenHero());
  player.damageMult = 2;
  const enemy = mockEnemy(0, 6, 200);
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 124, '38 × 2 = 76');
});

test('Ráfaga de Qi: cooldown y jugador muerto bloquean el especial', () => {
  const player = mockPlayer(shenHero());
  const e1 = mockEnemy(0, 6);
  assert.equal(Combat.trySpecial(player, [e1], 10), true);
  const e2 = mockEnemy(0, 6);
  assert.equal(Combat.trySpecial(player, [e2], 15), false, 'en cooldown no ejecuta');
  assert.equal(e2.hp, 100);
  assert.equal(Combat.trySpecial(player, [e2], 21), true, 'listo tras 11 s');
  assert.equal(e2.hp, 62);
  const dead = mockPlayer(shenHero());
  dead.alive = false;
  assert.equal(Combat.trySpecial(dead, [mockEnemy(0, 6)], 30), false);
});

test('Ráfaga de Qi: no deja estado de Mei y tickSpecials es inocuo', () => {
  const player = mockPlayer(shenHero());
  const enemy = mockEnemy(0, 6);
  Combat.trySpecial(player, [enemy], 0);
  assert.ok(!player.meiSpecial, 'Shen no deja estado de especial de Mei');
  assert.doesNotThrow(() => Combat.tickSpecials(player, [enemy], 0.5));
  assert.equal(enemy.hp, 62, 'sin daño temporizado extra');
  assert.equal(player.group.position.y, 0, 'Shen no salta');
});

test('Ráfaga de Qi: integración con Enemies.spawn — daño real vía takeDamage(n)', () => {
  const scene = new THREE.Scene();
  const map = { spawnPoints: [new THREE.Vector3(6, 0, 6)], radius: 38 };
  const enemy = Enemies.spawn('brute', 1, map, scene); // 220 hp en oleada 1
  const hp0 = enemy.hp;
  enemy.group.position.set(0, 0, 6);
  const player = mockPlayer(shenHero());
  Combat.trySpecial(player, [enemy], 2);
  assert.equal(enemy.hp, hp0 - 38, '38 de daño sobre el enemigo real');
  assert.equal(enemy.group.position.z, 6, 'sin knockback');
  assert.equal(enemy.stunnedUntil, 0, 'sin stun');
});

test('Ráfaga de Qi: los proyectiles son SOLO visuales — viajar no añade daño', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  const player = mockPlayer(shenHero());
  const enemy = mockEnemy(0, 6);
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 62, 'daño instantáneo en trySpecial');
  VFX.qiBarrage(player.group.position, player.group.rotation.y);
  VFX.update(0.3, 0.3); // el proyectil "pasa" por el enemigo
  assert.equal(enemy.hp, 62, 'el viaje visual no aplica daño');
  VFX.update(1, 1.3);
  VFX.clearTransient();
});

test('Shen ataque básico: alcance de 14 m desde stats (héroe a distancia)', () => {
  const player = mockPlayer(shenHero());
  const inRange = mockEnemy(0, 10);
  const outOfRange = mockEnemy(0, 15);
  const res = Combat.tryAttack(player, [inRange, outOfRange], 0);
  assert.equal(res.hits.length, 1, 'sólo el enemigo a 10 m');
  assert.equal(inRange.hp, 78, '22 de daño base (combo 1)');
  assert.equal(outOfRange.hp, 100, 'más allá de 14 m no alcanza');
});

test('VFX.qiBarrage: 3 proyectiles visuales en abanico de 30° que avanzan, se desvanecen y se retiran', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.qiBarrage({ x: 1, z: 2 }, 0.7);
  assert.equal(added.length, 3, 'un proyectil por rayo');
  const fan = (30 * Math.PI) / 180;
  assert.ok(Math.abs(added[0].rotation.y - (0.7 - fan / 2)) < 1e-9, 'rayo -15°');
  assert.ok(Math.abs(added[1].rotation.y - 0.7) < 1e-9, 'rayo central');
  assert.ok(Math.abs(added[2].rotation.y - (0.7 + fan / 2)) < 1e-9, 'rayo +15°');
  for (const g of added) {
    assert.ok(g.isGroup);
    assert.equal(g.position.x, 1);
    assert.equal(g.position.z, 2);
    assert.ok(g.position.y > 1, 'sale a la altura del pecho');
  }
  const center = added[1];
  const core = center.children.find((c) => c.isMesh);
  assert.ok(core, 'núcleo del proyectil');
  const o0 = core.material.opacity;
  VFX.update(0.1, 1);
  // Avance a 25 m/s durante 0.1 s = 2.5 m en la dirección del rayo central.
  const dx = center.position.x - 1;
  const dz = center.position.z - 2;
  assert.ok(Math.abs(Math.hypot(dx, dz) - 2.5) < 1e-6, 'el proyectil viaja hacia delante');
  assert.ok(Math.abs(dx - Math.sin(0.7) * 2.5) < 1e-6, 'dirección = frente del jugador');
  assert.ok(core.material.opacity < o0, 'se desvanece');
  VFX.update(1, 2); // vida superada
  assert.equal(added.length, 0, 'retirados de la escena al expirar');
  VFX.clearTransient();
});

test('VFX.qiBarrage: clearTransient retira proyectiles vivos (fin de partida)', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.qiBarrage({ x: 0, z: 0 }, 0);
  assert.equal(added.length, 3);
  VFX.clearTransient();
  assert.equal(added.length, 0, 'limpieza al salir de partida');
  assert.doesNotThrow(() => VFX.update(0.1, 1), 'update inocuo tras la limpieza');
});

/* ---------- Yan (Task 4): alquimista + talismanes de fuego + Infierno Prohibido ----------
   Adaptaciones del brief (mismo criterio que las notas de Mei/Shen en Tasks 2-3):
   - El test del brief pedía castShadow/receiveShadow en TODAS las mallas,
     pero el builder deja los sellos de fuego emisivos sin sombra a propósito
     (energía pura, como la espada de qi de Shen). El papel de los talismanes
     orbitales (emissiveIntensity 0.2) sí es físico y proyecta sombra. Se
     verifica la intención real: sellos (emissiveIntensity >= 0.3) sin sombra,
     el resto con sombra.
   - enemy.takeDamage(52, player, knockback) no existe en enemies.js (sólo
     takeDamage(n)): se usa la API de daño de Combat (dealDamage) y el
     knockback es un empujón radial inmediato de 8 m con clamp de arena
     (mismo patrón que Goro/Li Wei; el 8 sale del multiplyScalar(8) del brief).
   - enemy.applyBurn?.(3) no existe: la quemadura la gestiona Combat con
     campos en el enemigo (burnUntil/burnNextTick/burnTickDamage, mismo
     patrón que el stun de Li Wei) y la ticknea tickSpecials por frame:
     3 ticks de 5 daño en t+1/t+2/t+3 (15 total = 5 dps × 3 s).
   - El VFX del brief (spawnFireBurst(scene, ...) + updateFireBursts sueltos)
     se adapta al patrón de la casa (qiPush/phoenixKicks/qiBarrage): método
     VFX.spawnFireBurst(pos), geometría de anillo compartida + materiales por
     instancia, avance en VFX.update y limpieza en clearTransient. */

function yanHero() {
  return HEROES.find((h) => h.id === 'yan');
}

test('Yan hero exists with correct structure and AoE special', () => {
  const yan = yanHero();
  assert.ok(yan, 'yan debe existir en HEROES');
  assert.equal(yan.name, 'Yan');
  assert.equal(yan.theme, 'Cultivador');
  assert.equal(yan.weapon, 'Talismanes de fuego');
  assert.equal(yan.epithet, 'La Alquimista Proscrita');
  assert.equal(yan.kanji, '炎');
  for (const key of ['hp', 'speed', 'damage', 'range', 'comboWindow', 'fuerza', 'velocidad', 'defensa']) {
    assert.equal(typeof yan.stats[key], 'number', `stats.${key} debe ser numérico`);
    assert.ok(Number.isFinite(yan.stats[key]), `stats.${key} finito`);
  }
  assert.deepEqual(yan.stats, { hp: 120, speed: 4.2, damage: 28, range: 2.5, comboWindow: 0.7, fuerza: 85, velocidad: 38, defensa: 70 });
  assert.equal(yan.special.name, 'Infierno Prohibido');
  assert.equal(yan.special.cooldown, 14);
  assert.match(yan.special.desc, /5\.5 m/);
  assert.match(yan.special.desc, /52 daño/);
  assert.match(yan.special.desc, /quemadura 3s/);
  assert.equal(typeof yan.builder, 'function');
});

test('Yan builder returns valid THREE.Group with orbiting talismans', () => {
  const group = yanHero().builder();
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, 'hero:yan');
  // 3 talismanes orbitando (papel + sello de fuego emisivo), con userData de órbita.
  const orbit = group.getObjectByName('talismans');
  assert.ok(orbit, 'grupo de talismanes orbitales presente');
  assert.equal(orbit.children.length, 3, '3 talismanes orbitando');
  orbit.children.forEach((t, i) => {
    assert.ok(t.isMesh);
    assert.equal(t.userData.radius, 0.5);
    assert.equal(t.userData.height, 1.3);
    assert.ok(Math.abs(t.userData.baseAngle - (i / 3) * Math.PI * 2) < 1e-9);
    assert.ok(Math.abs(Math.hypot(t.position.x, t.position.z) - 0.5) < 1e-6, 'en el anillo de 0.5 m');
    const seal = t.children.find((c) => c.isMesh);
    assert.ok(seal, 'sello de fuego sobre el papel');
    assert.equal(seal.material.emissive.getHex(), 0xff6b1a, 'sello emisivo naranja fuego');
    assert.ok(seal.material.emissiveIntensity > 0);
  });
  // Arma 100% procedural: talismán principal en el pivote, sin katana ni GLB.
  const weapon = group.getObjectByName('weapon');
  assert.ok(weapon, 'pivote de arma presente');
  assert.equal(weapon.userData.weaponLength, 0.5);
  assert.equal(weapon.children.length, 1, 'sólo el talismán principal, sin fallback katana');
  const mainTalisman = weapon.children[0];
  assert.ok(mainTalisman.isMesh);
  assert.equal(mainTalisman.material.color.getHex(), 0xf0e6d0, 'papel talismán');
  const bigSeal = mainTalisman.children.find((c) => c.isMesh);
  assert.ok(bigSeal, 'sello grande emisivo');
  assert.equal(bigSeal.material.emissive.getHex(), 0xffaa00, 'sello fuego brillante');
  // Sombras: sellos de fuego (energía) sin sombra; papel y cuerpo con sombra.
  let meshes = 0;
  let seals = 0;
  group.traverse((n) => {
    if (!n.isMesh) return;
    meshes += 1;
    const isSeal = n.material.emissive && n.material.emissive.getHex() !== 0x000000
      && n.material.emissiveIntensity >= 0.3;
    if (isSeal) {
      seals += 1;
      assert.equal(n.castShadow, false, 'los sellos de fuego no proyectan sombra');
      assert.equal(n.receiveShadow, false);
    } else {
      assert.equal(n.castShadow, true, 'castShadow en el resto de mallas');
      assert.equal(n.receiveShadow, true, 'receiveShadow en el resto de mallas');
    }
  });
  assert.ok(meshes > 0, 'el builder debe producir mallas');
  assert.ok(seals >= 8, 'sellos en muslos, pendientes, órbita y arma');
});

test('Yan builder respeta el presupuesto de 25k triángulos', () => {
  const group = yanHero().builder();
  let tris = 0;
  group.traverse((n) => {
    if (n.isMesh && n.geometry) {
      const g = n.geometry;
      tris += g.index ? g.index.count / 3 : ((g.getAttribute('position') || {}).count || 0) / 3;
    }
  });
  assert.ok(tris > 0 && tris <= 25000, `triángulos=${tris} debe estar en (0, 25000]`);
});

test('Infierno Prohibido: burst radial 5.5 m — 52 daño 360° + knockback 8 m, cooldown 14 s', () => {
  const player = mockPlayer(yanHero());
  const front = mockEnemy(0, 3);
  const behind = mockEnemy(0, -2);
  const near = mockEnemy(0, 5.4);
  const far = mockEnemy(0, 5.6);
  const ok = Combat.trySpecial(player, [front, behind, near, far], 10);
  assert.equal(ok, true);
  assert.equal(front.hp, 48, '52 de daño');
  assert.equal(behind.hp, 48, 'el radio es 360°: también golpea detrás');
  assert.equal(near.hp, 48, 'a 5.4 m alcanza');
  assert.equal(far.hp, 100, 'a 5.6 m no alcanza');
  assert.ok(Math.abs(front.group.position.z - 11) < 1e-6, 'empujón radial 8 m (3 → 11)');
  assert.ok(Math.abs(behind.group.position.z - -10) < 1e-6, 'empujón radial hacia atrás (-2 → -10)');
  assert.equal(front.stunnedUntil, 0, 'Yan no aturde');
  assert.equal(player.specialCooldownUntil, 24, 'cooldown de 14 s');
});

test('Infierno Prohibido: quemadura 3 s — 3 ticks de 5 daño (15 total) vía tickSpecials', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 200);
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 148, '52 de daño instantáneo del burst');
  assert.equal(enemy.burnUntil, 3, 'quemadura hasta t + 3 s');
  Combat.tickSpecials(player, [enemy], 0.5);
  assert.equal(enemy.hp, 148, 'aún no hay tick (0.5 < 1)');
  Combat.tickSpecials(player, [enemy], 1);
  assert.equal(enemy.hp, 143, 'tick 1: 5 de daño');
  Combat.tickSpecials(player, [enemy], 2);
  assert.equal(enemy.hp, 138, 'tick 2: 5 de daño');
  Combat.tickSpecials(player, [enemy], 3);
  assert.equal(enemy.hp, 133, 'tick 3: 15 de daño total por quemadura');
  Combat.tickSpecials(player, [enemy], 3.5);
  Combat.tickSpecials(player, [enemy], 5);
  assert.equal(enemy.hp, 133, 'no hay ticks tras expirar la quemadura (3 s)');
});

test('Infierno Prohibido: un frame saltado recupera los ticks pendientes de la quemadura', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 200);
  Combat.trySpecial(player, [enemy], 0);
  Combat.tickSpecials(player, [enemy], 2.5); // se saltó el tick de t+1 y t+2
  assert.equal(enemy.hp, 138, 'recupera 2 ticks (10 de daño)');
  Combat.tickSpecials(player, [enemy], 3);
  assert.equal(enemy.hp, 133, 'tick 3 aplicado una sola vez');
});

test('Infierno Prohibido: la quemadura solo se aplica a supervivientes del burst', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 52); // muere con el burst exacto
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 0);
  assert.equal(enemy.alive, false);
  assert.ok(!enemy.burnUntil, 'un enemigo muerto por el burst no queda quemándose');
  Combat.tickSpecials(player, [enemy], 1);
  Combat.tickSpecials(player, [enemy], 2);
  assert.equal(enemy.hp, 0, 'sin daño póstumo ni resurrección');
});

test('Infierno Prohibido: la quemadura se refresca al reaplicar el burst', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 300);
  Combat.trySpecial(player, [enemy], 0); // until 3, ticks en 1/2/3
  Combat.tickSpecials(player, [enemy], 1); // tick 1 → next 2
  enemy.group.position.set(0, 0, 3); // el knockback lo dejó a 11 m: vuelve al radio
  const player2 = mockPlayer(yanHero());
  Combat.trySpecial(player2, [enemy], 2); // refresca: until 5
  assert.equal(enemy.burnUntil, 5, 'la duración se refresca a t + 3');
  Combat.tickSpecials(player, [enemy], 3);
  Combat.tickSpecials(player, [enemy], 4);
  Combat.tickSpecials(player, [enemy], 5);
  assert.equal(enemy.hp, 300 - 52 - 5 - 52 - 15, 'burst×2 + 4 ticks de 5');
  Combat.tickSpecials(player, [enemy], 6);
  assert.equal(enemy.hp, 300 - 52 - 5 - 52 - 15, 'no hay ticks tras el nuevo límite');
});

test('Infierno Prohibido: el daño (burst y quemadura) escala con damageMult', () => {
  const player = mockPlayer(yanHero());
  player.damageMult = 2;
  const enemy = mockEnemy(0, 3, 300);
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 196, '52 × 2 = 104');
  Combat.tickSpecials(player, [enemy], 1);
  Combat.tickSpecials(player, [enemy], 2);
  Combat.tickSpecials(player, [enemy], 3);
  assert.equal(enemy.hp, 166, 'quemadura 5 × 2 × 3 = 30');
});

test('Infierno Prohibido: knockback limitado al borde de la arena', () => {
  const player = mockPlayer(yanHero(), { arenaRadius: 6 });
  const enemy = mockEnemy(0, 3.5); // dentro del radio (≤ 5.5 m)
  Combat.trySpecial(player, [enemy], 0);
  // 3.5 + 8 = 11.5 → clamp a arenaRadius - 0.7 = 5.3 (mismo criterio que Goro/Li Wei)
  assert.ok(Math.abs(enemy.group.position.z - 5.3) < 1e-6, `z=${enemy.group.position.z}`);
  assert.equal(enemy.hp, 48, 'el daño alcanza aunque el empuje se clampe');
});

test('Infierno Prohibido: cooldown y jugador muerto bloquean el especial', () => {
  const player = mockPlayer(yanHero());
  const e1 = mockEnemy(0, 3);
  assert.equal(Combat.trySpecial(player, [e1], 10), true);
  const e2 = mockEnemy(0, 3);
  assert.equal(Combat.trySpecial(player, [e2], 15), false, 'en cooldown no ejecuta');
  assert.equal(e2.hp, 100);
  assert.equal(Combat.trySpecial(player, [e2], 24), true, 'listo tras 14 s');
  assert.equal(e2.hp, 48);
  const dead = mockPlayer(yanHero());
  dead.alive = false;
  assert.equal(Combat.trySpecial(dead, [mockEnemy(0, 3)], 30), false);
});

test('Infierno Prohibido: no deja estado de Mei; tickSpecials inocuo sin quemadura', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3);
  Combat.trySpecial(player, [enemy], 0);
  assert.ok(!player.meiSpecial, 'Yan no deja estado de especial de Mei');
  assert.equal(player.group.position.y, 0, 'Yan no salta');
  const fresh = mockEnemy(0, 3);
  assert.doesNotThrow(() => Combat.tickSpecials(player, [fresh], 0.5));
  assert.equal(fresh.hp, 100, 'un enemigo no alcanzado no se quema');
  assert.doesNotThrow(() => Combat.tickSpecials(null, [enemy], 1));
});

test('Infierno Prohibido: la quemadura sigue tickeando tras la muerte del jugador', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 200);
  Combat.trySpecial(player, [enemy], 0);
  player.alive = false; // el fuego no depende de que la alquimista siga en pie
  Combat.tickSpecials(player, [enemy], 1);
  Combat.tickSpecials(player, [enemy], 2);
  Combat.tickSpecials(player, [enemy], 3);
  assert.equal(enemy.hp, 133, 'los 3 ticks de quemadura se aplican igual');
});

test('Infierno Prohibido: la quemadura mata por DoT — el tick final es letal', () => {
  const player = mockPlayer(yanHero());
  const enemy = mockEnemy(0, 3, 60); // 52 del burst → 8 hp; tick 1 (5) → 3; tick 2 (5) → muere
  Combat.trySpecial(player, [enemy], 0);
  assert.equal(enemy.hp, 8);
  Combat.tickSpecials(player, [enemy], 1);
  assert.equal(enemy.hp, 3);
  Combat.tickSpecials(player, [enemy], 2);
  assert.equal(enemy.hp, 0, 'la quemadura remata al enemigo');
  assert.equal(enemy.alive, false);
  Combat.tickSpecials(player, [enemy], 3);
  assert.equal(enemy.hp, 0, 'sin ticks sobre un muerto');
});

test('Infierno Prohibido: integración con Enemies.spawn — daño real y quemadura', () => {
  const scene = new THREE.Scene();
  const map = { spawnPoints: [new THREE.Vector3(6, 0, 6)], radius: 38 };
  const enemy = Enemies.spawn('brute', 1, map, scene); // 220 hp en oleada 1
  enemy.group.position.set(0, 0, 3);
  const player = mockPlayer(yanHero());
  Combat.trySpecial(player, [enemy], 2);
  assert.equal(enemy.hp, 168, '52 de daño sobre el enemigo real');
  assert.ok(Math.abs(enemy.group.position.z - 11) < 1e-6, 'knockback real de 8 m');
  Combat.tickSpecials(player, [enemy], 3);
  Combat.tickSpecials(player, [enemy], 4);
  Combat.tickSpecials(player, [enemy], 5);
  assert.equal(enemy.hp, 153, '15 de daño por quemadura vía takeDamage(n)');
});

test('Yan ataque básico: alcance de 2.5 m desde stats', () => {
  const player = mockPlayer(yanHero());
  const inRange = mockEnemy(0, 2);
  const outOfRange = mockEnemy(0, 3);
  const res = Combat.tryAttack(player, [inRange, outOfRange], 0);
  assert.equal(res.hits.length, 1, 'sólo el enemigo a 2 m');
  assert.equal(inRange.hp, 72, '28 de daño base (combo 1)');
  assert.equal(outOfRange.hp, 100, 'más allá de 2.5 m no alcanza');
});

test('VFX.spawnFireBurst: anillo de fuego + partículas que se desvanecen y se retiran (1.2 s)', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.spawnFireBurst({ x: 1, z: 2 });
  assert.equal(added.length, 1, 'añade un grupo de explosión a la escena');
  const burst = added[0];
  assert.ok(burst.isGroup);
  const ring = burst.children.find((c) => c.isMesh);
  const points = burst.children.find((c) => c.isPoints);
  assert.ok(ring, 'anillo de fuego en el suelo');
  assert.ok(Math.abs(ring.scale.x - 5.5) < 1e-6, 'anillo del radio del burst (5.5 m)');
  assert.equal(ring.position.x, 1);
  assert.equal(ring.position.z, 2);
  assert.ok(ring.material.depthWrite === false, 'sin escritura de profundidad');
  assert.ok(points, 'partículas de llama');
  assert.equal(points.geometry.getAttribute('position').count, 80, '80 partículas');
  assert.equal(points.material.vertexColors, true, 'colores por partícula (amarillo→naranja)');
  const y0 = points.geometry.getAttribute('position').getY(0);
  const o0 = ring.material.opacity;
  VFX.update(0.1, 1);
  assert.ok(ring.material.opacity < o0, 'el anillo se desvanece');
  assert.ok(points.material.opacity < 0.8, 'las partículas se desvanecen');
  assert.ok(points.geometry.getAttribute('position').getY(0) > y0, 'las llamas suben');
  VFX.update(1.2, 2.2); // vida superada (1.2 s)
  assert.equal(added.length, 0, 'retirado de la escena al expirar');
  assert.equal(VFX.fireBurstCount(), 0);
  VFX.clearTransient();
});

test('VFX.spawnFireBurst: anillo compartido entre bursts y clearTransient limpia vivos', () => {
  const added = [];
  const scene = {
    add: (o) => added.push(o),
    remove: (o) => { const i = added.indexOf(o); if (i >= 0) added.splice(i, 1); },
  };
  VFX.init(scene);
  VFX.spawnFireBurst({ x: 0, z: 0 });
  VFX.spawnFireBurst({ x: 4, z: 4 });
  assert.equal(added.length, 2);
  const ringA = added[0].children.find((c) => c.isMesh);
  const ringB = added[1].children.find((c) => c.isMesh);
  assert.equal(ringA.geometry, ringB.geometry, 'geometría de anillo compartida');
  assert.notEqual(ringA.material, ringB.material, 'materiales por instancia');
  VFX.clearTransient();
  assert.equal(added.length, 0, 'limpieza al salir de partida');
  assert.equal(VFX.fireBurstCount(), 0);
  assert.doesNotThrow(() => VFX.update(0.1, 1), 'update inocuo tras la limpieza');
});
