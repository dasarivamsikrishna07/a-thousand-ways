"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EXPERIENCE } from "@/content/experience";
import type { FitInsets } from "@/lib/animation/heart-mask";
import type { Phase } from "@/lib/animation/types";
import { prevStep, STEP_HASH, stepFromHash, type IntroContent, type IntroStep } from "@/lib/intro";
import type { SurprisePayload } from "@/lib/message";
import { detectDevice, parsePrefs, PREFS_KEY, type DeviceProfile, type Prefs } from "@/lib/prefs";
import type { ClientEntry } from "@/lib/translations/client";
import { isUnlockAvailable, msUntilUnlock } from "@/lib/unlock";
import { withBasePath } from "@/lib/base-path";
import { AnimationControls } from "./AnimationControls";
import { IntroSequence } from "./intro/IntroSequence";
import { LanguageExplorer } from "./LanguageExplorer";
import { LoveHeartCanvas, type LoveHeartHandle } from "./LoveHeartCanvas";
import { PhraseCard } from "./PhraseCard";
import { SecretUnlock } from "./SecretUnlock";
import { Starfield } from "./Starfield";
import { SurpriseReveal } from "./SurpriseReveal";

interface Props {
  entries: ClientEntry[];
  displayFamily: string;
  attribution: string;
  /** The story shown before the heart (from content/message.ts). */
  intro: IntroContent;
  /** The message behind the hidden star (from content/message.ts). */
  surprise: SurprisePayload;
}

const DEFAULT_PREFS: Prefs = { speed: 1, density: "medium", scale: 1, palette: "blush", muted: true };
const SSR_DEVICE: DeviceProfile = { lowPower: false, defaultDensity: "medium", fpsCap: undefined, maxDpr: 2 };

export function LoveExperience({ entries, displayFamily, attribution, intro, surprise }: Props) {
  const [device, setDevice] = useState<DeviceProfile>(SSR_DEVICE);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState<IntroStep>("greeting");
  const introDone = step === "done";
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>("scattered");
  const [assembledAt, setAssembledAt] = useState<number | null>(null);
  const [interactions, setInteractions] = useState(0);
  const [unlockReady, setUnlockReady] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const [missingFont, setMissingFont] = useState<Set<string>>(new Set());
  const [insets, setInsets] = useState<FitInsets>({ top: 110, bottom: 96, side: 12 });

  const heart = useRef<LoveHeartHandle>(null);
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const starRef = useRef<HTMLButtonElement>(null);
  const explorerBtn = useRef<HTMLButtonElement>(null);
  const ambient = useRef<HTMLAudioElement>(null);

  // Client-only environment: device profile, saved prefs, reduced-motion preference.
  useEffect(() => {
    const d = detectDevice(navigator as Navigator & { deviceMemory?: number }, window.innerWidth);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stored: string | null = null;
    try { stored = localStorage.getItem(PREFS_KEY); } catch { /* storage blocked */ }
    // The address says which screen the visitor is on, so a refresh lands on the same one.
    const initial = stepFromHash(window.location.hash) ?? "greeting";
    window.history.replaceState({ loveStep: initial, depth: 0 }, "", `#${STEP_HASH[initial]}`);
    // Syncing from browser-only APIs after hydration; these can't be known during SSR.
    /* eslint-disable react-hooks/set-state-in-effect */
    setDevice(d);
    setPrefs(parsePrefs(stored, { ...DEFAULT_PREFS, density: d.defaultDensity }));
    setReducedMotion(mq.matches);
    setStep(initial);
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }, [prefs, hydrated]);

  // Keep the heart clear of the title and the controls.
  useLayoutEffect(() => {
    const measure = () => {
      const top = (headerRef.current?.getBoundingClientRect().bottom ?? 100) + 6;
      const footerTop = footerRef.current?.getBoundingClientRect().top ?? window.innerHeight - 90;
      const bottom = Math.max(12, window.innerHeight - footerTop + 6);
      const side = window.innerWidth < 500 ? 10 : 24;
      setInsets((prev) => (prev.top === top && prev.bottom === bottom && prev.side === side ? prev : { top, bottom, side }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (headerRef.current) ro.observe(headerRef.current);
    if (footerRef.current) ro.observe(footerRef.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  // Unlock threshold.
  useEffect(() => {
    const progress = { assembledAt, interactions, now: Date.now() };
    if (isUnlockAvailable(progress, EXPERIENCE.unlock)) {
      setUnlockReady(true); // eslint-disable-line react-hooks/set-state-in-effect -- derived from time passing
      return;
    }
    const wait = msUntilUnlock(progress, EXPERIENCE.unlock);
    if (wait === null) return;
    const t = window.setTimeout(() => setUnlockReady(true), wait);
    return () => window.clearTimeout(t);
  }, [assembledAt, interactions]);

  // Optional ambient audio: never autoplays; plays only after the visitor unmutes.
  const hasAmbient = Boolean(EXPERIENCE.ambientAudioSrc);
  useEffect(() => {
    const a = ambient.current;
    if (!a) return;
    a.volume = 0.35;
    if (prefs.muted || paused) a.pause();
    else void a.play().catch(() => setPrefs((p) => ({ ...p, muted: true })));
  }, [prefs.muted, paused]);

  const settings = useMemo(
    () => ({ speed: prefs.speed, density: prefs.density, scale: prefs.scale, palette: prefs.palette, reducedMotion }),
    [prefs.speed, prefs.density, prefs.scale, prefs.palette, reducedMotion],
  );

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const selected = selectedId ? entryById.get(selectedId) ?? null : null;

  const interact = useCallback(() => setInteractions((n) => n + 1), []);
  const select = useCallback((id: string) => { setSelectedId(id); interact(); }, [interact]);
  const closeExplorer = useCallback(() => setExplorerOpen(false), []);
  const closeReveal = useCallback(() => setRevealOpen(false), []);
  const onPhaseChange = useCallback((p: Phase) => setPhase(p), []);
  const onAssembled = useCallback(() => setAssembledAt((t) => t ?? Date.now()), []);
  const onRenderable = useCallback((_: string[], missing: string[]) => setMissingFont(new Set(missing)), []);
  const onUnavailable = useCallback(() => setCanvasFailed(true), []);

  useEffect(() => {
    if (!selectedId) return;
    const t = window.setTimeout(() => setSelectedId(null), 9000);
    return () => window.clearTimeout(t);
  }, [selectedId]);

  const animationPaused = paused || revealOpen;
  /** Moves forward and records the screen in history, so the phone's Back returns here. */
  const goTo = useCallback((next: IntroStep) => {
    const depth = (window.history.state?.depth ?? 0) + 1;
    window.history.pushState({ loveStep: next, depth }, "", `#${STEP_HASH[next]}`);
    setStep(next);
  }, []);

  /** Back button: use real history when we pushed it, otherwise (opened mid-story) step back in place. */
  const goBack = useCallback(() => {
    if ((window.history.state?.depth ?? 0) > 0) {
      window.history.back();
    } else {
      setStep((current) => {
        const prev = prevStep(current);
        window.history.replaceState({ loveStep: prev, depth: 0 }, "", `#${STEP_HASH[prev]}`);
        return prev;
      });
    }
  }, []);

  // Browser / phone Back and Forward.
  useEffect(() => {
    const onPop = () => setStep(stepFromHash(window.location.hash) ?? "greeting");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Leaving the heart page closes anything open on it.
  useEffect(() => {
    if (introDone) return;
    /* eslint-disable react-hooks/set-state-in-effect -- reset overlays when navigating back */
    setRevealOpen(false);
    setExplorerOpen(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [introDone]);

  return (
    <main className={`experience palette-${prefs.palette}${revealOpen ? " is-revealing" : ""}`}>
      <div className="sky" aria-hidden="true" />
      {introDone && <Starfield paused={animationPaused} reducedMotion={reducedMotion} lowPower={device.lowPower} />}

      {canvasFailed ? (
        <StaticHeart entries={entries} />
      ) : (
        hydrated && introDone && (
          <LoveHeartCanvas
            ref={heart}
            entries={entries}
            displayFamily={displayFamily}
            featuredIds={EXPERIENCE.featuredLanguageIds}
            settings={settings}
            paused={animationPaused}
            insets={insets}
            highlightId={selectedId}
            fpsCap={device.fpsCap}
            maxDpr={device.maxDpr}
            onPhaseChange={onPhaseChange}
            onAssembled={onAssembled}
            onSelect={select}
            onRenderable={onRenderable}
            onUnavailable={onUnavailable}
          />
        )
      )}

      {hydrated && !introDone && (
        <IntroSequence content={intro} step={step} onNext={goTo} onBack={goBack}
          reducedMotion={reducedMotion} lowPower={device.lowPower} />
      )}

      {/* While the story plays, the page behind it can't be focused or read out. */}
      <div className={`experience__content${introDone ? " is-in" : ""}`} inert={!introDone}>
        <header ref={headerRef} className="masthead">
          <h1>{EXPERIENCE.title}</h1>
          <p className="masthead__subtitle">{EXPERIENCE.subtitle}</p>
          <p className="masthead__count">
            <span className="sr-only">This page shows “I love you” in </span>
            {entries.length} languages
          </p>
        </header>

        <p className="sr-only" aria-live="polite">
          {phase === "assembling" ? "The words are coming together into a heart." : ""}
          {reducedMotion ? " Motion is reduced: the heart is shown still." : ""}
        </p>

        <div className="story-slot">
          <button type="button" className="story-back" onClick={goBack} aria-label="Back to the story">
            ‹
          </button>
        </div>

        <div className="star-slot">
          <SecretUnlock ref={starRef} ready={unlockReady} onOpen={() => { setRevealOpen(true); setExplorerOpen(false); }} />
        </div>

        <PhraseCard entry={selected} onClose={() => setSelectedId(null)} />

        <div ref={footerRef} className="footer-dock">
          <AnimationControls
            prefs={prefs}
            onPrefs={(next) => setPrefs((p) => ({ ...p, ...next }))}
            paused={paused}
            onTogglePause={() => setPaused((p) => !p)}
            onRestart={() => { setPaused(false); heart.current?.restart(); }}
            explorerOpen={explorerOpen}
            onToggleExplorer={() => { setExplorerOpen((o) => !o); interact(); }}
            explorerButtonRef={explorerBtn}
            hasAudio={hasAmbient}
          />
        </div>

        <LanguageExplorer
          open={explorerOpen}
          onClose={closeExplorer}
          entries={entries}
          selectedId={selectedId}
          onSelect={select}
          missingFont={missingFont}
          attribution={attribution}
          returnFocus={explorerBtn}
        />

        <SurpriseReveal
          open={revealOpen}
          onClose={closeReveal}
          surprise={surprise}
          returnFocus={starRef}
        />
      </div>

      {hasAmbient && <audio ref={ambient} src={withBasePath(EXPERIENCE.ambientAudioSrc!)} loop preload="none" />}
    </main>
  );
}

/** Fallback when canvas is unavailable: the phrases flow inside a heart-shaped mask. */
function StaticHeart({ entries }: { entries: ClientEntry[] }) {
  return (
    <div className="static-heart" role="img" aria-label={`A heart made of “I love you” in ${entries.length} languages.`}>
      {entries.map((e) => (
        <span key={e.id} lang={e.languageCode} dir={e.direction}>{e.phrase}</span>
      ))}
    </div>
  );
}
