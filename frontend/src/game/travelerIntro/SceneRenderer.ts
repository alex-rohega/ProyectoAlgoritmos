import worldMap from '../../assets/traveler/world-map.geojson?raw';
import { drawSprite, spriteRatio, type IntroAssets } from './AssetLoader';
import { AircraftAnimator } from './AircraftAnimator';
import { CameraController } from './CameraController';
import { CharacterAnimator } from './CharacterAnimator';
import { VehicleAnimator } from './VehicleAnimator';
import type { IntroSnapshot } from './CinematicController';
import { ALGORITHM_NAMES, DEMO_CITIES, DEMO_TOURS, clamp, smooth } from './introConfig';

type Feature = { geometry: { type: string; coordinates: number[][][] | number[][][][] } };
export class SceneRenderer {
  private camera = new CameraController();
  private character: CharacterAnimator;
  private vehicles: VehicleAnimator;
  private aircraft: AircraftAnimator;
  private countries = new Path2D();
  constructor(private assets: IntroAssets) {
    this.character = new CharacterAnimator(assets); this.vehicles = new VehicleAnimator(assets); this.aircraft = new AircraftAnimator(assets);
    const data = JSON.parse(worldMap) as { features: Feature[] };
    for (const f of data.features) {
      const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : f.geometry.coordinates as number[][][][];
      for (const poly of polygons) for (const ring of poly) ring.forEach(([lon, lat], i) => { const x = (lon + 180) / 360 * 760, y = (90 - lat) / 180 * 310; if (i === 0) this.countries.moveTo(x, y); else this.countries.lineTo(x, y); });
    }
  }
  draw(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    const t = s.started ? s.sceneTime : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1920, 1080); ctx.clip();
    ctx.save(); this.camera.apply(ctx, s);
    const bg = this.assets.images.airport;
    const pan = s.reducedMotion ? 0 : s.scene === 0 ? smooth(t / 7) * 36 : s.scene === 2 ? (1 - smooth(t / 3)) * 36 : s.scene === 5 ? -smooth(t / 8) * 65 : 0;
    if (bg) {
      const split = bg.naturalHeight * .56;
      ctx.drawImage(bg, 0, 0, bg.naturalWidth, split, -40 + pan * .1, -25, 2000, 1130 * .56);
      ctx.drawImage(bg, 0, split, bg.naturalWidth, bg.naturalHeight - split, -40 + pan * .65, -25 + 1130 * .56, 2000, 1130 * .44);
    }
    this.atmosphere(ctx, s, false);
    const layer = (name: string, x: number, bottom: number, width: number, depth: number) => {
      const height = width / spriteRatio(this.assets, name);
      drawSprite(ctx, this.assets, name, x - width / 2 + pan * depth, bottom - height, width, height);
    };
    ctx.save(); ctx.globalAlpha = .24; layer('mountains', 850, 607, 2050, .22); ctx.restore();
    layer('terminal', 210, 625, 840, .45);
    layer('hangar', 1550, 655, 1100, .7);
    layer('carpet', 1110, 1210, 940, 1.05);
    ctx.fillStyle = s.scene === 3 ? 'rgba(3,13,29,.64)' : 'rgba(7,13,25,.13)'; ctx.fillRect(-300, -300, 2520, 1680);
    this.aircraft.draw(ctx, s);
    const names = ['car-yellow', 'car-black', 'car-blue', 'car-white', 'car-gold'];
    names.forEach((name, i) => {
      const offset = s.scene === 4 ? this.vehicles.departureX(t, i) : s.scene === 5 ? 3000 : 0;
      const x = 240 + i * 345 + offset, y = 765 + (i % 2) * 25;
      this.vehicles.draw(ctx, name, x, y, 345, t + i, s.scene === 4 && offset > 0, 0, s.scene === 2 || s.scene === 4);
      if (s.scene === 4 && t > i * .36 && t < i * .36 + 1.5) this.smoke(ctx, x - 155, y, t - i * .36, 10);
    });
    if (s.scene < 5) {
      const arriving = s.started && s.scene === 0;
      const departure = s.scene === 4 ? this.vehicles.departureX(t, 5) : 0;
      const x = arriving ? this.vehicles.arrivalX(t) : 930 + departure;
      this.vehicles.draw(ctx, 'car-red', x, 920, 700, t, arriving ? t < 2.25 : departure > 0, arriving ? this.vehicles.door(t) : 0, s.scene === 2 || s.scene === 4);
      if (arriving && t > 1.7 && t < 3.3) this.smoke(ctx, x - 230, 930, t - 1.7, 20);
      if (s.scene === 4 && departure > 0 && departure < 2450) this.smoke(ctx, x - 240, 920, t - 1.8, 15);
    }
    this.character.draw(ctx, s);
    if (s.scene === 3 && s.started) this.hologram(ctx, s);
    if (s.scene === 2 && t < 4.6) {
      const index = Math.min(2, Math.floor(t / 1.45));
      const word = ['EMPRESARIO', 'PLAYBOY', 'FILÁNTROPO'][index];
      ctx.save(); ctx.globalAlpha = Math.sin(clamp((t - index * 1.45) / 1.45) * Math.PI);
      ctx.shadowColor = '#f6c56b'; ctx.shadowBlur = 24; ctx.fillStyle = '#ffe6aa'; ctx.font = '800 78px system-ui'; ctx.textAlign = 'center'; ctx.fillText(word, 960, 235); ctx.restore();
    }
    this.atmosphere(ctx, s, true);
    ctx.restore();
    const vignette = ctx.createRadialGradient(960, 450, 280, 960, 500, 1120);
    vignette.addColorStop(0, 'transparent'); vignette.addColorStop(1, 'rgba(1,6,15,.66)'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, 1920, 1080);
    if (s.started && s.scene === 0 && t < .9) { ctx.fillStyle = `rgba(3,7,14,${1 - smooth(t / .9)})`; ctx.fillRect(0, 0, 1920, 1080); }
    if (s.started && s.scene === 5 && t > 7) this.cloudTransition(ctx, smooth((t - 7) / 3), t, s.reducedMotion);
    if (s.started && s.scene === 0 && !s.reducedMotion) {
      const flash = Math.max(0, 1 - Math.abs(t - 4.5) * 16) + Math.max(0, 1 - Math.abs(t - 5.3) * 16);
      if (flash) { ctx.fillStyle = `rgba(255,241,214,${flash * .2})`; ctx.fillRect(0, 0, 1920, 1080); }
    }
    ctx.restore();
  }
  private smoke(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = (t * .6 + i / count) % 1, r = 8 + p * 46;
      const gradient = ctx.createRadialGradient(x - p * 130 - i * 3, y - p * 75, 0, x - p * 130 - i * 3, y - p * 75, r);
      gradient.addColorStop(0, `rgba(201,207,214,${(1 - p) * .13})`); gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient; ctx.fillRect(x - p * 130 - i * 3 - r, y - p * 75 - r, r * 2, r * 2);
    }
  }
  private atmosphere(ctx: CanvasRenderingContext2D, s: IntroSnapshot, front: boolean) {
    const t = s.reducedMotion ? 0 : s.sceneTime;
    if (!front) {
      // Slow cloud wisps and a warm moving reflection have separate depth from the apron.
      for (let i = 0; i < 4; i++) {
        const x = ((i * 580 + t * 6) % 2500) - 300;
        const g = ctx.createRadialGradient(x, 130 + i * 38, 0, x, 130 + i * 38, 230);
        g.addColorStop(0, 'rgba(246,199,171,.07)'); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(x - 230, -100, 460, 500);
      }
      return;
    }
    for (let i = 0; i < 38; i++) {
      const x = (i * 431 + t * (5 + i % 5)) % 1920, y = 260 + ((i * 197 - t * 13) % 720 + 720) % 720;
      ctx.fillStyle = `rgba(255,218,148,${.12 + Math.sin(t + i) * .09})`; ctx.beginPath(); ctx.arc(x, y, 1 + i % 3 * .5, 0, Math.PI * 2); ctx.fill();
    }
    const light = ctx.createLinearGradient(0, 300, 1600, 1000);
    light.addColorStop(0, 'rgba(255,185,91,.09)'); light.addColorStop(.55, 'transparent'); light.addColorStop(1, 'rgba(30,96,125,.09)'); ctx.fillStyle = light; ctx.fillRect(0, 0, 1920, 1080);
  }
  private hologram(ctx: CanvasRenderingContext2D, s: IntroSnapshot) {
    const x = 835, y = 265, width = 860, height = 490;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(4,23,40,.88)'; ctx.strokeStyle = 'rgba(93,223,227,.5)'; ctx.lineWidth = 2;
    ctx.shadowColor = '#57d7d9'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.roundRect(0, 0, width, height, 20); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#80e8e7'; ctx.font = '600 15px system-ui'; ctx.fillText('TRAVELING SALESPERSON PROBLEM', 32, 38);
    ctx.font = '500 12px system-ui'; ctx.fillStyle = '#a8c6cf'; ctx.fillText('EJEMPLO ILUSTRATIVO', 660, 38);
    ctx.font = '800 45px system-ui'; ctx.fillStyle = '#f9e7b5'; ctx.fillText('TSP', 32, 94);
    ctx.font = '500 17px system-ui'; ctx.fillStyle = '#9cb5c6'; ctx.fillText('UN ORIGEN. TODOS LOS DESTINOS. UNA SOLA RUTA.', 152, 78);
    ctx.save(); ctx.translate(50, 115);
    ctx.strokeStyle = 'rgba(84,184,195,.12)'; ctx.lineWidth = 1;
    for (let gx = 0; gx <= 760; gx += 76) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 310); ctx.stroke(); }
    for (let gy = 0; gy <= 310; gy += 62) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(760, gy); ctx.stroke(); }
    ctx.fillStyle = 'rgba(83,170,181,.2)'; ctx.strokeStyle = 'rgba(115,209,209,.25)'; ctx.fill(this.countries); ctx.stroke(this.countries);
    const points = DEMO_CITIES.map(c => [(c.lon + 180) / 360 * 760, (90 - c.lat) / 180 * 310]);
    const count = s.dialogueIndex === 0 ? 1 : s.dialogueIndex === 1 ? Math.min(6, Math.floor(s.beatTime * 1.5) + 1) : 6;
    if (s.dialogueIndex >= 2) {
      if (s.dialogueIndex === 3) this.route(ctx, points, DEMO_TOURS.long, '#eb8886', s.beatTime, s.reducedMotion);
      this.route(ctx, points, DEMO_TOURS.short, '#f0cd76', s.beatTime - (s.dialogueIndex === 3 ? 1 : 0), s.reducedMotion);
    }
    points.slice(0, count).forEach(([px, py], i) => {
      ctx.fillStyle = i === 0 ? '#f3cd79' : '#88ebef'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(px, py, i === 0 ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.font = '600 14px system-ui'; ctx.fillText(DEMO_CITIES[i].name, px - 13, py - 16 - (i % 2) * 6);
    }); ctx.restore();
    ctx.font = '500 15px system-ui'; ctx.fillStyle = '#a8c6cf';
    const label = s.dialogueIndex === 3 ? 'ROJO: MÁS LARGA    ·    DORADO: MÁS CORTA    ·    MISMOS DESTINOS' : s.dialogueIndex === 2 ? 'VISITAR UNA VEZ  →  REGRESAR AL ORIGEN' : 'EJEMPLO ILUSTRATIVO · INDEPENDIENTE DE LOS RESULTADOS REALES';
    ctx.fillText(label, 32, 461);
    if (s.dialogueIndex === 4 || s.dialogueIndex === 5) {
      ctx.fillStyle = 'rgba(4,19,34,.95)'; ctx.fillRect(26, 112, 808, 310);
      if (s.dialogueIndex === 4) ALGORITHM_NAMES.forEach((name, i) => { ctx.fillStyle = '#f1cf82'; ctx.font = '700 22px system-ui'; ctx.fillText(`0${i + 1}`, 54, 151 + i * 56); ctx.fillStyle = '#e3f2f3'; ctx.font = '500 23px system-ui'; ctx.fillText(name, 112, 151 + i * 56); });
      else ['DISTANCIA', 'TIEMPO', 'CALIDAD DE LA SOLUCIÓN'].forEach((name, i) => { ctx.fillStyle = '#73dcde'; ctx.font = '600 16px system-ui'; ctx.fillText(`0${i + 1} / ${name}`, 54, 162 + i * 89); ctx.fillStyle = '#e7edee'; ctx.font = '500 22px system-ui'; ctx.fillText(['Recorrer menos kilómetros', 'Comparar el tiempo de cálculo', 'Óptimo demostrado o solución heurística'][i], 54, 195 + i * 89); });
    }
    ctx.restore();
  }
  private route(ctx: CanvasRenderingContext2D, points: number[][], tour: number[], color: string, time: number, reduced: boolean) {
    const amount = reduced ? 6 : clamp(time * .9, 0, 6);
    ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.shadowColor = color; ctx.shadowBlur = 7;
    for (let i = 0; i < 6; i++) {
      const p = clamp(amount - i); if (!p) continue;
      const a = points[tour[i]], b = points[tour[i + 1]];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p); ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  private cloudTransition(ctx: CanvasRenderingContext2D, amount: number, time: number, reduced: boolean) {
    ctx.save(); ctx.globalAlpha = amount;
    const sky = ctx.createLinearGradient(0, 0, 0, 1080); sky.addColorStop(0, '#091a31'); sky.addColorStop(1, '#142e46'); ctx.fillStyle = sky; ctx.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 14; i++) {
      const x = (i * 411 + (reduced ? 0 : time * 65)) % 2500 - 300, y = 110 + (i * 239) % 1000;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 350); g.addColorStop(0, 'rgba(131,171,194,.13)'); g.addColorStop(.5, 'rgba(70,116,150,.11)'); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(x - 350, y - 350, 700, 700);
    }
    ctx.restore();
  }
}
