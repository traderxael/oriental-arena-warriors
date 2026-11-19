/* Smoke test headless: arranque + flujo completo hasta la arena.
   Uso: node tests/e2e/smoke.mjs [quality=baja]
   Requiere: python -m http.server 8123 en la raíz del proyecto. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, 'shots');
mkdirSync(shots, { recursive: true });

const quality = process.argv[2] || 'baja';
const errors = [];
let failures = 0;
function check(cond, label) {
  if (cond) { console.log('  OK  ' + label); }
  else { failures += 1; console.error('  FALLO  ' + label); }
}

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text());
  });
  page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));

  await page.goto(`http://127.0.0.1:8123/?quality=${quality}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__threeOk === true, null, { timeout: 20000 });
  await page.waitForSelector('#screen-title.visible', { timeout: 10000 });
  await page.screenshot({ path: join(shots, `smoke-title-${quality}.png`) });

  // Título → Modo → Héroe → Mapa → Juego
  await page.click('#btn-play');
  await page.waitForSelector('#screen-mode.visible', { timeout: 5000 });
  await page.screenshot({ path: join(shots, `smoke-mode-${quality}.png`) });
  await page.click('#screen-mode .mode-card:not(.disabled)');
  await page.waitForSelector('#screen-hero.visible', { timeout: 5000 });
  await page.screenshot({ path: join(shots, `smoke-hero-${quality}.png`) });
  await page.click('#btn-hero-continue');
  await page.waitForSelector('#screen-map.visible', { timeout: 5000 });
  await page.click('#screen-map .map-card:not(.disabled)');
  await page.waitForSelector('#hud.visible', { timeout: 15000 });

  // Esperar a que la arena renderice unos frames
  await page.waitForFunction(() => window.__arena && window.__player, null, { timeout: 15000 });
  await page.waitForTimeout(3500);

  const info = await page.evaluate(() => {
    const a = window.__arena;
    return {
      quality: window.__quality.level,
      hasComposer: !!a.composer,
      radius: a.radius,
      obstacles: a.obstacles ? a.obstacles.length : -1,
      hasSun: !!a.sun,
      environment: !!a.scene.environment,
      playerHp: window.__player.hp,
      enemies: window.__enemies.length,
      calls: a.renderer.info.render.calls,
      triangles: a.renderer.info.render.triangles,
      geometries: a.renderer.info.memory.geometries,
      textures: a.renderer.info.memory.textures,
      playTime: window.__playTime,
    };
  });
  console.log('ARENA INFO:', JSON.stringify(info, null, 2));
  await page.screenshot({ path: join(shots, `smoke-arena-${quality}.png`) });

  // Pausa: selector de calidad presente y funcional
  await page.keyboard.press('Escape');
  await page.waitForSelector('#screen-pause.visible', { timeout: 5000 });
  const selectValue = await page.inputValue('#select-quality');
  console.log('SELECT QUALITY:', selectValue);
  await page.screenshot({ path: join(shots, `smoke-pause-${quality}.png`) });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#hud.visible', { timeout: 5000 });

  /* ---------- Task 5: los 7 héroes en selector, preview y arena ---------- */
  const EXPECTED_HEROES = ['akane', 'goro', 'tsuki', 'liwei', 'mei', 'shen', 'yan'];

  // (a) Selector de héroe: 7 tarjetas data-driven + layout sin overflow en 1280×720.
  await page.goto(`http://127.0.0.1:8123/?quality=${quality}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__threeOk === true, null, { timeout: 20000 });
  await page.click('#btn-play');
  await page.waitForSelector('#screen-mode.visible', { timeout: 5000 });
  await page.click('#screen-mode .mode-card:not(.disabled)');
  await page.waitForSelector('#screen-hero.visible', { timeout: 5000 });
  await page.waitForFunction(() => window.HeroPreview && window.HeroPreview.isMounted(), null, { timeout: 5000 });

  const heroIds = await page.evaluate(() => window.HEROES.map((h) => h.id));
  check(JSON.stringify(heroIds) === JSON.stringify(EXPECTED_HEROES),
    'HEROES expone los 7 guerreros en orden: ' + heroIds.join(', '));
  const cardIds = await page.evaluate(() =>
    [...document.querySelectorAll('#hero-cards .hero-card')].map((c) => c.dataset.heroId));
  check(JSON.stringify(cardIds) === JSON.stringify(EXPECTED_HEROES),
    'el selector pinta 7 tarjetas data-driven (ui.setHeroCards itera HEROES)');

  // Geometría determinista del layout (nada de overflow ni panel bajo el fold).
  const layout = await page.evaluate(() => {
    const rect = (el) => { const b = el.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; };
    const screen = document.getElementById('screen-hero');
    const cards = document.getElementById('hero-cards');
    const panel = document.getElementById('hero-preview-panel');
    const nav = document.querySelector('#screen-hero .screen-nav');
    return {
      vw: innerWidth, vh: innerHeight,
      panel: rect(panel), nav: rect(nav),
      cards: rect(cards),
      rowScrollable: cards.scrollWidth > cards.clientWidth,
      rowOverflowX: getComputedStyle(cards).overflowX,
      screenFits: screen.scrollHeight <= screen.clientHeight + 2,
      docOverflowX: document.documentElement.scrollWidth - innerWidth,
    };
  });
  check(layout.rowOverflowX === 'auto' && layout.rowScrollable,
    'fila de tarjetas con scroll horizontal (scrollWidth > clientWidth)');
  check(layout.panel.t >= 0 && layout.panel.b <= layout.vh && layout.panel.r <= layout.vw,
    'panel de preview 3D completo dentro del viewport 1280×720 (no queda bajo el fold)');
  check(layout.nav.b <= layout.vh && layout.screenFits && layout.docOverflowX <= 0,
    'encabezado + tarjetas + preview + navegación caben sin scroll vertical ni overflow horizontal');
  await page.screenshot({ path: join(shots, `smoke-hero-select-7-${quality}.png`) });

  // La última tarjeta (yan) es alcanzable desplazando la fila.
  await page.evaluate(() => { const c = document.getElementById('hero-cards'); c.scrollLeft = c.scrollWidth; });
  await page.waitForTimeout(350);
  const lastVisible = await page.evaluate(() => {
    const cards = document.getElementById('hero-cards');
    const last = cards.querySelector('.hero-card[data-hero-id="yan"]');
    const cb = cards.getBoundingClientRect(); const lb = last.getBoundingClientRect();
    // ≥95% visible: inmune al reajuste de unos px del scroll-snap proximity.
    const visible = Math.min(lb.right, cb.right) - Math.max(lb.left, cb.left);
    return visible >= lb.width * 0.95;
  });
  check(lastVisible, 'scroll horizontal revela la 7ª tarjeta (Yan) completa');
  await page.evaluate(() => { document.getElementById('hero-cards').scrollLeft = 0; });

  // Cada tarjeta actualiza el preview 3D y su nombre (builders dinámicos).
  for (const id of EXPECTED_HEROES) {
    const expected = await page.evaluate((hid) => {
      const h = window.HEROES.find((x) => x.id === hid);
      return { name: h.name, special: h.special.name };
    }, id);
    await page.click(`#hero-cards .hero-card[data-hero-id="${id}"]`);
    await page.waitForFunction(({ hid, name }) =>
      document.getElementById('hero-preview-name').textContent.trim() === name &&
      document.querySelector(`#hero-cards .hero-card[data-hero-id="${hid}"]`).getAttribute('aria-selected') === 'true',
    { hid: id, name: expected.name }, { timeout: 5000 });
    const previewOk = await page.evaluate((hid) => {
      const sel = document.querySelector(`#hero-cards .hero-card[data-hero-id="${hid}"]`);
      return sel.getAttribute('aria-selected') === 'true' &&
        document.querySelectorAll('#hero-preview-canvas').length === 1;
    }, id);
    check(previewOk, `preview 3D + tarjeta seleccionada para ${expected.name}`);
    await page.waitForTimeout(250);
  }

  // Viewports menores: sin overflow horizontal del documento y preview alcanzable.
  for (const [w, h] of [[1024, 640], [800, 600]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(350);
    const small = await page.evaluate(() => {
      const screen = document.getElementById('screen-hero');
      const panel = document.getElementById('hero-preview-panel');
      const cards = document.getElementById('hero-cards');
      const pb = panel.getBoundingClientRect(); const cb = cards.getBoundingClientRect();
      return {
        docOverflowX: document.documentElement.scrollWidth - innerWidth,
        panelInsideX: pb.left >= -1 && pb.right <= innerWidth + 1,
        panelReachable: pb.bottom <= screen.scrollHeight + 1,
        stacked: pb.top >= cb.bottom - 2,
        nCards: document.querySelectorAll('#hero-cards .hero-card').length,
      };
    });
    check(small.docOverflowX <= 0 && small.panelInsideX && small.panelReachable && small.nCards === 7,
      `layout limpio en ${w}×${h} (7 tarjetas, preview alcanzable, sin overflow horizontal)`);
    if (w <= 900) check(small.stacked, `preview apilado bajo las tarjetas en ${w}×${h}`);
    await page.screenshot({ path: join(shots, `smoke-hero-select-7-${quality}-${w}x${h}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // (b) Partida real con cada héroe vía ?hero=<id>&autostart=1:
  //     héroe correcto en arena + nombre del especial en HUD + canvas renderizando.
  for (const id of EXPECTED_HEROES) {
    const errBefore = errors.length;
    await page.goto(`http://127.0.0.1:8123/?hero=${id}&autostart=1&quality=${quality}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__threeOk === true, null, { timeout: 20000 });
    await page.waitForSelector('#hud.visible', { timeout: 15000 });
    await page.waitForFunction(() => window.__arena && window.__player, null, { timeout: 15000 });
    await page.waitForTimeout(1500); // unos frames de arena
    const res = await page.evaluate((hid) => {
      const hero = window.HEROES.find((x) => x.id === hid);
      const a = window.__arena;
      const canvas = document.getElementById('game-canvas');
      return {
        heroId: window.__player.hero.id,
        specialHud: document.getElementById('hud-special-name').textContent.trim(),
        specialExpected: hero.special.name,
        calls: a.renderer.info.render.calls,
        triangles: a.renderer.info.render.triangles,
        canvasVisible: !canvas.classList.contains('hidden') && canvas.width > 0,
      };
    }, id);
    check(res.heroId === id, `?hero=${id} carga a ${id} en la arena`);
    check(res.specialHud === res.specialExpected,
      `HUD especial de ${id}: "${res.specialHud}" (Combat.setSpecialHudName lee hero.special.name)`);
    check(res.canvasVisible && res.calls > 0 && res.triangles > 0,
      `canvas de ${id} renderizando (calls=${res.calls}, tris=${res.triangles})`);
    check(errors.length === errBefore, `sin errores de consola con ${id}`);
    await page.screenshot({ path: join(shots, `smoke-hero-${id}-${quality}.png`) });
  }

  if (errors.length || failures) {
    if (errors.length) console.error('ERRORES DE CONSOLA:\n' + errors.join('\n'));
    if (failures) console.error(`CHECKS FALLIDOS: ${failures}`);
    process.exitCode = 1;
  } else {
    console.log('SMOKE OK (quality=' + quality + ', 7 héroes)');
  }
} finally {
  await browser.close();
}