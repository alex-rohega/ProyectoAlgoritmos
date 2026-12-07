import { useEffect, useRef } from 'react';
import { CinematicController } from '../../../game/travelerIntro/CinematicController';
import { SceneRenderer } from '../../../game/travelerIntro/SceneRenderer';
import type { IntroAssets } from '../../../game/travelerIntro/AssetLoader';
import type { AudioManager } from '../../../game/travelerIntro/AudioManager';
import { smooth } from '../../../game/travelerIntro/introConfig';

export function CinematicCanvas({ assets, controller, audio }: { assets: IntroAssets; controller: CinematicController; audio: React.RefObject<AudioManager | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return;
    const renderer = new SceneRenderer(assets);
    const transition = document.createElement('canvas');
    const transitionContext = transition.getContext('2d');
    let previousScene = 0;
    let frame = 0, lastTime = 0, width = 0, height = 0, lastDraw = '',statsTime=0,statsFrames=0,renderTime=0;
    const resize = new ResizeObserver(entries => {
      const rect = entries[0].contentRect; width = rect.width; height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    });
    resize.observe(canvas);
    const draw = (now: number) => {
      const delta = lastTime ? (now - lastTime) / 1000 : 0; lastTime = now;
      controller.step(delta);
      const s = controller.getFrame();renderer.update(s);audio.current?.update(s,renderer.signals);
      const drawKey = `${s.started}-${s.scene}-${s.sceneTime}-${s.reducedMotion}-${s.flashMode}-${s.reducedEffects}-${canvas.width}-${canvas.height}`;
      if (width && height && drawKey !== lastDraw) {
        lastDraw = drawKey;
        if (s.scene !== previousScene) {
          transition.width = canvas.width; transition.height = canvas.height;
          transitionContext?.drawImage(canvas, 0, 0); previousScene = s.scene;
        }
        const dpr = canvas.width / width, scale = Math.min(width / 1920, height / 1080);
        context.setTransform(1, 0, 0, 1, 0, 0); context.fillStyle = s.missionReady ? '#091a31' : '#040a13'; context.fillRect(0, 0, canvas.width, canvas.height);
        context.setTransform(dpr * scale, 0, 0, dpr * scale, (width - 1920 * scale) / 2 * dpr, (height - 1080 * scale) / 2 * dpr);
        const renderStart=performance.now();renderer.draw(context, s);renderTime+=performance.now()-renderStart;
        if (s.scene > 0 && s.sceneTime < .42 && !s.reducedMotion && transition.width) {
          context.save(); context.setTransform(1, 0, 0, 1, 0, 0); context.globalAlpha = 1 - smooth(s.sceneTime / .42);
          context.drawImage(transition, 0, 0, canvas.width, canvas.height); context.restore();
        }
      }
      if(s.started&&!s.paused&&!s.missionReady){statsTime+=Math.min(delta,.1);statsFrames++;if(statsTime>=1){canvas.dataset.fps=(statsFrames/statsTime).toFixed(1);canvas.dataset.renderMs=(renderTime/statsFrames).toFixed(2);for(const [key,value]of Object.entries(renderer.diagnostics))canvas.dataset[key]=String(value);canvas.dataset.scene=String(s.scene+1);canvas.dataset.time=s.sceneTime.toFixed(2);statsTime=statsFrames=renderTime=0;}}
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); resize.disconnect();renderer.dispose(); transition.width = transition.height = 0; context.clearRect(0, 0, canvas.width, canvas.height); };
  }, [assets, controller, audio]);
  return <canvas ref={ref} className="ti-canvas" aria-label="Cinemática animada en el aeropuerto privado del ingeniero" role="img" />;
}
