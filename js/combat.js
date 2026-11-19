/* ============================================================
   combat.js — Combate: combos, hitboxes, daño, especiales

   Interfaz pública (global de depuración `window.Combat` desde main.js):
     Combat.tryAttack(player, enemies, now) -> { hits: Enemy[] }
       Clic izquierdo. Cadena combo 1→2→3 dentro de `comboWindow`
       (hero.stats.comboWindow); el 4º golpe vuelve a empezar en 1.
       Hitbox = Logic.inArc con `range` del héroe y arco frontal de
       100° (ARC_RAD). Daño = Logic.comboDamage(damage, comboStep)
       (18/21/25 Akane · 34/39/48 Goro, escalado por arma y héroe). Golpea a enemigos vivos con
       `takeDamage(n)` (fallback: resta de `hp`). Dispara el evento
       `combat:hit` por cada impacto (partículas/floaters en main.js).
     Combat.trySpecial(player, enemies, now) -> boolean
       Q. Akane «Desenvaine Relámpago»: línea rectilínea de 8 m
       delante, 60 daño a todos los que estén en ella.
       Goro «Tajo Giratorio»: 360° radio 3.5 m, 50 daño + knockback
       de 2.5 m (empujón inmediato en XZ, limitado al radio de la arena).
       Tsuki «Corte Creciente»: línea rectilínea de 5.2 m delante,
       42 daño a todos los rivales en ella.
       Li Wei «Palma de Qi»: cono frontal de 120° y 4 m, 25 daño +
       knockback de 6 m (mismo clamp de arena que Goro) + stun de 0.8 s
       (stunnedUntil; enemies.js enraíza al enemigo y cancela su windup).
       Mei «Salto del Fénix»: 3 golpes aéreos de 18 daño (54 total) en
       1.8 s, radio 3 m (360°) + knockup radial leve de 0.5 m por golpe.
       Sin daño instantáneo: los ticks los aplica Combat.tickSpecials
       por frame (offsets 0.3/0.9/1.5 s), que también eleva al jugador
       en arco (ápice 1.1 m) y le da i-frames de 1.8 s (invulnerableUntil).
       Shen «Ráfaga de Qi»: 3 proyectiles de qi en abanico de 30°
       (-15°/0°/+15°), 14 m de alcance y 38 daño por proyectil, que
       atraviesan enemigos (cono estrecho por rayo, dot > 0.98 ≈ ±11.5°;
       el solape de dos rayos acumula ambos impactos). Daño instantáneo,
       sin knockback ni stun; los proyectiles visuales viajan en VFX
       (qiBarrage, lanzado desde main.js) y no dañan al contacto.
       Yan «Infierno Prohibido»: explosión de fuego 360° radio 5.5 m,
       52 daño instantáneo + knockback de 8 m (mismo clamp de arena que
       Goro/Li Wei) + quemadura de 3 s a los supervivientes: 3 ticks de
       5 daño (15 total, 5 dps) que aplica Combat.tickSpecials por frame
       (burnUntil/burnNextTick/burnTickDamage en el enemigo, mismo patrón
       que el stun de Li Wei). La explosión visual la lanza VFX.spawnFireBurst
       desde main.js y no daña al contacto.
       Cooldown por héroe (hero.special.cooldown). Devuelve false si
       está en cooldown o el jugador está muerto.
     Combat.tickSpecials(player, enemies, now) — avanza especiales
       temporizados (quemadura de Yan y Salto del Fénix de Mei); llamar
       cada frame en PLAY.
     Combat.updateSpecialHud(player, now) — refresca #hud-special
     Combat.setSpecialHudName(hero)          — nombre del especial en #hud-special
     Combat.spawnDamageFloater(scene, pos, text, opts)
     Combat.updateFloaters(dt)               — subir + desvanecer (≤ 20 vivos)
     Combat.clearFloaters()                  — retirar todos (fin de partida)

   `now` es el reloj de juego en segundos (arenaClock.elapsedTime,
   clampeado a 0.05 por frame en main.js) — el mismo que usa
   attackCooldownUntil de los enemigos (Task 6).

   Módulo ES: importa THREE desde el CDN fijado a 0.160.0.
   ============================================================ */
import * as THREE from 'three';

const ARC_RAD = (100 * Math.PI) / 180; // arco frontal del ataque básico (100°)
const AKANE_LINE_DAMAGE = 60;
const AKANE_LINE_RANGE = 8;            // m de alcance rectilíneo
const AKANE_LINE_HALF_WIDTH = 1.0;     // m a cada lado del eje (línea con grosor)
const TSUKI_LINE_DAMAGE = 42;
const TSUKI_LINE_RANGE = 5.2;
const TSUKI_LINE_HALF_WIDTH = 0.85;
const GORO_SPIN_DAMAGE = 50;
const GORO_SPIN_RADIUS = 3.5;          // m, 360°
const GORO_KNOCKBACK = 2.5;            // m de empujón inmediato
const LIWEI_PUSH_DAMAGE = 25;
const LIWEI_PUSH_RANGE = 4;            // m de alcance del cono
const LIWEI_PUSH_CONE_RAD = (120 * Math.PI) / 180; // cono frontal de 120°
const LIWEI_KNOCKBACK = 6;             // m de empujón inmediato
const LIWEI_STUN = 0.8;                // s de aturdimiento (stunnedUntil)
const MEI_TICK_DAMAGE = 18;            // por golpe aéreo (3 × 18 = 54 total)
const MEI_RADIUS = 3;                  // m, 360° alrededor del jugador
const MEI_DURATION = 1.8;              // s del especial (salto + i-frames)
const MEI_TICK_OFFSETS = [0.3, 0.9, 1.5]; // s desde el inicio de cada golpe
const MEI_KNOCKUP = 0.5;               // m de empuje radial leve por golpe
const MEI_JUMP_HEIGHT = 1.1;           // m del ápice del arco de salto
const SHEN_PROJECTILES = 3;            // proyectiles de la Ráfaga de Qi
const SHEN_FAN_RAD = (30 * Math.PI) / 180; // abanico total de 30° (-15°/0°/+15°)
const SHEN_PROJECTILE_DAMAGE = 38;     // daño por proyectil impactado
const SHEN_RANGE = 14;                 // m de alcance de cada proyectil
const SHEN_RAY_CONE_RAD = Math.acos(0.98); // cono estrecho por rayo (~11.5°): dot > 0.98 del plan
const YAN_BURST_RADIUS = 5.5;          // m, 360° alrededor del jugador
const YAN_BURST_DAMAGE = 52;           // daño instantáneo del burst
const YAN_BURN_DURATION = 3;           // s de quemadura (DoT)
const YAN_BURN_DPS = 5;                // daño/s de la quemadura (15 total en 3 s)
const YAN_BURN_TICK = 1;               // s entre ticks de quemadura (3 ticks de 5)
const YAN_KNOCKBACK = 8;               // m de empujón inmediato (clamp de arena)
const FLOATER_CAP = 20;
const FLOATER_LIFE = 0.95;             // s
const FLOATER_RISE = 1.7;              // m/s

/* ---------- Combo / hitbox ---------- */

/** Envuelve un ángulo a ±π (mismo criterio que Logic.normalizeAngle). */
function normalizeAngle(angle) {
  let a = Number(angle);
  if (!Number.isFinite(a)) return 0;
  a = a % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Vector frontal (XZ normalizado) a partir del yaw del jugador. */
function forwardXZ(yaw) {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** Distancia y ángulo al objetivo según la convención atan2(x, z) de player.js. */
function targetAngleAndDist(fromPos, toPos) {
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  return { angle: Math.atan2(dx, dz), dist: Math.hypot(dx, dz), dx, dz };
}

function aliveEnemies(enemies) {
  if (!Array.isArray(enemies)) return [];
  return enemies.filter((e) => e && e.alive !== false && e.group && e.group.visible !== false);
}

/** Aplica el daño a un enemigo; devuelve los puntos efectivos o 0 si estaba muerto. */
function dealDamage(enemy, damage) {
  if (typeof enemy.takeDamage === 'function') {
    enemy.takeDamage(damage);
  } else {
    enemy.hp = Math.max(0, (Number(enemy.hp) || 0) - damage);
    if (enemy.hp <= 0) {
      enemy.alive = false;
      if (enemy.group) enemy.group.visible = false; // coherente con la interfaz Enemy
    }
  }
  const dead = enemy.alive === false || (Number(enemy.hp) || 0) <= 0;
  return { damage, killed: dead };
}

/* Comprobación defensiva de Audio (js/audio.js, binding léxico global).
   Si el audio está bloqueado o el archivo no cargó, el juego sigue igual. */
function sfx(name) {
  try {
    if (typeof Audio !== 'undefined' && Audio && typeof Audio.play === 'function') Audio.play(name);
  } catch (_err) { /* silencioso */ }
}

function emitHit(enemy, damage, killed) {
  sfx('hit');
  if (killed) sfx('enemyDie');
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  const p = enemy.group.position;
  window.dispatchEvent(new CustomEvent('combat:hit', {
    detail: { x: p.x, y: p.y + 1.4, z: p.z, damage, killed },
  }));
}

/**
 * Ataque básico. Avanza la cadena combo en el propio objeto jugador
 * (comboStep / comboExpiresAt) y devuelve { hits: Enemy[] } con los
 * enemigos alcanzados (misma referencia, tras aplicarles el daño).
 */
function tryAttack(player, enemies, now) {
  const result = { hits: [] };
  if (!player || !player.alive || !player.hero) return result;
  const t = Number(now) || 0;
  const stats = player.hero.stats || {};
  const range = Number(stats.range) || 2.6;
  const comboWindow = Number(stats.comboWindow) || 0.55;

  // Cadena 1→2→3 dentro de la ventana; si expiró, reinicia en 1.
  const chained = player.comboExpiresAt != null && t <= player.comboExpiresAt && player.comboStep >= 1;
  player.comboStep = chained ? (player.comboStep % 3) + 1 : 1;
  player.comboExpiresAt = t + comboWindow;

  const damage = Math.round((window.Logic
    ? window.Logic.comboDamage(stats.damage, player.comboStep)
    : Math.round((stats.damage || 0) * [1, 1.15, 1.4][player.comboStep - 1])) * (player.damageMult || 1));

  // Animación placeholder: tajo del pivote de arma (ver tickAttackAnim).
  player.swingStart = t;
  player.swingDuration = 0.3;
  player.swingStep = player.comboStep;
  sfx('slash');

  const facing = player.group.rotation.y;
  const origin = player.group.position;
  for (const enemy of aliveEnemies(enemies)) {
    const { angle, dist } = targetAngleAndDist(origin, enemy.group.position);
    const inRange = window.Logic
      ? window.Logic.inArc(angle, facing, ARC_RAD, dist, range)
      : dist <= range && Math.abs(normalizeAngle(angle - facing)) <= ARC_RAD / 2;
    if (!inRange) continue;
    const { killed } = dealDamage(enemy, damage);
    emitHit(enemy, damage, killed);
    result.hits.push(enemy);
  }
  return result;
}

/**
 * Especial (Q). Devuelve true si se ejecutó, false si está en cooldown/muerto.
 * Akane: línea de 8 m al frente · Goro: giro 360° con knockback · Tsuki: línea
 * corta de 5.2 m · Li Wei: cono de 120° a 4 m con knockback de 6 m y stun ·
 * Shen: 3 proyectiles en abanico de 30° a 14 m, 38 daño cada uno (instantáneo) ·
 * Yan: burst 360° de 5.5 m, 52 daño + knockback de 8 m + quemadura 3 s.
 */
function trySpecial(player, enemies, now) {
  if (!player || !player.alive || !player.hero) return false;
  const t = Number(now) || 0;
  const special = player.hero.special || {};
  const cooldown = Number(special.cooldown) || 8;
  if ((player.specialCooldownUntil || 0) > t) return false; // en cooldown

  const facing = player.group.rotation.y;
  const fwd = forwardXZ(facing);
  const origin = player.group.position;
  const isGoro = player.hero.id === 'goro';
  const isTsuki = player.hero.id === 'tsuki';
  const isLiWei = player.hero.id === 'liwei';
  const isMei = player.hero.id === 'mei';
  const isShen = player.hero.id === 'shen';
  const isYan = player.hero.id === 'yan';

  player.specialCooldownUntil = t + cooldown;
  player.swingStart = t;
  player.swingDuration = 0.45;
  player.swingStep = 3;
  sfx('special');

  if (isMei) {
    // Salto del Fénix: sin daño instantáneo. tickSpecials aplica los 3
    // golpes aéreos (0.3/0.9/1.5 s), eleva al jugador en arco y le da
    // i-frames de 1.8 s. invulnerableUntil usa el reloj interno del
    // jugador (player.time, mismo dt que playTime); es el campo que
    // lee isInvulnerable() — la puerta de daño de main.js.
    player.meiSpecial = { start: t, ticks: 0 };
    player.swingStart = null; // sin tajo de arma: la animación es el salto
    const clock = Number.isFinite(player.time) ? player.time : t;
    player.invulnerableUntil = Math.max(Number(player.invulnerableUntil) || 0, clock + MEI_DURATION);
    return true;
  }

  if (isShen) {
    // Ráfaga de Qi: 3 proyectiles en abanico de 30° (-15°/0°/+15°).
    // Daño instantáneo por rayo (opción A del plan): cada proyectil
    // atraviesa enemigos — todos los alcanzados por su cono estrecho
    // (dot > 0.98 ≈ ±11.5°) reciben 38, sin knockback ni stun. Un enemigo
    // en el solape de dos rayos recibe ambos impactos (38 × 2). Los
    // proyectiles visuales los lanza VFX.qiBarrage desde main.js y viajan
    // en VFX.update: no aplican daño al contacto.
    const damage = Math.round(SHEN_PROJECTILE_DAMAGE * (player.damageMult || 1));
    const hasLogic = typeof window !== 'undefined' && window.Logic;
    for (let i = 0; i < SHEN_PROJECTILES; i += 1) {
      const rayAngle = facing + (i - 1) * (SHEN_FAN_RAD / 2);
      // aliveEnemies se reevalúa por rayo: un enemigo muerto por un
      // proyectil no recibe impactos de los siguientes.
      for (const enemy of aliveEnemies(enemies)) {
        const { angle, dist } = targetAngleAndDist(origin, enemy.group.position);
        const hit = hasLogic
          ? window.Logic.inArc(angle, rayAngle, SHEN_RAY_CONE_RAD * 2, dist, SHEN_RANGE)
          : dist <= SHEN_RANGE && Math.abs(normalizeAngle(angle - rayAngle)) <= SHEN_RAY_CONE_RAD;
        if (!hit) continue;
        const { killed } = dealDamage(enemy, damage);
        emitHit(enemy, damage, killed);
      }
    }
    return true;
  }

  for (const enemy of aliveEnemies(enemies)) {
    const pos = enemy.group.position;
    const { dist, dx, dz } = targetAngleAndDist(origin, pos);
    let hit = false;
    if (isGoro) {
      hit = dist <= GORO_SPIN_RADIUS;
    } else if (isYan) {
      hit = dist <= YAN_BURST_RADIUS;
    } else if (isLiWei) {
      // Cono frontal de 120°: mismo criterio angular que el ataque básico.
      const angle = Math.atan2(dx, dz);
      const hasLogic = typeof window !== 'undefined' && window.Logic;
      hit = hasLogic
        ? window.Logic.inArc(angle, facing, LIWEI_PUSH_CONE_RAD, dist, LIWEI_PUSH_RANGE)
        : dist <= LIWEI_PUSH_RANGE && Math.abs(normalizeAngle(angle - facing)) <= LIWEI_PUSH_CONE_RAD / 2;
    } else {
      // Componente a lo largo y a lo ancho de la línea frontal de cada héroe.
      const along = dx * fwd.x + dz * fwd.z;
      const perp = Math.abs(dx * fwd.z - dz * fwd.x);
      const lineRange = isTsuki ? TSUKI_LINE_RANGE : AKANE_LINE_RANGE;
      const halfWidth = isTsuki ? TSUKI_LINE_HALF_WIDTH : AKANE_LINE_HALF_WIDTH;
      hit = along >= 0 && along <= lineRange && perp <= halfWidth;
    }
    if (!hit) continue;
    const baseDamage = isGoro ? GORO_SPIN_DAMAGE
      : isYan ? YAN_BURST_DAMAGE
        : isLiWei ? LIWEI_PUSH_DAMAGE
          : (isTsuki ? TSUKI_LINE_DAMAGE : AKANE_LINE_DAMAGE);
    const damage = Math.round(baseDamage * (player.damageMult || 1));
    const { killed } = dealDamage(enemy, damage);
    const knockback = isGoro ? GORO_KNOCKBACK
      : isLiWei ? LIWEI_KNOCKBACK
        : isYan ? YAN_KNOCKBACK : 0;
    if (knockback > 0 && dist > 1e-4) {
      // Empujón radial desde el jugador, limitado al borde de la arena
      const nx = dx / dist;
      const nz = dz / dist;
      const maxR = Math.max((player.arenaRadius || 38) - 0.7, 1);
      let newX = pos.x + nx * knockback;
      let newZ = pos.z + nz * knockback;
      const r = Math.hypot(newX, newZ);
      if (r > maxR) {
        newX = (newX / r) * maxR;
        newZ = (newZ / r) * maxR;
      }
      pos.x = newX;
      pos.z = newZ;
    }
    if (isLiWei) {
      // Stun breve: enemies.js enraíza al enemigo hasta stunnedUntil.
      // Se cancela su windup en curso y se retrasa el próximo ataque.
      enemy.stunnedUntil = Math.max(Number(enemy.stunnedUntil) || 0, t + LIWEI_STUN);
      enemy.windupUntil = 0;
      enemy.pendingDamage = 0;
      enemy.attackCooldownUntil = Math.max(Number(enemy.attackCooldownUntil) || 0, t + LIWEI_STUN);
    }
    if (isYan && !killed) {
      // Quemadura (DoT): campos en el enemigo, mismo patrón que el stun de
      // Li Wei. tickSpecials aplica 3 ticks de 5 daño en t+1/t+2/t+3 (15
      // total = YAN_BURN_DPS × YAN_BURN_DURATION). Reaplicar el burst
      // refresca la duración; si la quemadura sigue activa se conserva el
      // calendario de ticks, si no se rearma desde t + YAN_BURN_TICK.
      enemy.burnUntil = t + YAN_BURN_DURATION;
      const next = Number(enemy.burnNextTick) || 0;
      enemy.burnNextTick = (next > t && next <= enemy.burnUntil) ? next : t + YAN_BURN_TICK;
      enemy.burnTickDamage = Math.round(YAN_BURN_DPS * YAN_BURN_TICK * (player.damageMult || 1));
    }
    emitHit(enemy, damage, killed);
  }
  return true;
}

/* ---------- Salto del Fénix (Mei): golpes aéreos secuenciales ---------- */

/** Un golpe aéreo: daño en radio de 3 m (360°) + knockup radial leve. */
function applyMeiTick(player, enemies) {
  const origin = player.group.position;
  const damage = Math.round(MEI_TICK_DAMAGE * (player.damageMult || 1));
  for (const enemy of aliveEnemies(enemies)) {
    const pos = enemy.group.position;
    const { dist, dx, dz } = targetAngleAndDist(origin, pos);
    if (dist > MEI_RADIUS) continue;
    const { killed } = dealDamage(enemy, damage);
    if (dist > 1e-4) {
      // Knockup: empujón radial leve, limitado al borde de la arena
      // (mismo clamp que Goro/Li Wei). No aturde: es knockup, no stun.
      const nx = dx / dist;
      const nz = dz / dist;
      const maxR = Math.max((player.arenaRadius || 38) - 0.7, 1);
      let newX = pos.x + nx * MEI_KNOCKUP;
      let newZ = pos.z + nz * MEI_KNOCKUP;
      const r = Math.hypot(newX, newZ);
      if (r > maxR) {
        newX = (newX / r) * maxR;
        newZ = (newZ / r) * maxR;
      }
      pos.x = newX;
      pos.z = newZ;
    }
    emitHit(enemy, damage, killed);
  }
}

/* ---------- Quemadura (Yan): DoT de 3 s tras el Infierno Prohibido ---------- */

/**
 * Avanza la quemadura de los enemigos alcanzados por el burst de Yan.
 * Cada enemigo quemado lleva burnUntil / burnNextTick / burnTickDamage
 * (los fija trySpecial, mismo patrón que el stun de Li Wei). Se aplica un
 * tick de YAN_BURN_DPS × YAN_BURN_TICK (5) por cada segundo alcanzado,
 * hasta 3 ticks (15 total). El while recupera ticks si un frame se saltó
 * varios; un enemigo muerto por el burst no se quema, y si muere por el
 * DoT no recibe ticks póstumos. La quemadura sigue aunque el jugador
 * muera: el fuego prohibido no se apaga con su alquimista.
 */
function tickBurns(enemies, t) {
  for (const enemy of aliveEnemies(enemies)) {
    const until = Number(enemy.burnUntil) || 0;
    let next = Number(enemy.burnNextTick) || 0;
    if (next <= 0 || next > until) continue; // sin quemadura activa
    const damage = Number(enemy.burnTickDamage) || YAN_BURN_DPS * YAN_BURN_TICK;
    while (next <= t && next <= until) {
      const { killed } = dealDamage(enemy, damage);
      emitHit(enemy, damage, killed);
      next += YAN_BURN_TICK;
      if (killed) break;
    }
    enemy.burnNextTick = next;
  }
}

/**
 * Avanza los especiales temporizados por frame: la quemadura de Yan
 * (Infierno Prohibido) y el Salto del Fénix de Mei. Para Mei aplica los 3
 * golpes aéreos en sus offsets (0.3/0.9/1.5 s), mueve el arco de salto del
 * jugador (group.position.y, ápice de 1.1 m a los 0.9 s) y aterriza a los
 * 1.8 s. Llamar desde el bucle de juego con el mismo reloj que trySpecial.
 * Inocuo si no hay especial activo ni enemigos quemándose.
 */
function tickSpecials(player, enemies, now) {
  if (!player || !player.group) return;
  const t = Number(now) || 0;
  tickBurns(enemies, t);
  const st = player.meiSpecial;
  if (!st) return;
  const elapsed = t - st.start;
  if (!player.alive || elapsed >= MEI_DURATION) {
    player.group.position.y = 0;
    player.meiSpecial = null;
    return;
  }
  // Arco de salto: seno de 0 → ápice (0.9 s) → 0 (1.8 s).
  player.group.position.y = MEI_JUMP_HEIGHT * Math.sin((Math.PI * Math.max(0, elapsed)) / MEI_DURATION);
  // Un tick por offset alcanzado (el while recupera si un frame se saltó varios).
  while (st.ticks < MEI_TICK_OFFSETS.length && elapsed >= MEI_TICK_OFFSETS[st.ticks]) {
    applyMeiTick(player, enemies);
    st.ticks += 1;
  }
}

/* ---------- Animación placeholder de tajo ---------- */

/**
 * Oscila el pivote de arma (`name === 'weapon'`) durante un tajo.
 * Se llama cada frame desde el bucle de juego; reposa al terminar.
 */
function tickAttackAnim(player, now) {
  if (!player || !player.group) return;
  const weapon = player.group.getObjectByName('weapon');
  if (!weapon) return;
  if (player._weaponBaseZ == null) player._weaponBaseZ = weapon.rotation.z;
  const start = player.swingStart;
  const dur = player.swingDuration || 0.3;
  if (start == null) {
    weapon.rotation.z = player._weaponBaseZ;
    return;
  }
  const p = ((Number(now) || 0) - start) / dur;
  if (p >= 1 || p < 0) {
    weapon.rotation.z = player._weaponBaseZ;
    player.swingStart = null;
    return;
  }
  const dir = player.swingStep === 2 ? -1 : 1; // pasos 1 y 3: derecha→izquierda; 2: inverso
  weapon.rotation.z = player._weaponBaseZ + dir * Math.sin(p * Math.PI) * 1.55;
}

/* ---------- HUD del especial (#hud-special) ---------- */

function setSpecialHudName(hero) {
  const el = document.getElementById('hud-special-name');
  if (el) el.textContent = (hero && hero.special && hero.special.name) || 'Especial';
}

function updateSpecialHud(player, now) {
  const cdEl = document.getElementById('hud-special-cd');
  const cooldown = Number(player && player.hero && player.hero.special && player.hero.special.cooldown) || 8;
  const remaining = ((player && player.specialCooldownUntil) || 0) - (Number(now) || 0);
  const chargePct = remaining > 0
    ? Math.max(0, Math.min(100, (1 - remaining / cooldown) * 100))
    : 100;
  const qiFill = document.getElementById('hud-qi-fill');
  if (qiFill) qiFill.style.width = chargePct.toFixed(1) + '%';
  const qiBar = document.getElementById('hud-qi');
  if (qiBar) qiBar.setAttribute('aria-valuenow', String(Math.round(chargePct)));
  if (!cdEl) return;
  if (remaining > 0) {
    cdEl.textContent = remaining.toFixed(1) + ' s';
    cdEl.classList.remove('ready');
    cdEl.classList.add('cooling');
  } else {
    cdEl.textContent = 'Listo';
    cdEl.classList.remove('cooling');
    cdEl.classList.add('ready');
  }
}

/* ---------- Damage floaters (THREE.Sprite + canvas) ---------- */

const floaters = [];
let floaterTextureSeq = 0;

function makeFloaterTexture(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '800 46px "Noto Serif JP", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(26, 26, 26, 0.9)';
  ctx.strokeText(text, 80, 42);
  ctx.fillStyle = color || '#f3e9d2';
  ctx.fillText(text, 80, 42);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 2;
  return tex;
}

/** Crea un floater en `pos` (se eleva y desvanece). Devuelve el sprite. */
function spawnDamageFloater(scene, pos, text, opts = {}) {
  if (!scene || !pos) return null;
  if (floaters.length >= FLOATER_CAP) {
    const oldest = floaters.shift();
    if (oldest) removeFloater(oldest);
  }
  const killed = !!opts.killed;
  const tex = makeFloaterTexture(String(text), opts.color || (killed ? '#d4af37' : '#f3e9d2'));
  tex.name = 'floater-' + (floaterTextureSeq += 1);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.5, 0.75, 1);
  sprite.position.set(pos.x, (pos.y || 0) + 0.2, pos.z);
  scene.add(sprite);
  floaters.push({ sprite, age: 0, life: FLOATER_LIFE });
  return sprite;
}

function removeFloater(f) {
  const sprite = f.sprite;
  if (sprite && sprite.parent) sprite.parent.remove(sprite);
  if (sprite && sprite.material) {
    if (sprite.material.map) sprite.material.map.dispose();
    sprite.material.dispose();
  }
}

/** Avanza los floaters: suben y se desvanecen; los que mueren se retiran de la escena. */
function updateFloaters(dt) {
  if (!(dt > 0)) return;
  for (let i = floaters.length - 1; i >= 0; i -= 1) {
    const f = floaters[i];
    f.age += dt;
    const p = f.age / f.life;
    if (p >= 1) {
      removeFloater(f);
      floaters.splice(i, 1);
      continue;
    }
    f.sprite.position.y += FLOATER_RISE * dt;
    f.sprite.material.opacity = 1 - p * p;
  }
}

/** Retira todos los floaters (p. ej. al volver al título / fin de partida). */
function clearFloaters() {
  while (floaters.length) removeFloater(floaters.pop());
}

export const Combat = {
  ARC_RAD,
  AKANE_LINE_DAMAGE,
  AKANE_LINE_RANGE,
  TSUKI_LINE_DAMAGE,
  TSUKI_LINE_RANGE,
  GORO_SPIN_DAMAGE,
  GORO_SPIN_RADIUS,
  LIWEI_PUSH_DAMAGE,
  LIWEI_PUSH_RANGE,
  LIWEI_PUSH_CONE_RAD,
  LIWEI_KNOCKBACK,
  LIWEI_STUN,
  MEI_TICK_DAMAGE,
  MEI_RADIUS,
  MEI_DURATION,
  MEI_TICK_OFFSETS,
  MEI_KNOCKUP,
  MEI_JUMP_HEIGHT,
  SHEN_PROJECTILES,
  SHEN_FAN_RAD,
  SHEN_PROJECTILE_DAMAGE,
  SHEN_RANGE,
  SHEN_RAY_CONE_RAD,
  YAN_BURST_RADIUS,
  YAN_BURST_DAMAGE,
  YAN_BURN_DURATION,
  YAN_BURN_DPS,
  YAN_BURN_TICK,
  YAN_KNOCKBACK,
  FLOATER_CAP,
  tryAttack,
  trySpecial,
  tickSpecials,
  tickAttackAnim,
  setSpecialHudName,
  updateSpecialHud,
  spawnDamageFloater,
  updateFloaters,
  clearFloaters,
  /** Sólo para depuración/tests: cuántos floaters vivos hay ahora. */
  floaterCount() { return floaters.length; },
};
export default Combat;
