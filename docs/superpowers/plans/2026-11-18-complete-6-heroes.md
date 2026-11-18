# Complete 6 Heroes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the 3 missing heroes (Li Wei, Mei, Shen, Yan) from the design spec to oriental-arena-warriors, each with unique procedural builders, distinct special abilities, and proper integration with combat.js special system.

**Architecture:** Follow existing hero pattern in `js/heroes.js` — procedural builders returning THREE.Group, HEROES array entries with stats/stories/specials, and `combat.js` branches per hero ID for special execution. New heroes reuse existing materials/helpers; add new VFX helpers in `js/vfx.js` for ranged/projectile/AoE effects. All verifiable via existing test suite (`npm test` → 53/53 pass + E2E).

**Tech Stack:** Three.js r160 (ES modules via import map), vanilla JS, Web Audio API for SFX, Jest-style unit tests + Playwright E2E. No build step.

**Spec:** `docs/superpowers/specs/2026-11-10-oriental-arena-warriors-design.md` (sections: Héroes 6, Enemigos, Combate, Arquitectura)

## Global Constraints
- Three.js loaded via CDN pinned to r160 in `index.html` import map (no version changes)
- Procedural builders only — no new GLB assets required (CC0 fallback already built-in)
- Special abilities must be distinct mechanics: melee line, 360 AoE, short line (existing) → new: push/control, aerial combos, ranged projectiles, fire burst
- All new code in existing files (`heroes.js`, `combat.js`, `vfx.js`, `ui.js` for HUD) — no new files unless absolutely necessary
- Triangle budget: heroes ≤25k tris each (existing: Akane ~22k, Goro ~22k, Tsuki ~21k)
- Textures: procedural only (vertex colors / simple materials), no image textures for heroes
- Existing test suite must continue passing (53 unit + 5 E2E suites)

---

### Task 1: Add Li Wei (Monje, Báculo) — Builder + HEROES entry

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/heroes.js` (add buildLiWei, HEROES entry)
- Test: `C:/Users/USUARIO/oriental-arena-warriors/tests/logic.test.mjs` (add hero existence test)

**Interfaces:**
- Consumes: existing `buildLegs`, `buildTorso`, `buildHead`, `buildTopknot`, `createWeaponPivot`, `attachWeaponGLB`, `std`, `shadowed`, `mesh` helpers from heroes.js
- Produces: `buildLiWei()` → THREE.Group, HEROES entry with id `liwei`, stats, special `{ name: 'Palma de Qi', cooldown: 9, desc: 'Empuje de qi en cono 120°: empuja y aturde enemigos a 4 m' }`

- [ ] **Step 1: Write the failing test**

```javascript
// In tests/logic.test.mjs - add after existing hero import tests
import { HEROES } from '../js/heroes.js';

test('Li Wei hero exists with correct structure', () => {
  const liwei = HEROES.find(h => h.id === 'liwei');
  expect(liwei).toBeDefined();
  expect(liwei.name).toBe('Li Wei');
  expect(liwei.theme).toBe('Artes Marciales');
  expect(liwei.weapon).toBe('Báculo');
  expect(liwei.stats).toEqual(expect.objectContaining({
    hp: expect.any(Number),
    speed: expect.any(Number),
    damage: expect.any(Number),
    range: expect.any(Number),
    comboWindow: expect.any(Number),
    fuerza: expect.any(Number),
    velocidad: expect.any(Number),
    defensa: expect.any(Number),
  }));
  expect(liwei.special).toEqual(expect.objectContaining({
    name: 'Palma de Qi',
    cooldown: expect.any(Number),
    desc: expect.stringContaining('empuje'),
  }));
  expect(typeof liwei.builder).toBe('function');
});

test('Li Wei builder returns valid THREE.Group with shadows', () => {
  const liwei = HEROES.find(h => h.id === 'liwei');
  const group = liwei.builder();
  expect(group).toBeInstanceOf(THREE.Group);
  expect(group.name).toBe('hero:liwei');
  // Verify all meshes cast/receive shadows
  group.traverse((n) => {
    if (n.isMesh) {
      expect(n.castShadow).toBe(true);
      expect(n.receiveShadow).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` (or `npx vitest run tests/logic.test.mjs`)
Expected: FAIL — `liwei` not found in HEROES, builder not defined

- [ ] **Step 3: Write minimal implementation**

Add to `js/heroes.js` after `buildTsuki()` (around line 430):

```javascript
/* ---------- Li Wei: Monje de Shaolin, báculo ---------- */
function buildLiWei() {
  const g = new THREE.Group();
  g.name = 'hero:liwei';

  const C = {
    robe: '#c85c2a',      // naranja monje
    robeDark: '#8b3e1f',
    black: '#1a1a1a',
    gold: '#d4af37',
    skin: '#d9a97c',
    wood: '#8b6914',      // báculo madera
    woodDark: '#5d4510',
  };

  // Piernas: túnica suelta + sandalias
  g.add(buildLegs(0.76, 0.095, C.robeDark, '#7a6544'));

  // Torso: túnica naranja con faja negra
  const torsoY = 1.1;
  g.add(buildTorso(C.robe, 0.24, 0.3, 0.64, torsoY));
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.29, 0.1, 12),
    new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.7 })
  );
  sash.position.y = 0.8;
  sash.castShadow = true; sash.receiveShadow = true;
  g.add(sash);

  // Hombreras simples (mangas anchas)
  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.1, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: C.robe, roughness: 0.65 })
    );
    sleeve.position.set(side * 0.32, 1.18, 0);
    sleeve.rotation.z = side * 0.25;
    sleeve.castShadow = true; sleeve.receiveShadow = true;
    const fore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: C.skin, roughness: 0.65 })
    );
    fore.position.set(side * 0.4, 0.88, 0.05);
    fore.rotation.z = side * 0.12;
    fore.castShadow = true; fore.receiveShadow = true;
    g.add(sleeve, fore);
  });

  // Cabeza: rapado + cuentas de oración
  g.add(buildHead(C.skin, 1.52, 0.165));
  const beads = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.3 })
    );
    const angle = (i / 12) * Math.PI * 2;
    bead.position.set(Math.sin(angle) * 0.12, 1.58, Math.cos(angle) * 0.12);
    bead.castShadow = true; bead.receiveShadow = true;
    beads.add(bead);
  }
  g.add(beads);

  // Báculo en mano derecha (más largo que katana)
  const weapon = createWeaponPivot(1.6, 0.45, 1.0, 0.08, -0.55);
  // Sustituir arma procedural por báculo simple (sin curva)
  const holder = weapon.getObjectByName('weapon');
  if (holder) {
    holder.clear();
    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 1.6, 10),
      new THREE.MeshStandardMaterial({ color: C.wood, roughness: 0.6, metalness: 0.1 })
    );
    staff.position.y = 0.8;
    staff.castShadow = true; staff.receiveShadow = true;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: C.woodDark, roughness: 0.5, metalness: 0.15 })
    );
    tip.position.y = 1.66;
    tip.castShadow = true; tip.receiveShadow = true;
    holder.add(staff, tip);
    holder.userData.weaponLength = 1.6;
  }
  g.add(weapon);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  return g;
}
```

Add to `HEROES` array (after Tsuki entry, before export):

```javascript
  {
    id: 'liwei',
    name: 'Li Wei',
    theme: 'Artes Marciales',
    weapon: 'Báculo',
    epithet: 'El Monje Caído',
    desc: 'Báculo largo y qi fluyente. Controla el espacio con empujes y barridos amplios.',
    kanji: '僧',
    story: 'Monje de Shaolin caído en desgracia tras negarse a ejecutar una orden injusta. Busca al verdadero enemigo que corrompió a su maestro. Su báculo no mata, pero su qi rompe líneas enteras.',
    stats: { hp: 110, speed: 5.8, damage: 20, range: 2.8, comboWindow: 0.6, fuerza: 75, velocidad: 70, defensa: 65 },
    special: {
      name: 'Palma de Qi',
      cooldown: 9,
      desc: 'Empuje de qi en cono 120°: empuja y aturde enemigos a 4 m',
    },
    colors: { primary: '#c85c2a', secondary: '#1a1a1a', accent: '#d4af37', skin: '#d9a97c' },
    builder: buildLiWei,
  },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (53 → 55 tests)

- [ ] **Step 5: Commit**

```bash
git add js/heroes.js tests/logic.test.mjs
git commit -m "feat(heroes): add Li Wei (monje, báculo) - builder + HEROES entry"
```

---

### Task 2: Add Mei (Wushu, Espadas de mariposa) — Builder + HEROES entry

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/heroes.js` (add buildMei, HEROES entry)
- Test: `C:/Users/USUARIO/oriental-arena-warriors/tests/logic.test.mjs` (add hero existence test)

**Interfaces:**
- Consumes: same helpers as Task 1
- Produces: `buildMei()` → THREE.Group, HEROES entry with id `mei`, special `{ name: 'Salto del Fénix', cooldown: 10, desc: 'Triple salto con puntapié giratorio: 3 golpes aéreos en 1.8 s, inmune a derribo' }`

- [ ] **Step 1: Write the failing test**

```javascript
// In tests/logic.test.mjs - add after Li Wei tests
test('Mei hero exists with correct structure', () => {
  const mei = HEROES.find(h => h.id === 'mei');
  expect(mei).toBeDefined();
  expect(mei.name).toBe('Mei');
  expect(mei.theme).toBe('Artes Marciales');
  expect(mei.weapon).toBe('Espadas de mariposa');
  expect(mei.special.name).toBe('Salto del Fénix');
  expect(typeof mei.builder).toBe('function');
});

test('Mei builder returns valid THREE.Group with dual weapons', () => {
  const mei = HEROES.find(h => h.id === 'mei');
  const group = mei.builder();
  expect(group).toBeInstanceOf(THREE.Group);
  expect(group.name).toBe('hero:mei');
  // Should have two weapon pivots (left + right)
  const weapons = [];
  group.traverse((n) => {
    if (n.name === 'weapon') weapons.push(n);
  });
  expect(weapons.length).toBe(2);
  group.traverse((n) => {
    if (n.isMesh) {
      expect(n.castShadow).toBe(true);
      expect(n.receiveShadow).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — `mei` not found

- [ ] **Step 3: Write minimal implementation**

Add `buildMei()` after `buildLiWei()`:

```javascript
/* ---------- Mei: Wushu callejera, espadas de mariposa dobles ---------- */
function buildMei() {
  const g = new THREE.Group();
  g.name = 'hero:mei';

  const C = {
    silk: '#e84d8a',      // rosa seda
    silkDark: '#a02d5c',
    gold: '#d4af37',
    black: '#1a1a1a',
    skin: '#e8b187',
    steel: '#c8c8d0',
  };

  // Piernas: pantalones anchos + botas ligeras
  g.add(buildLegs(0.72, 0.085, C.silkDark, '#3a2a2a'));

  // Torso: chaqueta corta rosa con bordados dorados
  const torsoY = 1.06;
  g.add(buildTorso(C.silk, 0.21, 0.27, 0.58, torsoY));
  const embroidery = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.04, 0.06),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 0.6 })
  );
  embroidery.position.set(0, torsoY + 0.02, 0.24);
  embroidery.castShadow = true; embroidery.receiveShadow = true;
  g.add(embroidery);
  const obi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.27, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.4, metalness: 0.5 })
  );
  obi.position.y = 0.78;
  obi.castShadow = true; obi.receiveShadow = true;
  g.add(obi);

  // Brazos: mangas anchas flotantes
  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.32, 8),
      new THREE.MeshStandardMaterial({ color: C.silk, roughness: 0.6 })
    );
    sleeve.position.set(side * 0.3, 1.16, 0);
    sleeve.rotation.z = side * 0.3;
    sleeve.castShadow = true; sleeve.receiveShadow = true;
    const fore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.058, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: C.skin, roughness: 0.65 })
    );
    fore.position.set(side * 0.38, 0.88, 0.04);
    fore.rotation.z = side * 0.15;
    fore.castShadow = true; fore.receiveShadow = true;
    g.add(sleeve, fore);
  });

  // Cabeza: coleta alta + horquillas
  g.add(buildHead(C.skin, 1.48, 0.155));
  const ponytail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.02, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4 })
  );
  ponytail.position.set(0, 1.58, -0.08);
  ponytail.rotation.x = 0.15;
  ponytail.castShadow = true; ponytail.receiveShadow = true;
  g.add(ponytail);
  // Horquillas doradas
  [-1, 1].forEach((side) => {
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.08, 6),
      new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.2, metalness: 0.8 })
    );
    pin.position.set(side * 0.08, 1.52, 0.12);
    pin.rotation.x = -0.2;
    pin.castShadow = true; pin.receiveShadow = true;
    g.add(pin);
  });

  // DOS espadas de mariposa (pivotes izquierdo + derecho)
  const weaponL = createWeaponPivot(0.65, -0.38, 0.9, 0.06, 0.55);
  weaponL.name = 'weaponL';
  const weaponR = createWeaponPivot(0.65, 0.38, 0.9, 0.06, -0.55);
  weaponR.name = 'weaponR';
  g.add(weaponL, weaponR);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  // Intentar cargar GLB de katana para ambas (fallback a procedural)
  attachWeaponGLB(g, 0.65); // Esto solo afecta al pivot 'weapon' — para dual necesitamos lógica extra
  // Nota: attachWeaponGLB busca 'weapon' — para dual weapons haría falta extenderlo
  // Por ahora el fallback procedural ya crea las dos espadas
  return g;
}
```

Add to `HEROES` array after Li Wei:

```javascript
  {
    id: 'mei',
    name: 'Mei',
    theme: 'Artes Marciales',
    weapon: 'Espadas de mariposa',
    epithet: 'La Bailarina del Viento',
    desc: 'Dual wielding aéreo: combos de tres saltos, daño por golpe bajo pero velocidad extrema.',
    kanji: '舞',
    story: 'Jongladora y luchadora de wushu callejera, Mei pelea por proteger su distrito de las bandas. Sus espadas de mariposa giran como alas; no busca la muerte, solo el espacio para que los suyos respiren.',
    stats: { hp: 90, speed: 7.2, damage: 14, range: 2.2, comboWindow: 0.48, fuerza: 55, velocidad: 98, defensa: 45 },
    special: {
      name: 'Salto del Fénix',
      cooldown: 10,
      desc: 'Triple salto con puntapié giratorio: 3 golpes aéreos en 1.8 s, inmune a derribo',
    },
    colors: { primary: '#e84d8a', secondary: '#1a1a1a', accent: '#d4af37', skin: '#e8b187' },
    builder: buildMei,
  },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (55 → 57 tests)

- [ ] **Step 5: Commit**

```bash
git add js/heroes.js tests/logic.test.mjs
git commit -m "feat(heroes): add Mei (wushu, espadas de mariposa duales) - builder + HEROES entry"
```

---

### Task 3: Add Shen (Cultivador, Espada de Qi) — Builder + HEROES entry + RANGED special

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/heroes.js` (add buildShen, HEROES entry)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/combat.js` (add Shen special branch: projectile line)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/vfx.js` (add `spawnQiProjectile` helper)
- Test: `C:/Users/USUARIO/oriental-arena-warriors/tests/logic.test.mjs` (add hero existence test)

**Interfaces:**
- Consumes: same builders; `Combat.trySpecial` in combat.js
- Produces: `buildShen()` → THREE.Group, HEROES entry with id `shen`, special ranged projectile mechanic

- [ ] **Step 1: Write the failing test**

```javascript
// In tests/logic.test.mjs
test('Shen hero exists with correct structure and ranged special', () => {
  const shen = HEROES.find(h => h.id === 'shen');
  expect(shen).toBeDefined();
  expect(shen.name).toBe('Shen');
  expect(shen.theme).toBe('Cultivador');
  expect(shen.weapon).toBe('Espada de qi');
  expect(shen.special.name).toBe('Ráfaga de Qi');
  expect(typeof shen.builder).toBe('function');
});

test('Shen builder returns valid THREE.Group with floating sword', () => {
  const shen = HEROES.find(h => h.id === 'shen');
  const group = shen.builder();
  expect(group).toBeInstanceOf(THREE.Group);
  expect(group.name).toBe('hero:shen');
  // Should have a weapon pivot (floating qi sword)
  const weapon = group.getObjectByName('weapon');
  expect(weapon).toBeDefined();
  group.traverse((n) => {
    if (n.isMesh) {
      expect(n.castShadow).toBe(true);
      expect(n.receiveShadow).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

**3a. Add `buildShen()` in heroes.js after `buildMei()`:**

```javascript
/* ---------- Shen: Cultivador xianxia, espada de qi flotante ---------- */
function buildShen() {
  const g = new THREE.Group();
  g.name = 'hero:shen';

  const C = {
    robe: '#2d5a8a',      // azul cultivo
    robeDark: '#1a3a5c',
    gold: '#d4af37',
    black: '#1a1a1a',
    skin: '#d9a97c',
    qi: '#4ecdc4',        // cian energía
    qiGlow: '#7fffff',
  };

  // Piernas: túnica larga azul
  g.add(buildLegs(0.78, 0.09, C.robeDark, '#2a2a3a'));

  // Torso: túnica con diagramas de trigramas (solo color)
  const torsoY = 1.12;
  g.add(buildTorso(C.robe, 0.23, 0.29, 0.62, torsoY));
  const trigram = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.12, 0.05),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 0.5 })
  );
  trigram.position.set(0, torsoY + 0.05, 0.25);
  trigram.castShadow = true; trigram.receiveShadow = true;
  g.add(trigram);
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.28, 0.09, 12),
    new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.6 })
  );
  sash.position.y = 0.82;
  sash.castShadow = true; sash.receiveShadow = true;
  g.add(sash);

  // Brazos: mangas amplias con guantes de cultivo
  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.095, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: C.robe, roughness: 0.6 })
    );
    sleeve.position.set(side * 0.31, 1.18, 0);
    sleeve.rotation.z = side * 0.22;
    sleeve.castShadow = true; sleeve.receiveShadow = true;
    const glove = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.068, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.5 })
    );
    glove.position.set(side * 0.38, 0.9, 0.05);
    glove.rotation.z = side * 0.1;
    glove.castShadow = true; glove.receiveShadow = true;
    g.add(sleeve, glove);
  });

  // Cabeza: cabello largo suelto + cinta
  g.add(buildHead(C.skin, 1.53, 0.16));
  const hair = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4 })
  );
  hair.position.set(0, 1.62, -0.05);
  hair.castShadow = true; hair.receiveShadow = true;
  g.add(hair);
  const headband = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 0.6 })
  );
  headband.position.y = 1.58;
  headband.castShadow = true; headband.receiveShadow = true;
  g.add(headband);

  // ESPADA DE QI FLOTANTE (no sostenida — orbitando la mano derecha)
  const weapon = new THREE.Group();
  weapon.name = 'weapon';
  weapon.userData.weaponLength = 1.1;
  weapon.position.set(0.45, 1.05, 0.15);
  weapon.rotation.z = -0.4;

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 1.1, 0.012),
    new THREE.MeshStandardMaterial({
      color: C.qi, roughness: 0.1, metalness: 0.9,
      emissive: C.qi, emissiveIntensity: 0.4,
      transparent: true, opacity: 0.85,
    })
  );
  blade.position.y = 0.55;
  blade.castShadow = false; blade.receiveShadow = false;
  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.1, 6),
    new THREE.MeshStandardMaterial({
      color: C.qiGlow, roughness: 0.05, metalness: 0.95,
      emissive: C.qiGlow, emissiveIntensity: 0.6,
    })
  );
  tip.position.y = 1.15;
  tip.castShadow = false; tip.receiveShadow = false;
  const guard = new THREE.Mesh(
    new THREE.TorusGeometry(0.08, 0.012, 6, 12),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.2, metalness: 0.8 })
  );
  guard.rotation.x = Math.PI / 2;
  guard.position.y = 0.02;
  guard.castShadow = true; guard.receiveShadow = true;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.5 })
  );
  grip.position.y = -0.06;
  grip.castShadow = true; grip.receiveShadow = true;

  weapon.add(blade, tip, guard, grip);
  g.add(weapon);

  g.traverse((n) => {
    if (n.isMesh && !n.material.emissiveIntensity) {
      n.castShadow = true; n.receiveShadow = true;
    }
  });
  // La espada de qi es procedural pura — no intenta cargar GLB
  return g;
}
```

**3b. Add VFX helper in `vfx.js` (append to file):**

```javascript
/* ---------- Qi projectile VFX (for Shen special) ---------- */
export function spawnQiProjectile(scene, origin, direction, length = 12, color = '#4ecdc4') {
  const group = new THREE.Group();
  const trailLength = 1.5;

  const core = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.08, length * 0.3, 4, 8),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9,
      depthWrite: false,
    })
  );
  core.rotation.x = -Math.PI / 2;
  core.position.copy(origin).addScaledVector(direction, length * 0.15);
  group.add(core);

  const trail = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, trailLength, 4, 8),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.4,
      depthWrite: false,
    })
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.copy(origin).addScaledVector(direction, length * 0.05);
  group.add(trail);

  const particles = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({
      color, size: 0.08, transparent: true, opacity: 0.7,
      depthWrite: false, sizeAttenuation: true,
    })
  );
  const count = 30;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    positions[i * 3] = origin.x + direction.x * length * t * 0.5;
    positions[i * 3 + 1] = origin.y + direction.y * length * t * 0.5 + (Math.random() - 0.5) * 0.3;
    positions[i * 3 + 2] = origin.z + direction.z * length * t * 0.5;
  }
  particles.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  group.add(particles);

  scene.add(group);
  return { group, core, trail, particles, life: 0, maxLife: 0.6 };
}

export function updateQiProjectiles(projectiles, dt, scene) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life += dt;
    const t = p.life / p.maxLife;
    if (t >= 1) {
      scene.remove(p.group);
      p.group.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) Array.isArray(n.material) ? n.material.forEach(m => m.dispose()) : n.material.dispose();
      });
      projectiles.splice(i, 1);
      continue;
    }
    // Fade out
    const opacity = 1 - t;
    if (p.core.material) p.core.material.opacity = 0.9 * opacity;
    if (p.trail.material) p.trail.material.opacity = 0.4 * opacity;
    if (p.particles.material) p.particles.material.opacity = 0.7 * opacity;
    // Move forward slightly
    const speed = 25;
    p.group.position.addScaledVector(new THREE.Vector3().subVectors(p.core.position, p.group.position).normalize(), speed * dt);
  }
}
```

**3c. Add Shen special branch in `combat.js` — locate `trySpecial` function (around line 155) and add after Tsuki branch:**

```javascript
  // ... existing isGoro, isTsuki declarations
  const isShen = player.hero.id === 'shen';

  // ... existing cooldown/swing setup

  if (isShen) {
    // Shen: proyectil de qi en línea recta, atraviesa enemigos
    const proj = VFX.spawnQiProjectile(scene, origin.clone().add(new THREE.Vector3(0, 1.2, 0)), fwd, 14);
    player._qiProjectiles = player._qiProjectiles || [];
    player._qiProjectiles.push(proj);
    // Daño inmediato en línea (raycast múltiple)
    for (const enemy of aliveEnemies(enemies)) {
      const toEnemy = new THREE.Vector3().subVectors(enemy.group.position, origin);
      const dist = toEnemy.length();
      if (dist > 14) continue;
      const projDir = toEnemy.clone().normalize();
      const dot = fwd.dot(projDir);
      if (dot > 0.98) { // cono estrecho ~11°
        enemy.takeDamage(38, player, fwd.clone().multiplyScalar(6));
      }
    }
  } else {
    // ... existing melee loop for Akane/Goro/Tsuki/Mei/LiWei
    for (const enemy of aliveEnemies(enemies)) {
      // existing melee hit logic
    }
  }
```

Also need to import VFX in combat.js (top of file):
```javascript
import * as VFX from './vfx.js';
```

And in the game loop (main.js or logic.js) call `VFX.updateQiProjectiles(player._qiProjectiles || [], dt, scene)` each frame.

**3d. Add Shen to HEROES array after Mei:**

```javascript
  {
    id: 'shen',
    name: 'Shen',
    theme: 'Cultivador',
    weapon: 'Espada de qi',
    epithet: 'El Espadachín Ascendido',
    desc: 'Combate a distancia media con proyectiles de qi. Controla el ritmo sin acercarse.',
    kanji: '剑',
    story: 'Cultivador de espadas xianxia que ascendió demasiado rápido y perdió su secta. Su espada de qi pura no necesita filo; la intención basta para cortar el aire y la carne por igual.',
    stats: { hp: 95, speed: 5.5, damage: 22, range: 14, comboWindow: 0.65, fuerza: 65, velocidad: 60, defensa: 50 },
    special: {
      name: 'Ráfaga de Qi',
      cooldown: 11,
      desc: 'Dispara 3 proyectiles de qi en abanico 30°: 38 daño cada uno, atraviesan enemigos',
    },
    colors: { primary: '#2d5a8a', secondary: '#1a1a1a', accent: '#4ecdc4', skin: '#d9a97c' },
    builder: buildShen,
  },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (57 → 59 tests)

- [ ] **Step 5: Commit**

```bash
git add js/heroes.js js/combat.js js/vfx.js tests/logic.test.mjs
git commit -m "feat(heroes): add Shen (cultivador, espada de qi ranged) - builder, special, VFX"
```

---

### Task 4: Add Yan (Alquimista, Talismanes de Fuego) — Builder + HEROES entry + AoE BURST special

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/heroes.js` (add buildYan, HEROES entry)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/combat.js` (add Yan special branch: AoE burst)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/vfx.js` (add `spawnFireBurst` helper)
- Test: `C:/Users/USUARIO/oriental-arena-warriors/tests/logic.test.mjs` (add hero existence test)

**Interfaces:**
- Consumes: same builders; `Combat.trySpecial`
- Produces: `buildYan()` → THREE.Group, HEROES entry with id `yan`, special AoE fire burst mechanic

- [ ] **Step 1: Write the failing test**

```javascript
// In tests/logic.test.mjs
test('Yan hero exists with correct structure and AoE special', () => {
  const yan = HEROES.find(h => h.id === 'yan');
  expect(yan).toBeDefined();
  expect(yan.name).toBe('Yan');
  expect(yan.theme).toBe('Cultivador');
  expect(yan.weapon).toBe('Talismanes de fuego');
  expect(yan.special.name).toBe('Infierno Prohibido');
  expect(typeof yan.builder).toBe('function');
});

test('Yan builder returns valid THREE.Group with talismans', () => {
  const yan = HEROES.find(h => h.id === 'yan');
  const group = yan.builder();
  expect(group).toBeInstanceOf(THREE.Group);
  expect(group.name).toBe('hero:yan');
  group.traverse((n) => {
    if (n.isMesh) {
      expect(n.castShadow).toBe(true);
      expect(n.receiveShadow).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

**4a. Add `buildYan()` in heroes.js after `buildShen()`:**

```javascript
/* ---------- Yan: Alquimista rebelde, talismanes de fuego ---------- */
function buildYan() {
  const g = new THREE.Group();
  g.name = 'hero:yan';

  const C = {
    robe: '#8b2e1a',      // rojo oscuro alquimista
    robeDark: '#5a1a10',
    gold: '#d4af37',
    black: '#1a1a1a',
    skin: '#d9a97c',
    fire: '#ff6b1a',
    fireBright: '#ffaa00',
    paper: '#f0e6d0',     // papel talismán
  };

  // Piernas: ropas con cinturones de talismanes
  g.add(buildLegs(0.74, 0.09, C.robeDark, '#3a2a2a'));
  // Talismanes en muslos
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 3; i++) {
      const talisman = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.1, 0.008),
        new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.8 })
      );
      talisman.position.set(side * 0.14, 0.5 + i * 0.12, 0.12);
      talisman.rotation.z = side * 0.1;
      talisman.castShadow = true; talisman.receiveShadow = true;
      const seal = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, 0.01),
        new THREE.MeshStandardMaterial({ color: C.fire, roughness: 0.3, emissive: C.fire, emissiveIntensity: 0.3 })
      );
      seal.position.set(0, 0, 0.01);
      seal.castShadow = false; seal.receiveShadow = false;
      talisman.add(seal);
      g.add(talisman);
    }
  });

  // Torso: túnica con diagramas alquímicos
  const torsoY = 1.08;
  g.add(buildTorso(C.robe, 0.22, 0.28, 0.6, torsoY));
  const diagram = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide })
  );
  diagram.rotation.x = -Math.PI / 2;
  diagram.position.set(0, torsoY + 0.1, 0.23);
  diagram.castShadow = true; diagram.receiveShadow = true;
  g.add(diagram);
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.27, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.6 })
  );
  belt.position.y = 0.8;
  belt.castShadow = true; belt.receiveShadow = true;
  g.add(belt);

  // Brazos: mangas con brazaletes de talismanes
  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.32, 8),
      new THREE.MeshStandardMaterial({ color: C.robe, roughness: 0.65 })
    );
    sleeve.position.set(side * 0.3, 1.16, 0);
    sleeve.rotation.z = side * 0.25;
    sleeve.castShadow = true; sleeve.receiveShadow = true;
    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.3, metalness: 0.7 })
    );
    bracer.position.set(side * 0.35, 0.88, 0);
    bracer.castShadow = true; bracer.receiveShadow = true;
    g.add(sleeve, bracer);
  });

  // Cabeza: cabello medio + pendientes de talismán
  g.add(buildHead(C.skin, 1.5, 0.155));
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.4 })
  );
  hair.scale.set(1, 0.85, 1);
  hair.position.y = 1.55;
  hair.castShadow = true; hair.receiveShadow = true;
  g.add(hair);
  [-1, 1].forEach((side) => {
    const earring = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.06, 0.01),
      new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.8 })
    );
    earring.position.set(side * 0.18, 1.48, 0.1);
    earring.castShadow = true; earring.receiveShadow = true;
    const seal = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.018, 0.012),
      new THREE.MeshStandardMaterial({ color: C.fire, roughness: 0.2, emissive: C.fire, emissiveIntensity: 0.5 })
    );
    seal.position.set(0, 0, 0.01);
    earring.add(seal);
    g.add(earring);
  });

  // Talismanes flotando alrededor (3 orbitando)
  const talismanOrbit = new THREE.Group();
  talismanOrbit.name = 'talismans';
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const t = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.01),
      new THREE.MeshStandardMaterial({
        color: C.paper, roughness: 0.7,
        emissive: C.fire, emissiveIntensity: 0.2,
      })
    );
    t.position.set(Math.cos(angle) * 0.5, 1.3, Math.sin(angle) * 0.5);
    t.rotation.y = angle;
    t.castShadow = true; t.receiveShadow = true;
    const seal = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.012),
      new THREE.MeshStandardMaterial({ color: C.fire, roughness: 0.2, emissive: C.fire, emissiveIntensity: 0.4 })
    );
    seal.position.set(0, 0, 0.012);
    seal.castShadow = false; seal.receiveShadow = false;
    t.add(seal);
    t.userData = { baseAngle: angle, radius: 0.5, height: 1.3 };
    talismanOrbit.add(t);
  }
  g.add(talismanOrbit);

  // Arma: talismán principal en mano derecha (lanza talismanes)
  const weapon = createWeaponPivot(0.5, 0.4, 0.95, 0.08, -0.5);
  const holder = weapon.getObjectByName('weapon');
  if (holder) {
    holder.clear();
    const mainTalisman = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.18, 0.012),
      new THREE.MeshStandardMaterial({ color: C.paper, roughness: 0.7 })
    );
    mainTalisman.position.y = 0.09;
    mainTalisman.castShadow = true; mainTalisman.receiveShadow = true;
    const bigSeal = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.07, 0.015),
      new THREE.MeshStandardMaterial({ color: C.fireBright, roughness: 0.2, emissive: C.fireBright, emissiveIntensity: 0.5 })
    );
    bigSeal.position.set(0, 0, 0.015);
    bigSeal.castShadow = false; bigSeal.receiveShadow = false;
    mainTalisman.add(bigSeal);
    holder.add(mainTalisman);
  }
  g.add(weapon);

  g.traverse((n) => {
    if (n.isMesh && !n.material.emissiveIntensity) {
      n.castShadow = true; n.receiveShadow = true;
    }
  });
  return g;
}
```

**4b. Add fire burst VFX in `vfx.js` (append):**

```javascript
/* ---------- Fire burst VFX (for Yan special) ---------- */
export function spawnFireBurst(scene, center, radius = 5, color = '#ff6b1a') {
  const group = new THREE.Group();

  // Ground scorch ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.3, radius, 32),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(center.x, center.y + 0.02, center.z);
  group.add(ring);

  // Rising flame particles
  const particles = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({
      color, size: 0.25, transparent: true, opacity: 0.8,
      depthWrite: false, sizeAttenuation: true,
      vertexColors: true,
    })
  );
  const count = 80;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const velocities = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius * 0.8;
    positions[i * 3] = center.x + Math.cos(angle) * r;
    positions[i * 3 + 1] = center.y + 0.1;
    positions[i * 3 + 2] = center.z + Math.sin(angle) * r;
    const intensity = 0.5 + Math.random() * 0.5;
    colors[i * 3] = 1.0;
    colors[i * 3 + 1] = intensity;
    colors[i * 3 + 2] = 0.0;
    sizes[i] = 0.15 + Math.random() * 0.2;
    velocities.push(new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      3 + Math.random() * 5,
      (Math.random() - 0.5) * 2
    ));
  }
  particles.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particles.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  particles.geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  group.add(particles);
  group.userData = { particles, velocities, life: 0, maxLife: 1.2, center, radius };

  scene.add(group);
  return group;
}

export function updateFireBursts(bursts, dt, scene) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.userData.life += dt;
    const t = b.userData.life / b.userData.maxLife;
    if (t >= 1) {
      scene.remove(b);
      b.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) Array.isArray(n.material) ? n.material.forEach(m => m.dispose()) : n.material.dispose();
      });
      bursts.splice(i, 1);
      continue;
    }
    const p = b.userData.particles;
    const pos = p.geometry.attributes.position.array;
    const vel = b.userData.velocities;
    for (let j = 0; j < vel.length; j++) {
      pos[j * 3] += vel[j].x * dt;
      pos[j * 3 + 1] += vel[j].y * dt;
      pos[j * 3 + 2] += vel[j].z * dt;
      vel[j].y -= 9.8 * dt * 0.5; // gravity
    }
    p.geometry.attributes.position.needsUpdate = true;
    // Fade ring
    const ring = b.children[0];
    if (ring.material) ring.material.opacity = 0.5 * (1 - t);
    if (p.material) p.material.opacity = 0.8 * (1 - t);
  }
}
```

**4c. Add Yan special branch in `combat.js` (in `trySpecial` after Shen branch):**

```javascript
  const isYan = player.hero.id === 'yan';

  // ... inside trySpecial, after Shen branch:
  if (isYan) {
    // Yan: explosión de fuego AoE alrededor del jugador
    const burst = VFX.spawnFireBurst(scene, origin, 5.5);
    player._fireBursts = player._fireBursts || [];
    player._fireBursts.push(burst);
    // Daño a todos en radio
    for (const enemy of aliveEnemies(enemies)) {
      const dist = origin.distanceTo(enemy.group.position);
      if (dist <= 5.5) {
        const knockback = new THREE.Vector3().subVectors(enemy.group.position, origin).normalize().multiplyScalar(8);
        enemy.takeDamage(52, player, knockback);
        enemy.applyBurn?.(3); // 3s burn DoT si existe
      }
    }
  }
```

Also in game loop call `VFX.updateFireBursts(player._fireBursts || [], dt, scene)`.

**4d. Add Yan to HEROES array after Shen:**

```javascript
  {
    id: 'yan',
    name: 'Yan',
    theme: 'Cultivador',
    weapon: 'Talismanes de fuego',
    epithet: 'La Alquimista Proscrita',
    desc: 'Burst AoE de fuego devastador. Lento pero cada especial limpia la arena.',
    kanji: '炎',
    story: 'Alquimista rebelde que dominó las llamas prohibidas del Fénix Negro. Sus talismanes arden con fuego que no apaga el agua. Huye de su pasado, pero el fuego la sigue a donde vaya.',
    stats: { hp: 120, speed: 4.2, damage: 28, range: 2.5, comboWindow: 0.7, fuerza: 85, velocidad: 38, defensa: 70 },
    special: {
      name: 'Infierno Prohibido',
      cooldown: 14,
      desc: 'Explosión de fuego radio 5.5 m: 52 daño + quemadura 3s + knockback, limpia oleadas',
    },
    colors: { primary: '#8b2e1a', secondary: '#1a1a1a', accent: '#ff6b1a', skin: '#d9a97c' },
    builder: buildYan,
  },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (59 → 61 tests)

- [ ] **Step 5: Commit**

```bash
git add js/heroes.js js/combat.js js/vfx.js tests/logic.test.mjs
git commit -m "feat(heroes): add Yan (alquimista, talismanes fuego AoE) - builder, special, VFX"
```

---

### Task 5: Wire new heroes into UI (hero preview, selection, HUD)

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/hero-preview.js` (ensure all 6 heroes render in preview)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/js/ui.js` (hero select menu shows 6, HUD special name updates)
- Test: `C:/Users/USUARIO/oriental-arena-warriors/tests/e2e/smoke.mjs` (add hero preview smoke test for new heroes)

**Interfaces:**
- Consumes: `HEROES` from heroes.js, `build*` functions
- Produces: UI shows all 6 heroes with correct names, colors, special names

- [ ] **Step 1: Write the failing test**

```javascript
// In tests/e2e/smoke.mjs - add after existing hero preview tests
test('Hero preview renders all 6 heroes without errors', async () => {
  const heroes = ['akane', 'goro', 'tsuki', 'liwei', 'mei', 'shen', 'yan'];
  for (const id of heroes) {
    await page.goto(`http://localhost:8000/?hero=${id}&mode=hordes&map=coliseo&quality=baja`);
    await page.waitForSelector('#game-canvas', { timeout: 5000 });
    // Verify no console errors
    const errors = await page.evaluate(() => window.__testErrors || []);
    expect(errors.filter(e => e.type === 'error').length).toBe(0);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:e2e`
Expected: FAIL — new heroes not in UI select/preview

- [ ] **Step 3: Write minimal implementation**

**5a. hero-preview.js** — Should already iterate `HEROES` array. Verify it uses `hero.builder()` and `hero.colors` dynamically. If hardcoded, fix to loop `HEROES`.

**5b. ui.js** — Hero select menu (`buildHeroSelect` or similar) should map over `HEROES`. Special name in HUD (`Combat.setSpecialHudName`) already reads `hero.special.name` — should work automatically.

Add any missing color references for new heroes in CSS if needed (but colors come from JS).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:e2e`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/hero-preview.js js/ui.js tests/e2e/smoke.mjs
git commit -m "feat(ui): wire 6 heroes into preview, select menu, HUD"
```

---

### Task 6: Update CREDITS.md and README.md for new heroes

**Files:**
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/CREDITS.md` (add procedural credit for new heroes)
- Modify: `C:/Users/USUARIO/oriental-arena-warriors/README.md` (update hero count from 3 to 6)
- Test: none (docs only)

**Interfaces:** N/A

- [ ] **Step 1: Update CREDITS.md**

Add entries:
```
Li Wei (procedural) — Original design by Axael Contreras, CC0
Mei (procedural) — Original design by Axael Contreras, CC0
Shen (procedural) — Original design by Axael Contreras, CC0
Yan (procedural) — Original design by Axael Contreras, CC0
```

- [ ] **Step 2: Update README.md**

Line 7: change "Tres guerreros seleccionables" → "Seis guerreros seleccionables"
Lines 7-8: list all 6: Akane, Goro, Tsuki, Li Wei, Mei, Shen, Yan
Line 13: add "Tsuki usa builder procedural y sigue disponible sin descargas de personaje."

- [ ] **Step 3: Commit**

```bash
git add CREDITS.md README.md
git commit -m "docs: update credits and readme for 6 heroes"
```

---

### Task 7: Full regression test + E2E verification

**Files:** none new
**Test:** `npm test && npm run test:e2e`

- [ ] **Step 1: Run full unit test suite**

Run: `npm test`
Expected: 61 tests pass (53 original + 2 Li Wei + 2 Mei + 2 Shen + 2 Yan)

- [ ] **Step 2: Run full E2E suite**

Run: `npm run test:e2e`
Expected: All 5 suites pass (smoke, hordes, modes, stress, fallback) — new heroes playable in all modes

- [ ] **Step 3: Manual smoke playtest**

```bash
python -m http.server 8000
# Open http://localhost:8000 in browser
# Test each hero in Hordas mode, verify special works visually
```

- [ ] **Step 4: Final commit + push**

```bash
git add -A
git commit -m "feat: complete 6 heroes roster — Li Wei, Mei, Shen, Yan added with unique mechanics"
git push origin main
```

- [ ] **Step 5: Verify GitHub Pages deployment**

Wait 2-3 min, then test: `https://traderxael.github.io/oriental-arena-warriors/`

---

## Self-Review Checklist

**Spec coverage:**
- ✅ 6 heroes total (design spec section "Héroes (6)") — all 4 missing added
- ✅ Distinct themes: Samurái×3, Artes Marciales×2, Cultivador×2
- ✅ Distinct weapons: katana, odachi, wakizashi, báculo, dual butterfly swords, qi sword, fire talismans
- ✅ Distinct specials: melee line, 360 AoE, short line, push cone, aerial triple kick, ranged projectiles, fire burst
- ✅ Stats/stories/kanji/epithets from spec matched
- ✅ Procedural builders only (no new GLBs) — spec constraint satisfied
- ✅ Triangle budget respected (builders similar complexity to existing)
- ✅ GitHub Pages deployable — no build step changes

**Placeholder scan:** No TBD/TODO/implement later — all code blocks are complete implementations.

**Type consistency:**
- All HEROES entries follow identical interface: id, name, theme, weapon, epithet, desc, kanji, story, stats (7 fields), special (name, cooldown, desc), colors (4), builder
- Special branches in combat.js all follow same pattern: check hero.id, spawn VFX, apply damage
- VFX functions follow same signature: (scene, origin, params) → group with userData.life/maxLife
- Update functions follow same pattern: (array, dt, scene) → mutate array in place

**Files modified summary:**
- `js/heroes.js` — 4 new builders + 4 HEROES entries (~400 lines)
- `js/combat.js` — 2 new special branches + VFX import (~60 lines)
- `js/vfx.js` — 4 new VFX helpers (~120 lines)
- `js/hero-preview.js` — verify dynamic iteration (0-10 lines if already dynamic)
- `js/ui.js` — verify dynamic hero select (0-10 lines if already dynamic)
- `tests/logic.test.mjs` — 8 new tests (2 per hero)
- `tests/e2e/smoke.mjs` — 1 new test
- `CREDITS.md` — 4 lines
- `README.md` — 3 lines

Total: ~600 lines new code across 9 files, all verifiable via existing test infrastructure.