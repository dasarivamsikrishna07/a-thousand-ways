"use client";

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { AnimationLoop } from "@/lib/animation/animation-loop";
import { createGlyphSupportCheck } from "@/lib/animation/font-support";
import { fontForScript } from "@/lib/animation/fonts";
import type { FitInsets } from "@/lib/animation/heart-mask";
import { PALETTES } from "@/lib/animation/palettes";
import { ParticleEngine } from "@/lib/animation/particle-engine";
import { HeartRenderer } from "@/lib/animation/renderer";
import type { EnginePhrase, EngineSettings, Phase } from "@/lib/animation/types";
import type { ClientEntry } from "@/lib/translations/client";

export interface LoveHeartHandle {
  restart(): void;
}

interface Props {
  entries: ClientEntry[];
  displayFamily: string;
  featuredIds: string[];
  settings: EngineSettings;
  paused: boolean;
  insets: FitInsets;
  highlightId: string | null;
  fpsCap?: number;
  maxDpr: number;
  onPhaseChange?: (phase: Phase) => void;
  onAssembled?: () => void;
  onSelect?: (entryId: string) => void;
  /** Reports which entries can be drawn on this device (fonts present) and which can't. */
  onRenderable?: (renderable: string[], missingFont: string[]) => void;
  onUnavailable?: () => void;
}

/**
 * Hosts the canvas and wires the framework-free engine to React. All per-frame state
 * lives in the engine; React only pushes settings in and receives rare events out.
 */
export const LoveHeartCanvas = forwardRef<LoveHeartHandle, Props>(function LoveHeartCanvas(props, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const loopRef = useRef<AnimationLoop | null>(null);
  const drawRef = useRef<() => void>(() => {});
  const phraseIdsRef = useRef<string[]>([]);
  const propsRef = useRef(props);
  useLayoutEffect(() => {
    propsRef.current = props;
  });

  useImperativeHandle(ref, () => ({
    restart() {
      engineRef.current?.restart();
      drawRef.current();
      loopRef.current?.wake();
    },
  }));

  // One-time setup: engine, renderer, loop, observers.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) {
      propsRef.current.onUnavailable?.();
      return;
    }
    let disposed = false;
    const engine = new ParticleEngine({
      onPhaseChange: (phase) => {
        canvas.dataset.phase = phase;
        propsRef.current.onPhaseChange?.(phase);
      },
      onAssembled: () => propsRef.current.onAssembled?.(),
    });
    engine.setSettings(propsRef.current.settings);
    engineRef.current = engine;
    const renderer = new HeartRenderer(ctx);
    let cssW = 0, cssH = 0, dpr = 1;

    const draw = () => {
      renderer.draw(engine, PALETTES[engine.settings.palette], dpr, cssW, cssH);
      canvas.dataset.particles = String(engine.particles.length);
    };
    drawRef.current = draw;

    const loop = new AnimationLoop((dt) => {
      const next = engine.update(dt);
      draw();
      return next;
    }, { fpsCap: propsRef.current.fpsCap });
    loopRef.current = loop;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(1, Math.round(rect.width));
      cssH = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, propsRef.current.maxDpr);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      engine.setViewport(cssW, cssH, propsRef.current.insets);
      draw();
      loop.wake();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("resize", resize); // devicePixelRatio changes (zoom) don't always resize

    // Measure phrases once fonts are ready (never per frame), skipping scripts with no font.
    const prepare = async () => {
      await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 2500))]);
      if (disposed) return;
      const { entries, displayFamily, featuredIds } = propsRef.current;
      const supports = createGlyphSupportCheck();
      const phrases: EnginePhrase[] = [];
      const widths: number[] = [];
      const ids: string[] = [];
      const missing: string[] = [];
      for (const e of entries) {
        const font = fontForScript(e.script, displayFamily);
        let text = e.phrase;
        let f = font;
        if (!supports(e.phrase, font.family)) {
          if (!e.romanization) { missing.push(e.id); continue; }
          text = e.romanization; // readable fallback rather than empty boxes
          f = fontForScript("Latn", displayFamily);
          missing.push(e.id);
        }
        ctx.font = `${f.style} 500 100px ${f.family}`;
        widths.push(ctx.measureText(text).width / 100);
        phrases.push({ id: e.id, text, direction: f === font ? e.direction : "ltr", fontFamily: f.family, fontStyle: f.style, lineHeight: f.lineHeight });
        ids.push(e.id);
      }
      phraseIdsRef.current = ids;
      propsRef.current.onRenderable?.(ids, missing);
      engine.setPhrases(phrases, widths, featuredIds);
      draw();
      if (!propsRef.current.paused) loop.start();
    };
    resize();
    void prepare();

    return () => {
      disposed = true;
      loop.destroy();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      engineRef.current = null;
      loopRef.current = null;
    };
  }, []);

  // Push setting changes into the engine.
  const { speed, density, scale, palette, reducedMotion } = props.settings;
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSettings({ speed, density, scale, palette, reducedMotion });
    drawRef.current();
    loopRef.current?.wake();
  }, [speed, density, scale, palette, reducedMotion]);

  useEffect(() => {
    engineRef.current?.setViewport(
      canvasRef.current?.clientWidth ?? 0,
      canvasRef.current?.clientHeight ?? 0,
      props.insets,
    );
    drawRef.current();
    loopRef.current?.wake();
  }, [props.insets]);

  useEffect(() => {
    const loop = loopRef.current;
    const engine = engineRef.current;
    if (!loop || !engine) return;
    if (props.paused) loop.stop();
    else if (engine.ready) loop.start();
  }, [props.paused]);

  useEffect(() => {
    loopRef.current?.setFpsCap(props.fpsCap);
  }, [props.fpsCap]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const idx = props.highlightId ? phraseIdsRef.current.indexOf(props.highlightId) : -1;
    engine.setHighlight(idx >= 0 ? idx : null);
    drawRef.current();
    loopRef.current?.wake();
  }, [props.highlightId]);

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const idx = engine.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (idx !== null) props.onSelect?.(phraseIdsRef.current[idx]);
  };

  return (
    <canvas
      ref={canvasRef}
      className="heart-canvas"
      data-phase="scattered"
      onClick={onClick}
      role="img"
      aria-label={`An animated heart formed from the words “I love you” written in ${props.entries.length} languages. Use “Languages” to browse every phrase.`}
    />
  );
});
