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
