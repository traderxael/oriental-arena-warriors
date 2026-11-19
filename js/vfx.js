/* ============================================================
   vfx.js — Efectos baratos: pétalos de sakura, trail de dash, shake

   Interfaz pública:
     VFX.init(scene)          — guarda la escena (una vez)
     VFX.setPetals(n)         — reconstruye el Points de pétalos (1 draw call)
     VFX.update(dt, t)        — deriva de pétalos + fade del trail
     VFX.dashTrail(pos, dir)  — estela aditiva de 6 sprites (0.25 s)
     VFX.qiPush(pos, facing)  — onda de qi en cono de 120° (Palma de Qi):
                                sector que expande hasta 4 m y se desvanece
     VFX.phoenixKicks(pos, facing) — 3 arcos giratorios (Salto del Fénix):
                                aparecen con cada golpe aéreo (0.3/0.9/1.5 s),
                                expanden hasta 3 m, giran y se desvanecen
     VFX.qiBarrage(pos, facing) — 3 proyectiles visuales en abanico de 30°
                                (Ráfaga de Qi de Shen): viajan a 25 m/s y se
                                desvanecen en 0.6 s. SOLO visuales: el daño
                                es instantáneo en Combat.trySpecial.
     VFX.spawnFireBurst(pos, [radius]) — explosión de fuego (Infierno
                                Prohibido de Yan): anillo de 5.5 m + 80
                                llamas ascendentes que se desvanecen en
                                1.2 s. SOLO visual: el daño (burst +
                                quemadura) lo aplica Combat.
     VFX.addShake(amount)     — acumula sacudida de cámara (tope 0.6)
     VFX.applyShake(cam, dt)  — offset decayente; llamar tras updateCamera
     VFX.clearTransient()     — limpia trail y shake al salir de partida

   Todo son Points/Sprites con depthWrite=false: sin luces ni sombras.
   ============================================================ */
import * as THREE from 'three';

let sceneRef = null;
let petals = null;
let petalVel = null;
let petalPhase = null;
let shake = 0;
const trail = [];

function petalTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,214,224,1)');
  grad.addColorStop(0.6, 'rgba(247,180,196,0.85)');
  grad.addColorStop(1, 'rgba(247,180,196,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(16, 16, 14, 9, Math.PI / 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedPetalTex = null;

function buildPetals(count) {
  if (petals) {
    sceneRef.remove(petals);
    petals.geometry.dispose();
    petals.material.dispose();
    petals = null;
  }
  if (!sceneRef || count <= 0) return;
  if (!sharedPetalTex) sharedPetalTex = petalTexture();
  const positions = new Float32Array(count * 3);
  petalVel = new Float32Array(count);
  petalPhase = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 40;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = Math.random() * 12;
    positions[i * 3 + 2] = Math.sin(a) * r;
    petalVel[i] = 0.5 + Math.random() * 0.7;
    petalPhase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: sharedPetalTex,
    color: 0xffffff,
    size: 0.24,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    sizeAttenuation: true,
  });
  petals = new THREE.Points(geo, mat);
  petals.frustumCulled = false;
  sceneRef.add(petals);
}

function trailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,236,180,0.9)');
  grad.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedTrailTex = null;

/* ---------- Onda de qi (Palma de Qi de Li Wei) ---------- */
const QI_PUSH_LIFE = 0.4;                 // s
const QI_PUSH_RANGE = 4;                  // m (igual que Combat.LIWEI_PUSH_RANGE)
const QI_PUSH_ARC = (120 * Math.PI) / 180; // cono de 120°
let qiPushGeo = null;                     // sector compartido en el plano XZ
const qiWaves = [];

/* ---------- Arcos del Salto del Fénix (Mei) ---------- */
const PHOENIX_LIFE = 0.45;                  // s de cada arco
const PHOENIX_DELAYS = [0.3, 0.9, 1.5];     // s: mismos offsets que los golpes de Combat
const PHOENIX_RANGE = 3;                    // m (igual que Combat.MEI_RADIUS)
let phoenixGeo = null;                      // arco de 270° compartido en el plano XZ
const phoenixRings = [];

/* ---------- Ráfaga de Qi (Shen): proyectiles visuales en abanico ---------- */
const QI_BARRAGE_COUNT = 3;                  // mismos rayos que Combat.SHEN_PROJECTILES
const QI_BARRAGE_FAN = (30 * Math.PI) / 180; // abanico total de 30° (-15°/0°/+15°)
const QI_PROJECTILE_LIFE = 0.6;              // s de vida del visual
const QI_PROJECTILE_SPEED = 25;              // m/s (~15 m de recorrido visual)
const QI_PROJECTILE_RANGE = 14;              // m (igual que Combat.SHEN_RANGE)
let qiCoreGeo = null;                        // cápsula del núcleo compartida, eje +Z
let qiTrailGeo = null;                       // cápsula de la estela compartida, eje +Z
let qiSparkGeo = null;                       // 30 chispas compartidas a lo largo de +Z
const qiProjectiles = [];

/* ---------- Infierno Prohibido (Yan): explosión de fuego AoE ---------- */
const FIRE_BURST_LIFE = 1.2;                 // s de vida de la explosión
const FIRE_BURST_RADIUS = 5.5;               // m (igual que Combat.YAN_BURST_RADIUS)
const FIRE_BURST_PARTICLES = 80;             // llamas ascendentes
let fireRingGeo = null;                      // anillo unitario compartido (0.3 → 1), plano XZ
const fireBursts = [];

const VFX = {
  init(scene) {
    sceneRef = scene;
  },
  setPetals(count) {
    buildPetals(count);
  },
  update(dt, t) {
    if (!(dt > 0)) return;
    if (petals) {
      const attr = petals.geometry.getAttribute('position');
      const n = attr.count;
      for (let i = 0; i < n; i += 1) {
        let y = attr.getY(i) - petalVel[i] * dt;
        if (y < 0.05) y = 12;
        const ph = petalPhase[i];
        attr.setXYZ(
          i,
          attr.getX(i) + Math.sin(t * 0.9 + ph) * 0.55 * dt,
          y,
          attr.getZ(i) + Math.cos(t * 0.7 + ph * 1.3) * 0.55 * dt
        );
      }
      attr.needsUpdate = true;
    }
    for (let i = trail.length - 1; i >= 0; i -= 1) {
      const s = trail[i];
      s.age += dt;
      const p = s.age / s.life;
      if (p >= 1) {
        sceneRef.remove(s.sprite);
        s.sprite.material.dispose();
        trail.splice(i, 1);
        continue;
      }
      s.sprite.material.opacity = 0.7 * (1 - p);
      s.sprite.scale.setScalar(s.size * (1 + p * 0.8));
    }
    for (let i = qiWaves.length - 1; i >= 0; i -= 1) {
      const w = qiWaves[i];
      w.age += dt;
      const p = w.age / w.life;
      if (p >= 1) {
        sceneRef.remove(w.mesh);
        w.mesh.material.dispose(); // la geometría es compartida: no se libera
        qiWaves.splice(i, 1);
        continue;
      }
      w.mesh.scale.setScalar(0.5 + p * (QI_PUSH_RANGE - 0.5));
      w.mesh.material.opacity = 0.85 * (1 - p);
    }
    for (let i = phoenixRings.length - 1; i >= 0; i -= 1) {
      const r = phoenixRings[i];
      r.age += dt;
      if (r.age < r.delay) continue; // aún no llega su golpe aéreo
      const p = (r.age - r.delay) / r.life;
      if (p >= 1) {
        sceneRef.remove(r.mesh);
        r.mesh.material.dispose(); // la geometría es compartida: no se libera
        phoenixRings.splice(i, 1);
        continue;
      }
      r.mesh.visible = true;
      r.mesh.scale.setScalar(0.4 + p * (PHOENIX_RANGE - 0.4));
      r.mesh.material.opacity = 0.9 * (1 - p);
      r.mesh.rotation.y += r.spin * dt; // puntapié giratorio
    }
    for (let i = qiProjectiles.length - 1; i >= 0; i -= 1) {
      const q = qiProjectiles[i];
      q.age += dt;
      const p = q.age / q.life;
      if (p >= 1) {
        sceneRef.remove(q.group);
        q.core.material.dispose();
        q.trail.material.dispose();
        q.sparks.material.dispose(); // geometrías compartidas: no se liberan
        qiProjectiles.splice(i, 1);
        continue;
      }
      // Viaje visual hacia delante (el daño ya se aplicó al lanzar).
      q.group.position.x += q.dirX * QI_PROJECTILE_SPEED * dt;
      q.group.position.z += q.dirZ * QI_PROJECTILE_SPEED * dt;
      q.core.material.opacity = 0.9 * (1 - p);
      q.trail.material.opacity = 0.4 * (1 - p);
      q.sparks.material.opacity = 0.7 * (1 - p);
    }
    for (let i = fireBursts.length - 1; i >= 0; i -= 1) {
      const b = fireBursts[i];
      b.age += dt;
      const p = b.age / b.life;
      if (p >= 1) {
        sceneRef.remove(b.group);
        b.ring.material.dispose();
        b.points.material.dispose();
        b.points.geometry.dispose(); // el anillo es compartido: no se libera
        fireBursts.splice(i, 1);
        continue;
      }
      // Llamas ascendentes con gravedad suave (9.8 × 0.5 del plan).
      const attr = b.points.geometry.attributes.position;
      const arr = attr.array;
      for (let j = 0; j < b.velocities.length; j += 1) {
        const v = b.velocities[j];
        arr[j * 3] += v.x * dt;
        arr[j * 3 + 1] += v.y * dt;
        arr[j * 3 + 2] += v.z * dt;
        v.y -= 4.9 * dt;
      }
      attr.needsUpdate = true;
      b.ring.material.opacity = 0.5 * (1 - p);
      b.points.material.opacity = 0.8 * (1 - p);
    }
  },
  dashTrail(pos, dir) {
    if (!sceneRef) return;
    if (!sharedTrailTex) sharedTrailTex = trailTexture();
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: sharedTrailTex,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const back = (i / 6) * 1.6;
      sprite.position.set(
        pos.x - dir.x * back,
        0.9 + Math.random() * 0.5,
        pos.z - dir.z * back
      );
      const size = 0.7 + Math.random() * 0.4;
      sprite.scale.setScalar(size);
      sceneRef.add(sprite);
      trail.push({ sprite, age: 0, life: 0.25, size });
    }
  },
  qiPush(pos, facing) {
    if (!sceneRef || !pos) return;
    if (!qiPushGeo) {
      // Sector de 120° centrado en +Z (forward del jugador) sobre el plano XZ:
      // CircleGeometry nace en XY centrado en +Y; rotateX(-π/2) lo lleva a -Z
      // y rotateY(π) lo orienta a +Z.
      qiPushGeo = new THREE.CircleGeometry(1, 24, Math.PI / 2 - QI_PUSH_ARC / 2, QI_PUSH_ARC);
      qiPushGeo.rotateX(-Math.PI / 2);
      qiPushGeo.rotateY(Math.PI);
      qiPushGeo.userData = { shared: true };
    }
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffcf7a',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const wave = new THREE.Mesh(qiPushGeo, mat);
    wave.position.set(pos.x, 0.06, pos.z);
    wave.rotation.y = Number(facing) || 0;
    wave.scale.setScalar(0.5);
    sceneRef.add(wave);
    qiWaves.push({ mesh: wave, age: 0, life: QI_PUSH_LIFE });
  },
  phoenixKicks(pos, facing) {
    if (!sceneRef || !pos) return;
    if (!phoenixGeo) {
      // Arco de 270° (anillo abierto) en el plano XZ: el giro se aprecia
      // porque no es un anillo completo. RingGeometry nace en XY;
      // rotateX(-π/2) lo acuesta sobre el suelo.
      phoenixGeo = new THREE.RingGeometry(0.82, 1, 28, 1, 0, Math.PI * 1.5);
      phoenixGeo.rotateX(-Math.PI / 2);
      phoenixGeo.userData = { shared: true };
    }
    const baseYaw = Number(facing) || 0;
    for (let i = 0; i < PHOENIX_DELAYS.length; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 1 ? '#ffd98a' : '#ff7ab8', // oro y rosa fénix alternados
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(phoenixGeo, mat);
      // Cada golpe aéreo ocurre más alto: los arcos suben con el salto.
      ring.position.set(pos.x, 0.35 + i * 0.5, pos.z);
      ring.rotation.y = baseYaw + i * 2.1;
      ring.scale.setScalar(0.4);
      ring.visible = false;
      sceneRef.add(ring);
      phoenixRings.push({ mesh: ring, age: 0, delay: PHOENIX_DELAYS[i], life: PHOENIX_LIFE, spin: 6 + i * 2 });
    }
  },
  qiBarrage(pos, facing) {
    if (!sceneRef || !pos) return;
    if (!qiCoreGeo) {
      // Cápsulas compartidas: el eje Y de CapsuleGeometry se acuesta sobre
      // +Z (rotateX(π/2)) para que el proyectil vuele hacia delante en el
      // espacio local de su grupo (que rota con el yaw de su rayo).
      qiCoreGeo = new THREE.CapsuleGeometry(0.08, 1.4, 4, 8);
      qiCoreGeo.rotateX(Math.PI / 2);
      qiCoreGeo.userData = { shared: true };
      qiTrailGeo = new THREE.CapsuleGeometry(0.12, 1.5, 4, 8);
      qiTrailGeo.rotateX(Math.PI / 2);
      qiTrailGeo.userData = { shared: true };
      // Chispas en espacio local (+Z): al estar en el grupo rotado, la
      // misma geometría sirve para los 3 rayos del abanico.
      const count = 30;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const t = i / count;
        positions[i * 3] = (Math.random() - 0.5) * 0.3;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 0.3;
        positions[i * 3 + 2] = t * QI_PROJECTILE_RANGE * 0.5;
      }
      qiSparkGeo = new THREE.BufferGeometry();
      qiSparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      qiSparkGeo.userData = { shared: true };
    }
    const baseYaw = Number(facing) || 0;
    for (let i = 0; i < QI_BARRAGE_COUNT; i += 1) {
      const yaw = baseYaw + (i - 1) * (QI_BARRAGE_FAN / 2);
      const group = new THREE.Group();
      group.position.set(pos.x, 1.2, pos.z); // sale a la altura del pecho
      group.rotation.y = yaw;
      const core = new THREE.Mesh(qiCoreGeo, new THREE.MeshBasicMaterial({
        color: '#4ecdc4',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      core.position.z = 1.2;
      const trail = new THREE.Mesh(qiTrailGeo, new THREE.MeshBasicMaterial({
        color: '#4ecdc4',
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      trail.position.z = 0.35;
      const sparks = new THREE.Points(qiSparkGeo, new THREE.PointsMaterial({
        color: '#7fffff',
        size: 0.08,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending,
      }));
      group.add(core, trail, sparks);
      sceneRef.add(group);
      qiProjectiles.push({
        group, core, trail, sparks,
        dirX: Math.sin(yaw), dirZ: Math.cos(yaw),
        age: 0, life: QI_PROJECTILE_LIFE,
      });
    }
  },
  spawnFireBurst(pos, radius = FIRE_BURST_RADIUS) {
    if (!sceneRef || !pos) return;
    const r = Number(radius) > 0 ? Number(radius) : FIRE_BURST_RADIUS;
    const cy = Number(pos.y) || 0;
    if (!fireRingGeo) {
      // Anillo unitario (0.3 → 1) acostado sobre el plano XZ; se escala al
      // radio del burst. RingGeometry nace en XY; rotateX(-π/2) lo acuesta.
      fireRingGeo = new THREE.RingGeometry(0.3, 1, 32);
      fireRingGeo.rotateX(-Math.PI / 2);
      fireRingGeo.userData = { shared: true };
    }
    const group = new THREE.Group();
    // Anillo de fuego en el suelo (marcado por el radio del especial).
    const ring = new THREE.Mesh(fireRingGeo, new THREE.MeshBasicMaterial({
      color: '#ff6b1a',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    ring.position.set(pos.x, cy + 0.02, pos.z);
    ring.scale.setScalar(r);
    // Llamas ascendentes: geometría POR instancia (posiciones/velocidades
    // aleatorias alrededor del centro), material por instancia.
    const count = FIRE_BURST_PARTICLES;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * r * 0.8;
      positions[i * 3] = pos.x + Math.cos(angle) * dist;
      positions[i * 3 + 1] = cy + 0.1;
      positions[i * 3 + 2] = pos.z + Math.sin(angle) * dist;
      const intensity = 0.5 + Math.random() * 0.5; // amarillo → naranja
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = intensity;
      colors[i * 3 + 2] = 0.0;
      velocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        3 + Math.random() * 5,
        (Math.random() - 0.5) * 2
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.25,
      transparent: true,
      opacity: 0.8,
      vertexColors: true,
      depthWrite: false,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
    }));
    points.frustumCulled = false; // las posiciones suben: el bounding inicial no sirve
    group.add(ring, points);
    sceneRef.add(group);
    fireBursts.push({ group, ring, points, velocities, age: 0, life: FIRE_BURST_LIFE });
  },
  addShake(amount) {
    shake = Math.min(0.6, shake + Math.max(0, Number(amount) || 0));
  },
  applyShake(camera, dt) {
    if (!camera || shake <= 0.001) return;
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake * 0.7;
    camera.position.z += (Math.random() - 0.5) * shake;
    shake *= Math.exp(-6 * Math.max(dt, 0.001));
  },
  clearTransient() {
    for (const s of trail) {
      sceneRef && sceneRef.remove(s.sprite);
      s.sprite.material.dispose();
    }
    trail.length = 0;
    for (const w of qiWaves) {
      sceneRef && sceneRef.remove(w.mesh);
      w.mesh.material.dispose();
    }
    qiWaves.length = 0;
    for (const r of phoenixRings) {
      sceneRef && sceneRef.remove(r.mesh);
      r.mesh.material.dispose();
    }
    phoenixRings.length = 0;
    for (const q of qiProjectiles) {
      sceneRef && sceneRef.remove(q.group);
      q.core.material.dispose();
      q.trail.material.dispose();
      q.sparks.material.dispose();
    }
    qiProjectiles.length = 0;
    for (const b of fireBursts) {
      sceneRef && sceneRef.remove(b.group);
      b.ring.material.dispose();
      b.points.material.dispose();
      b.points.geometry.dispose(); // el anillo es compartido: no se libera
    }
    fireBursts.length = 0;
    shake = 0;
  },
  /** Sólo para depuración/tests: cuántos proyectiles de qi vivos hay ahora. */
  qiProjectileCount() { return qiProjectiles.length; },
  /** Sólo para depuración/tests: cuántas explosiones de fuego vivas hay ahora. */
  fireBurstCount() { return fireBursts.length; },
};

export { VFX };
export default VFX;