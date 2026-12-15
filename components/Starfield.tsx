"use client";

import { useEffect, useRef } from "react";
import { AnimationLoop } from "@/lib/animation/animation-loop";
import { createRng } from "@/lib/animation/random";
import { createMotes, createStars, starOpacity, type ShootingStar } from "@/lib/starfield";

interface Props {
  paused: boolean;
  reducedMotion: boolean;
  lowPower: boolean;
}

/**
 * Decorative background: twinkling stars, slow motes and the occasional shooting star.
 * Runs at 30 fps max (it is slow-moving) and draws a single static frame for reduced motion.
 */
export function Starfield({ paused, reducedMotion, lowPower }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loopRef = useRef<AnimationLoop | null>(null);
  const stateRef = useRef({ paused, reducedMotion });

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const quality = lowPower ? "low" : "normal";
    const rng = createRng(4242);
    let w = 0, h = 0, dpr = 1;
    let stars = createStars(7, 1, 1, quality);
    const motes = createMotes(7, quality);
    let shooting: ShootingStar | null = null;
    let nextShootIn = 6000 + rng() * 8000;
    let t = 0;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const sec = t / 1000;
      for (const s of stars) {
        ctx.globalAlpha = stateRef.current.reducedMotion ? s.base : starOpacity(s, sec);
        ctx.fillStyle = s.warm ? "#ffe3f0" : "#f3ecff";
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!stateRef.current.reducedMotion) {
        ctx.fillStyle = "#ffd1e6";
        for (const m of motes) {
          ctx.globalAlpha = m.alpha;
          ctx.beginPath();
          ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (shooting) {
          const k = shooting.age / shooting.life;
          const fade = Math.sin(Math.PI * k);
          const tail = 90;
          const len = Math.hypot(shooting.vx, shooting.vy);
          const g = ctx.createLinearGradient(
            shooting.x, shooting.y,
            shooting.x - (shooting.vx / len) * tail, shooting.y - (shooting.vy / len) * tail,
          );
          g.addColorStop(0, `rgba(255, 240, 248, ${0.85 * fade})`);
          g.addColorStop(1, "rgba(255, 200, 230, 0)");
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(shooting.x, shooting.y);
          ctx.lineTo(shooting.x - (shooting.vx / len) * tail, shooting.y - (shooting.vy / len) * tail);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const step = (dt: number) => {
      t += dt;
      for (const m of motes) {
        m.x = (m.x + m.vx * (dt / 1000) + 1) % 1;
        m.y = (m.y + m.vy * (dt / 1000) + 1) % 1;
      }
      nextShootIn -= dt;
      if (!shooting && nextShootIn <= 0) {
        const fromLeft = rng() < 0.5;
        shooting = {
          x: (fromLeft ? 0.1 + rng() * 0.3 : 0.6 + rng() * 0.3) * w,
          y: (0.05 + rng() * 0.25) * h,
          vx: (fromLeft ? 1 : -1) * (380 + rng() * 200),
          vy: 160 + rng() * 120,
          life: 1100,
          age: 0,
        };
        nextShootIn = 9000 + rng() * 9000;
      }
      if (shooting) {
        shooting.age += dt;
        shooting.x += shooting.vx * (dt / 1000);
        shooting.y += shooting.vy * (dt / 1000);
        if (shooting.age >= shooting.life) shooting = null;
      }
      draw();
      return 0;
    };

    const loop = new AnimationLoop(step, { fpsCap: lowPower ? 20 : 30 });
    loopRef.current = loop;

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      stars = createStars(7, w, h, quality);
      draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!stateRef.current.paused && !stateRef.current.reducedMotion) loop.start();

    return () => {
      loop.destroy();
      ro.disconnect();
      loopRef.current = null;
    };
  }, [lowPower]);

  useEffect(() => {
    stateRef.current = { paused, reducedMotion };
    const loop = loopRef.current;
    if (!loop) return;
    if (paused || reducedMotion) loop.stop();
    else loop.start();
  }, [paused, reducedMotion]);

  return <canvas ref={ref} className="starfield" aria-hidden="true" />;
}
