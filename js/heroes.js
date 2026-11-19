/* ============================================================
   heroes.js — Héroes jugables: Akane, Goro, Tsuki, Li Wei, Mei, Shen y Yan

   Interfaz pública:
     HEROES            — array con los 7 héroes completos:
                         { id, name, theme, weapon, story, epithet, desc,
                           kanji, stats: { hp, speed, damage, range,
                                           comboWindow, fuerza, velocidad,
                                           defensa },
                           special: { name, cooldown, desc },
                           colors: { primary, secondary, accent, skin },
                           builder }
     buildAkane()      — THREE.Group procedural (~1.8 m), castShadow
     buildGoro()       — idem, más ancho, armadura azul/acero
     buildTsuki()      — conejo samurái procedural con armadura jade
     buildLiWei()      — monje de Shaolin procedural con túnica naranja y báculo
    buildMei()        — luchadora de wushu procedural con espadas de mariposa duales
     buildShen()       — cultivador xianxia procedural con espada de qi flotante
     buildYan()        — alquimista procedural con talismanes de fuego orbitando

   Arma: si existe assets/props/katana.glb se carga vía Assets.loadGLB
   (que nunca rechaza: cae a la katana/odachi procedural) y sustituye
   al arma procedural en caliente. La orientación del GLB es desconocida,
   así que se alinea su eje más largo a Y y se centra en el pivote.

   Módulo ES: importa THREE desde el CDN fijado a 0.160.0 (import map).
   ============================================================ */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Assets } from './assets.js';

const KATANA_GLB = 'assets/props/katana.glb';
const SHARED_WEAPON_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.72 });
SHARED_WEAPON_MAT.userData = { shared: true };

function bakeSingleMeshWeapon(sourceRoot) {
  try {
    sourceRoot.updateMatrixWorld(true);
    const parts = [];
    sourceRoot.traverse((n) => {
      if (!n || !n.isMesh || !n.geometry) return;
      const g = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone();
      g.applyMatrix4(n.matrixWorld);
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      }
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      const count = g.getAttribute('position').count;
      const mat = Array.isArray(n.material) ? n.material[0] : n.material;
      const col = (mat && mat.color) ? mat.color : new THREE.Color('#cfd2d6');
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(g);
    });
    if (!parts.length) return sourceRoot;
    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    merged.userData = { shared: false };
    const single = new THREE.Mesh(merged, SHARED_WEAPON_MAT);
    single.castShadow = false;
    single.receiveShadow = false;
    return single;
  } catch (_err) {
    sourceRoot.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = false; } });
    return sourceRoot;
  }
}

/* ---------- Materiales y helpers ---------- */

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.08, ...opts });
}

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function mesh(geo, color, opts) {
  return shadowed(new THREE.Mesh(geo, std(color, opts)));
}

/** Rota `obj` para que su eje más largo quede alineado con Y. */
function alignLongestAxisToY(obj) {
  const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  if (size.y >= size.x && size.y >= size.z) return;
  if (size.x >= size.z) obj.rotation.z = Math.PI / 2;
  else obj.rotation.x = -Math.PI / 2;
}

/**
 * Carga el GLB de katana y lo sustituye dentro del pivote `holder`
 * (un Group con userData.weaponLength en metros). Nunca lanza:
 * Assets.loadGLB ya cae al fallback procedural; aquí además se envuelve
 * todo en try/catch por defensa en profundidad.
 */
function attachWeaponGLB(group, weaponLength) {
  Assets.loadGLB(KATANA_GLB, () => buildKatanaMesh(weaponLength)).then((glb) => {
    try {
      const holder = group.getObjectByName('weapon');
      if (!holder) return;
      alignLongestAxisToY(glb);
      const box = new THREE.Box3().setFromObject(glb);
      const size = box.getSize(new THREE.Vector3());
      const len = Math.max(size.x, size.y, size.z);
      if (len > 0.001) glb.scale.setScalar(glb.scale.x * (weaponLength / len));
      // Empuñadura (extremo min.y) en la palma; la hoja se proyecta hacia +Y
      const centered = new THREE.Box3().setFromObject(glb);
      const c = centered.getCenter(new THREE.Vector3());
      glb.position.set(-c.x, -centered.min.y - weaponLength * 0.14, -c.z);
      const baked = bakeSingleMeshWeapon(glb);
      Assets.disposeObject(glb);
      Assets.disposeObject(holder);
      holder.clear();
      holder.add(baked);
    } catch (err) {
      console.warn('heroes: no se pudo aplicar el GLB de katana (' +
        (err && err.message ? err.message : err) + '). Se mantiene el arma procedural.');
    }
  });
}

/* ---------- Arma procedural (fallback / inicial) ---------- */

/**
 * Katana/odachi procedural a lo largo de Y, con la empuñadura
 * centrada en el origen del pivote. `bladeLength` en metros.
 */
function buildKatanaMesh(bladeLength) {
  const g = new THREE.Group();
  const gripLen = bladeLength * 0.26;
  const bladeLen = bladeLength * 0.74;
  const bladeW = bladeLength > 1.3 ? 0.075 : 0.052;
  const steel = '#d8d8dc';
  const steelDark = '#9a9aa2';

  // Hoja: caja achatada + lomo más oscuro
  const blade = mesh(new THREE.BoxGeometry(bladeW, bladeLen, 0.016), steel, { roughness: 0.32, metalness: 0.85 });
  blade.position.y = gripLen * 0.62 + bladeLen / 2;
  const spine = mesh(new THREE.BoxGeometry(bladeW * 0.32, bladeLen, 0.02), steelDark, { roughness: 0.4, metalness: 0.8 });
  spine.position.set(bladeW * 0.32, blade.position.y, 0);
  // Punta biselada
  const tip = mesh(new THREE.ConeGeometry(bladeW * 0.62, bladeW * 1.6, 4), steel, { roughness: 0.3, metalness: 0.85 });
  tip.scale.z = 0.32;
  tip.position.y = gripLen * 0.62 + bladeLen + bladeW * 0.72;

  // Tsuba (guardamano) y tsuka (empuñadura)
  const tsuba = mesh(new THREE.CylinderGeometry(bladeW * 1.35, bladeW * 1.35, 0.028, 14), '#d4af37', { roughness: 0.35, metalness: 0.75 });
  tsuba.position.y = gripLen * 0.62 + 0.014;
  const tsuka = mesh(new THREE.CylinderGeometry(bladeW * 0.62, bladeW * 0.68, gripLen, 10), '#241a12', { roughness: 0.75 });
  tsuka.position.y = gripLen * 0.31;
  // Filetes dorados de la empuñadura
  [-0.28, 0, 0.28].forEach((off, i) => {
    const wrap = mesh(new THREE.TorusGeometry(bladeW * 0.68, 0.008, 6, 12), i === 1 ? '#d4af37' : '#3a2c1c', { roughness: 0.5, metalness: 0.4 });
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = gripLen * (0.31 + off) + gripLen * 0.0;
    g.add(wrap);
  });
  const pommel = mesh(new THREE.CylinderGeometry(bladeW * 0.72, bladeW * 0.72, 0.03, 10), '#d4af37', { roughness: 0.35, metalness: 0.75 });
  pommel.position.y = 0.015;

  g.add(blade, spine, tip, tsuba, tsuka, pommel);
  // El pivote entrega el arma centrada en la mano (origen = mitad de la empuñadura)
  const wrapper = new THREE.Group();
  wrapper.add(g);
  g.position.y = -(gripLen * 0.31);
  return wrapper;
}

/** Pivote de arma nacido en la mano derecha; el GLB lo sustituye in situ. */
function createWeaponPivot(weaponLength, x, y, z, rotZ) {
  const holder = new THREE.Group();
  holder.name = 'weapon';
  holder.userData.weaponLength = weaponLength;
  holder.position.set(x, y, z);
  holder.rotation.z = rotZ;
  const procedural = buildKatanaMesh(weaponLength);
  holder.add(procedural);
  return holder;
}

/* ---------- Partes comunes ---------- */

function buildLegs(hipY, legRadius, legColor, sandalColor) {
  const legs = new THREE.Group();
  [-1, 1].forEach((side) => {
    const leg = mesh(new THREE.CylinderGeometry(legRadius, legRadius * 1.15, hipY, 10), legColor);
    leg.position.set(side * (legRadius + 0.06), hipY / 2 + 0.09, 0);
    const sandal = mesh(new THREE.BoxGeometry(legRadius * 2.1, 0.07, legRadius * 3.1), sandalColor);
    sandal.position.set(side * (legRadius + 0.06), 0.035, 0.05);
    legs.add(leg, sandal);
  });
  return legs;
}

function buildTorso(torsoColor, radiusTop, radiusBottom, height, y) {
  const torso = mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 12), torsoColor, { roughness: 0.72 });
  torso.position.y = y;
  return torso;
}

function buildHead(skin, y, radius) {
  const head = mesh(new THREE.SphereGeometry(radius, 14, 12), skin, { roughness: 0.65 });
  head.position.y = y;
  return head;
}

function buildTopknot(y) {
  const knot = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 8), '#141210');
  knot.position.y = y;
  const base = mesh(new THREE.SphereGeometry(0.1, 10, 8), '#141210', { roughness: 0.55 });
  base.scale.set(1, 0.62, 1);
  base.position.y = y - 0.075;
  return [base, knot];
}

/* ---------- Builders de héroe ---------- */

function buildAkane() {
  const g = new THREE.Group();
  g.name = 'hero:akane';

  const C = { armor: '#a0342c', armorDark: '#5c1f1a', black: '#1a1a1a', gold: '#d4af37', skin: '#e8b187', straw: '#c8a95c', cloth: '#2a2a30' };

  // Piernas: hakama oscuro + sandalias de paja
  g.add(buildLegs(0.78, 0.095, C.cloth, '#7a6544'));

  // Torso: armadura lacada roja con placa negra y filete dorado
  const torsoY = 1.12;
  g.add(buildTorso(C.armor, 0.235, 0.31, 0.66, torsoY));
  const cuirass = mesh(new THREE.BoxGeometry(0.34, 0.4, 0.07), C.black, { roughness: 0.5, metalness: 0.2 });
  cuirass.position.set(0, torsoY + 0.04, 0.245);
  const cuirassTrim = mesh(new THREE.BoxGeometry(0.35, 0.045, 0.075), C.gold, { roughness: 0.35, metalness: 0.7 });
  cuirassTrim.position.set(0, torsoY - 0.17, 0.246);
  g.add(cuirass, cuirassTrim);
  // Cinturón (obi) dorado
  const obi = mesh(new THREE.CylinderGeometry(0.295, 0.3, 0.1, 12), C.gold, { roughness: 0.4, metalness: 0.55 });
  obi.position.y = 0.8;
  g.add(obi);

  // Hombreras (sode) rojas con canto dorado
  [-1, 1].forEach((side) => {
    const sode = mesh(new THREE.BoxGeometry(0.15, 0.3, 0.3), C.armorDark, { roughness: 0.6 });
    sode.position.set(side * 0.33, 1.33, 0);
    sode.rotation.z = side * 0.18;
    const sodeTrim = mesh(new THREE.BoxGeometry(0.16, 0.05, 0.31), C.gold, { roughness: 0.4, metalness: 0.6 });
    sodeTrim.position.set(side * 0.345, 1.19, 0);
    sodeTrim.rotation.z = side * 0.18;
    g.add(sode, sodeTrim);
  });

  // Brazos: mangas rojas, antebrazos negros
  [-1, 1].forEach((side) => {
    const sleeve = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.34, 8), C.armor, { roughness: 0.65 });
    sleeve.position.set(side * 0.31, 1.18, 0);
    sleeve.rotation.z = side * 0.28;
    const fore = mesh(new THREE.CylinderGeometry(0.058, 0.065, 0.3, 8), C.black);
    fore.position.set(side * 0.4, 0.9, 0.05);
    fore.rotation.z = side * 0.14;
    g.add(sleeve, fore);
  });

  // Cabeza + rostro + moño + kasa (sombrero de paja)
  g.add(buildHead(C.skin, 1.53, 0.165));
  g.add(...buildTopknot(1.705));
  const kasa = mesh(new THREE.ConeGeometry(0.35, 0.17, 18), C.straw, { roughness: 0.95 });
  kasa.position.y = 1.665;
  const kasaRim = mesh(new THREE.TorusGeometry(0.345, 0.018, 6, 20), '#a8853e', { roughness: 0.9 });
  kasaRim.rotation.x = Math.PI / 2;
  kasaRim.position.y = 1.582;
  g.add(kasa, kasaRim);

  // Katana en la mano derecha (empuñadura centrada, hoja al aire en diagonal)
  const weapon = createWeaponPivot(1.06, 0.42, 0.98, 0.08, -0.62);
  g.add(weapon);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  attachWeaponGLB(g, 1.06);
  return g;
}

function buildGoro() {
  const g = new THREE.Group();
  g.name = 'hero:goro';

  const C = { armor: '#3f4f63', armorDark: '#2c3848', steel: '#6b7b8d', steelLight: '#8b9bab', black: '#1a1a1a', gold: '#d4af37', skin: '#d9a97c', cloth: '#22262e' };

  // Piernas más gruesas
  g.add(buildLegs(0.8, 0.12, C.cloth, '#4c4034'));

  // Torso masivo: armadura azul/acero
  const torsoY = 1.14;
  g.add(buildTorso(C.armor, 0.32, 0.4, 0.72, torsoY));
  const cuirass = mesh(new THREE.BoxGeometry(0.46, 0.44, 0.09), C.steel, { roughness: 0.38, metalness: 0.65 });
  cuirass.position.set(0, torsoY + 0.05, 0.32);
  const cuirassTrim = mesh(new THREE.BoxGeometry(0.47, 0.05, 0.1), C.gold, { roughness: 0.35, metalness: 0.7 });
  cuirassTrim.position.set(0, torsoY - 0.19, 0.325);
  g.add(cuirass, cuirassTrim);
  // Kusazuri (placas faldón)
  for (let i = -1; i <= 1; i += 1) {
    const skirt = mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), C.armorDark, { roughness: 0.6, metalness: 0.25 });
    skirt.position.set(i * 0.19, 0.77, 0.32);
    skirt.rotation.x = 0.22;
    g.add(skirt);
  }
  const obi = mesh(new THREE.CylinderGeometry(0.385, 0.395, 0.11, 12), C.black, { roughness: 0.6 });
  obi.position.y = 0.84;
  g.add(obi);

  // Hombreras grandes de acero
  [-1, 1].forEach((side) => {
    const sode = mesh(new THREE.BoxGeometry(0.2, 0.34, 0.36), C.armorDark, { roughness: 0.45, metalness: 0.4 });
    sode.position.set(side * 0.44, 1.38, 0);
    sode.rotation.z = side * 0.15;
    const rivet = mesh(new THREE.SphereGeometry(0.03, 8, 6), C.gold, { roughness: 0.3, metalness: 0.75 });
    rivet.position.set(side * 0.5, 1.28, 0.19);
    g.add(sode, rivet);
  });

  // Brazos gruesos
  [-1, 1].forEach((side) => {
    const sleeve = mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.36, 8), C.armor, { roughness: 0.6, metalness: 0.2 });
    sleeve.position.set(side * 0.42, 1.2, 0);
    sleeve.rotation.z = side * 0.3;
    const fore = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.32, 8), C.steel, { roughness: 0.4, metalness: 0.55 });
    fore.position.set(side * 0.53, 0.92, 0.06);
    fore.rotation.z = side * 0.16;
    g.add(sleeve, fore);
  });

  // Cabeza + hachimaki blanco + moño
  g.add(buildHead(C.skin, 1.56, 0.175));
  const hachimaki = mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.075, 12), '#f3e9d2', { roughness: 0.85 });
  hachimaki.position.y = 1.63;
  g.add(hachimaki);
  g.add(...buildTopknot(1.745));

  // Odachi (gran katana) en la mano derecha
  const weapon = createWeaponPivot(1.5, 0.55, 1.0, 0.1, -0.72);
  g.add(weapon);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  attachWeaponGLB(g, 1.5);
  return g;
}

/** Conejo samurái con armadura jade, pañuelo bermellón y wakizashi. */
function buildTsuki() {
  const g = new THREE.Group();
  g.name = 'hero:tsuki';

  const C = {
    fur: '#e5ddc9', furLight: '#f5eddf', ear: '#bd7770',
    jade: '#32665a', jadeDark: '#20473f', black: '#262923',
    gold: '#d4af37', red: '#a0342c', skin: '#dfb9a1', sandal: '#756147',
  };

  // Hakama, grebas y torso de samurái, en la misma escala que Akane.
  g.add(buildLegs(0.72, 0.09, C.black, C.sandal));
  const torsoY = 1.02;
  g.add(buildTorso(C.jade, 0.21, 0.28, 0.56, torsoY));
  const cuirass = mesh(new THREE.BoxGeometry(0.34, 0.34, 0.07), C.jadeDark, { roughness: 0.58, metalness: 0.22 });
  cuirass.position.set(0, torsoY + 0.02, 0.225);
  const crest = mesh(new THREE.SphereGeometry(0.055, 8, 6), C.gold, { roughness: 0.35, metalness: 0.7 });
  crest.scale.set(1, 1.25, 0.25);
  crest.position.set(0, torsoY + 0.04, 0.27);
  const obi = mesh(new THREE.CylinderGeometry(0.275, 0.29, 0.09, 12), C.red, { roughness: 0.72 });
  obi.position.y = 0.75;
  g.add(cuirass, crest, obi);

  // Placas pequeñas para que conserve la silueta de guerrero del elenco.
  [-1, 1].forEach((side) => {
    const sode = mesh(new THREE.BoxGeometry(0.14, 0.24, 0.25), C.jadeDark, { roughness: 0.62 });
    sode.position.set(side * 0.29, 1.23, 0);
    sode.rotation.z = side * 0.16;
    const sleeve = mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.3, 8), C.jade, { roughness: 0.72 });
    sleeve.position.set(side * 0.32, 1.12, 0);
    sleeve.rotation.z = side * 0.24;
    const forearm = mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.25, 8), C.fur);
    forearm.position.set(side * 0.39, 0.89, 0.04);
    forearm.rotation.z = side * 0.14;
    g.add(sode, sleeve, forearm);
  });

  // Cabeza de conejo: hocico, ojos y bigotes al frente (+Z).
  const head = mesh(new THREE.SphereGeometry(0.16, 14, 12), C.furLight, { roughness: 0.78 });
  head.scale.set(1.04, 0.96, 0.92);
  head.position.set(0, 1.43, 0.015);
  g.add(head);
  const muzzle = mesh(new THREE.SphereGeometry(0.055, 10, 8), C.fur, { roughness: 0.82 });
  muzzle.scale.set(1.35, 0.72, 0.75);
  muzzle.position.set(0, 1.39, 0.15);
  const nose = mesh(new THREE.SphereGeometry(0.025, 8, 6), C.ear, { roughness: 0.68 });
  nose.scale.set(1.15, 0.72, 0.7);
  nose.position.set(0, 1.43, 0.2);
  g.add(muzzle, nose);
  [-1, 1].forEach((side) => {
    const eye = mesh(new THREE.SphereGeometry(0.022, 8, 6), C.black, { roughness: 0.34 });
    eye.position.set(side * 0.075, 1.47, 0.145);
    const whisker = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), '#b9ad99', { roughness: 0.9 });
    whisker.rotation.z = Math.PI / 2;
    whisker.position.set(side * 0.13, 1.385, 0.15);
    g.add(eye, whisker);
  });

  // Orejas largas con interior rosado y una pequeña cola redonda.
  [-1, 1].forEach((side) => {
    const ear = mesh(new THREE.SphereGeometry(0.09, 12, 10), C.furLight, { roughness: 0.82 });
    ear.scale.set(0.68, 2.35, 0.55);
    ear.position.set(side * 0.095, 1.77, -0.015);
    ear.rotation.z = -side * 0.13;
    const inner = mesh(new THREE.SphereGeometry(0.06, 10, 8), C.ear, { roughness: 0.86 });
    inner.scale.set(0.42, 1.8, 0.22);
    inner.position.set(side * 0.095, 1.77, 0.036);
    inner.rotation.z = -side * 0.13;
    g.add(ear, inner);
  });
  const tail = mesh(new THREE.SphereGeometry(0.085, 10, 8), C.furLight, { roughness: 0.85 });
  tail.position.set(0, 0.76, -0.28);
  g.add(tail);

  const weapon = createWeaponPivot(0.82, 0.41, 0.93, 0.08, -0.62);
  g.add(weapon);
  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  attachWeaponGLB(g, 0.82);
  return g;
}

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
  const sash = mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.1, 12), C.black, { roughness: 0.7 });
  sash.position.y = 0.8;
  g.add(sash);

  // Hombreras simples (mangas anchas)
  [-1, 1].forEach((side) => {
    const sleeve = mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.36, 8), C.robe, { roughness: 0.65 });
    sleeve.position.set(side * 0.32, 1.18, 0);
    sleeve.rotation.z = side * 0.25;
    const fore = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.3, 8), C.skin, { roughness: 0.65 });
    fore.position.set(side * 0.4, 0.88, 0.05);
    fore.rotation.z = side * 0.12;
    g.add(sleeve, fore);
  });

  // Cabeza: rapado + cuentas de oración (mala sobre el pecho).
  // Nota: el brief ubicaba el anillo en y=1.58/r=0.12, que queda ENTERAMENTE
  // dentro de la cabeza (r=0.165 en y=1.52) y era invisible; se apoya sobre
  // la túnica (r torso ≈ 0.2475 en y=1.34) para que las cuentas se vean.
  g.add(buildHead(C.skin, 1.52, 0.165));
  const beads = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const bead = mesh(new THREE.SphereGeometry(0.018, 8, 6), '#2a2a2a', { roughness: 0.3 });
    const angle = (i / 12) * Math.PI * 2;
    bead.position.set(Math.sin(angle) * 0.265, 1.34, Math.cos(angle) * 0.265);
    beads.add(bead);
  }
  g.add(beads);

  // Báculo en mano derecha (más largo que katana). El pivote nace con la
  // katana procedural; se libera y se sustituye por el báculo (sin GLB:
  // attachWeaponGLB no se llama aquí para no convertir el báculo en katana).
  const weapon = createWeaponPivot(1.6, 0.45, 1.0, 0.08, -0.55);
  const holder = weapon.getObjectByName('weapon');
  if (holder) {
    Assets.disposeObject(holder);
    holder.clear();
    const staff = mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.6, 10), C.wood, { roughness: 0.6, metalness: 0.1 });
    staff.position.y = 0.8;
    const tip = mesh(new THREE.ConeGeometry(0.045, 0.12, 8), C.woodDark, { roughness: 0.5, metalness: 0.15 });
    tip.position.y = 1.66;
    holder.add(staff, tip);
    holder.userData.weaponLength = 1.6;
  }
  g.add(weapon);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  return g;
}

/* ---------- Mei: Wushu callejera, espadas de mariposa dobles ---------- */

/**
 * Espada de mariposa procedural (hoja ancha y corta + guarda en D).
 * Empuñadura centrada en el origen del pivote; la hoja se proyecta hacia +Y.
 * Sustituye a la katana del fallback (mismo patrón que el báculo de Li Wei).
 */
function buildButterflySword() {
  const g = new THREE.Group();
  const steel = '#c8c8d0';
  const steelDark = '#9a9aa2';
  const gold = '#d4af37';
  // Hoja ancha y corta con lomo más oscuro y punta biselada
  const blade = mesh(new THREE.BoxGeometry(0.085, 0.38, 0.013), steel, { roughness: 0.3, metalness: 0.85 });
  blade.position.y = 0.27;
  const spine = mesh(new THREE.BoxGeometry(0.028, 0.38, 0.017), steelDark, { roughness: 0.4, metalness: 0.8 });
  spine.position.set(0.03, 0.27, 0);
  const tip = mesh(new THREE.ConeGeometry(0.05, 0.09, 4), steel, { roughness: 0.3, metalness: 0.85 });
  tip.scale.z = 0.3;
  tip.position.y = 0.505;
  // Guarda en D (medio aro que envuelve la mano) + crossbar
  const guard = mesh(new THREE.TorusGeometry(0.065, 0.011, 6, 12, Math.PI), gold, { roughness: 0.35, metalness: 0.75 });
  guard.rotation.x = Math.PI / 2;
  guard.position.y = 0.075;
  const crossbar = mesh(new THREE.BoxGeometry(0.13, 0.018, 0.02), steelDark, { roughness: 0.4, metalness: 0.7 });
  crossbar.position.y = 0.075;
  // Empuñadura y pomo
  const grip = mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.15, 8), '#241a12', { roughness: 0.75 });
  const pommel = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 8), gold, { roughness: 0.35, metalness: 0.75 });
  pommel.position.y = -0.08;
  g.add(blade, spine, tip, guard, crossbar, grip, pommel);
  return g;
}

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
  const embroidery = mesh(new THREE.BoxGeometry(0.32, 0.04, 0.06), C.gold, { roughness: 0.3, metalness: 0.6 });
  embroidery.position.set(0, torsoY + 0.02, 0.24);
  g.add(embroidery);
  const obi = mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.08, 12), C.gold, { roughness: 0.4, metalness: 0.5 });
  obi.position.y = 0.78;
  g.add(obi);

  // Brazos: mangas anchas flotantes
  [-1, 1].forEach((side) => {
    const sleeve = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.32, 8), C.silk, { roughness: 0.6 });
    sleeve.position.set(side * 0.3, 1.16, 0);
    sleeve.rotation.z = side * 0.3;
    const fore = mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.28, 8), C.skin, { roughness: 0.65 });
    fore.position.set(side * 0.38, 0.88, 0.04);
    fore.rotation.z = side * 0.15;
    g.add(sleeve, fore);
  });

  // Cabeza: coleta alta + horquillas
  g.add(buildHead(C.skin, 1.48, 0.155));
  const ponytail = mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.35, 8), C.black, { roughness: 0.4 });
  ponytail.position.set(0, 1.58, -0.08);
  ponytail.rotation.x = 0.15;
  g.add(ponytail);
  // Horquillas doradas
  [-1, 1].forEach((side) => {
    const pin = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 6), C.gold, { roughness: 0.2, metalness: 0.8 });
    pin.position.set(side * 0.08, 1.52, 0.12);
    pin.rotation.x = -0.2;
    g.add(pin);
  });

  // DOS espadas de mariposa (pivotes izquierdo + derecho). El pivote nace
  // con la katana procedural; se libera y se sustituye por la espada de
  // mariposa (sin GLB: attachWeaponGLB sólo busca 'weapon' y no se llama
  // aquí para no cargar assets en un héroe de armas duales).
  const weaponL = createWeaponPivot(0.65, -0.38, 0.9, 0.06, 0.55);
  weaponL.name = 'weaponL';
  const weaponR = createWeaponPivot(0.65, 0.38, 0.9, 0.06, -0.55);
  weaponR.name = 'weaponR';
  for (const holder of [weaponL, weaponR]) {
    Assets.disposeObject(holder);
    holder.clear();
    holder.add(buildButterflySword());
    holder.userData.weaponLength = 0.65;
  }
  g.add(weaponL, weaponR);

  g.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  return g;
}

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

  // Sombras en todo menos en la energía emisiva (hoja/punta ya llevan
  // castShadow=false a propósito). Nota: el brief comprobaba
  // !emissiveIntensity, que siempre es 1 por defecto en MeshStandardMaterial
  // (no-op); se comprueba el color emisivo real.
  g.traverse((n) => {
    if (n.isMesh && !(n.material.emissive && n.material.emissive.getHex() !== 0x000000)) {
      n.castShadow = true; n.receiveShadow = true;
    }
  });
  // La espada de qi es procedural pura — no intenta cargar GLB
  // (attachWeaponGLB no se llama aquí, igual que báculo/espadas de Li Wei/Mei).
  return g;
}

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
    seal.castShadow = false; seal.receiveShadow = false;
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

  // Arma: talismán principal en mano derecha (lanza talismanes). El pivote
  // nace con la katana procedural; se libera y se sustituye por el talismán
  // (sin GLB: attachWeaponGLB no se llama aquí, igual que Li Wei/Mei/Shen).
  const weapon = createWeaponPivot(0.5, 0.4, 0.95, 0.08, -0.5);
  const holder = weapon.getObjectByName('weapon');
  if (holder) {
    Assets.disposeObject(holder);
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

  // Sombras en todo menos en los sellos de fuego emisivos (energía pura,
  // mismo criterio que la espada de qi de Shen). Nota: el brief comprobaba
  // !emissiveIntensity, que siempre es 1 por defecto en MeshStandardMaterial
  // (no-op); se comprueba el color emisivo real. El papel orbital (emissive
  // 0.2) conserva su castShadow=true explícito: es papel físico, no energía.
  g.traverse((n) => {
    if (n.isMesh && !(n.material.emissive && n.material.emissive.getHex() !== 0x000000)) {
      n.castShadow = true; n.receiveShadow = true;
    }
  });
  return g;
}

/* ---------- HEROES ---------- */

const HEROES = [
  {
    id: 'akane',
    name: 'Akane',
    theme: 'Samurái',
    weapon: 'Katana',
    epithet: 'La Ronin Exiliada',
    desc: 'Katana veloz y disciplina lunar. Daño equilibrado y la esquiva más rápida de la arena.',
    kanji: '刀',
    story: 'Ronin exiliada del clan Satsuma, Akane carga con el deshonor de un duelo que no eligió. En la arena busca redención: cada corte es un paso hacia su nombre borrado. Ligera como el viento, precisa como la luna que la vio partir.',
    stats: { hp: 100, speed: 6.2, damage: 18, range: 2.6, comboWindow: 0.55, fuerza: 70, velocidad: 88, defensa: 55 },
    special: {
      name: 'Desenvaine Relámpago',
      cooldown: 8,
      desc: 'Corte instantáneo en línea: desenvaina y atraviesa a todos los enemigos frente a ella.',
    },
    colors: { primary: '#a0342c', secondary: '#1a1a1a', accent: '#d4af37', skin: '#e8b187' },
    builder: buildAkane,
  },
  {
    id: 'goro',
    name: 'Goro',
    theme: 'Samurái',
    weapon: 'Odachi',
    epithet: 'El Último Samurái',
    desc: 'Odachi colosal y armadura de acero. Lento, pero cada tajo parte armaduras y voluntades.',
    kanji: '剛',
    story: 'Último samurái de su dominio, Goro lucha por honor tras la caída de su señor. Su odachi ha partido armaduras y corazones por igual; cada tajo es un réquiem por el mundo que lo vio nacer y juró defender hasta la muerte.',
    stats: { hp: 140, speed: 4.6, damage: 34, range: 3.0, comboWindow: 0.7, fuerza: 95, velocidad: 42, defensa: 78 },
    special: {
      name: 'Tajo Giratorio',
      cooldown: 10,
      desc: 'Giro de 360° con el odachi: daña a todos los enemigos que lo rodean.',
    },
    colors: { primary: '#3f4f63', secondary: '#1a1a1a', accent: '#d4af37', skin: '#d9a97c' },
    builder: buildGoro,
  },
  {
    id: 'tsuki',
    name: 'Tsuki',
    theme: 'Samurái',
    weapon: 'Wakizashi',
    epithet: 'El Conejo de la Luna',
    desc: 'El wakizashi tiene poco alcance, pero su paso es el más veloz de la arena.',
    kanji: '兎',
    story: 'Tsuki custodia el sendero de los cerezos bajo la luna. Sus orejas oyen el acero antes de que brille; entra, corta y desaparece entre los pétalos antes del contraataque.',
    stats: { hp: 95, speed: 6.8, damage: 16, range: 2.35, comboWindow: 0.52, fuerza: 60, velocidad: 96, defensa: 50 },
    special: {
      name: 'Corte Creciente',
      cooldown: 8,
      desc: 'Corte veloz en línea de 5,2 m que daña a todos los rivales en su trayectoria.',
    },
    colors: { primary: '#32665a', secondary: '#262923', accent: '#d4af37', skin: '#e5ddc9' },
    builder: buildTsuki,
  },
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
];

export { HEROES, buildAkane, buildGoro, buildTsuki, buildLiWei, buildMei, buildShen, buildYan };
export default HEROES;

// Acceso global de sólo lectura para depuración.
if (typeof window !== 'undefined') window.HEROES = HEROES;
