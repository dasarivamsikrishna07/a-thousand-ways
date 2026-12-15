"use client";

import { useId, useRef, useState, useCallback } from "react";
import { PALETTES, PALETTE_IDS } from "@/lib/animation/palettes";
import type { Density, PaletteId } from "@/lib/animation/types";
import { GlobeIcon, PauseIcon, PlayIcon, RestartIcon, SlidersIcon, SoundOffIcon, SoundOnIcon } from "./icons";
import { useDialogFocus } from "./useDialogFocus";

export interface Preferences {
  speed: number;
  density: Density;
  scale: number;
  palette: PaletteId;
  muted: boolean;
}

interface Props {
  prefs: Preferences;
  onPrefs: (next: Partial<Preferences>) => void;
  paused: boolean;
  onTogglePause: () => void;
  onRestart: () => void;
  explorerOpen: boolean;
  onToggleExplorer: () => void;
  explorerButtonRef: React.RefObject<HTMLButtonElement | null>;
  /** Show the sound toggle only when there is audio to control. */
  hasAudio: boolean;
}

const DENSITIES: Density[] = ["low", "medium", "high"];

const formatSpeed = (v: number) => `${v.toFixed(2).replace(/\.?0+$/, "")}×`;

export function AnimationControls({ explorerButtonRef, ...p }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const settingsBtn = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const closeSettings = useCallback(() => setSettingsOpen(false), [setSettingsOpen]);
  useDialogFocus(settingsOpen, panelRef, closeSettings, { modal: false, returnFocus: settingsBtn });

  return (
    <div className="controls">
      {settingsOpen && (
        <div ref={panelRef} id={panelId} className="settings-panel" role="group" aria-label="Animation settings">
          <div className="field">
            <span className="field__label">
              <label htmlFor={`${panelId}-speed`}>Speed</label>
              <output htmlFor={`${panelId}-speed`}>{formatSpeed(p.prefs.speed)}</output>
            </span>
            <input id={`${panelId}-speed`} type="range" min={0.25} max={2} step={0.25} value={p.prefs.speed}
              aria-valuetext={formatSpeed(p.prefs.speed)}
              onChange={(e) => p.onPrefs({ speed: Number(e.target.value) })} />
          </div>
          <div className="field">
            <span className="field__label">
              <label htmlFor={`${panelId}-scale`}>Heart size</label>
              <output htmlFor={`${panelId}-scale`}>{Math.round(p.prefs.scale * 100)}%</output>
            </span>
            <input id={`${panelId}-scale`} type="range" min={0.6} max={1} step={0.05} value={p.prefs.scale}
              aria-valuetext={`${Math.round(p.prefs.scale * 100)}%`}
              onChange={(e) => p.onPrefs({ scale: Number(e.target.value) })} />
          </div>
          <fieldset className="field">
            <legend className="field__label">Text density</legend>
            <div className="segmented">
              {DENSITIES.map((d) => (
                <label key={d} className="segmented__item">
                  <input type="radio" name="density" value={d} checked={p.prefs.density === d}
                    onChange={() => p.onPrefs({ density: d })} />
                  <span>{d[0].toUpperCase() + d.slice(1)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend className="field__label">Colours</legend>
            <div className="segmented">
              {PALETTE_IDS.map((id) => (
                <label key={id} className="segmented__item">
                  <input type="radio" name="palette" value={id} checked={p.prefs.palette === id}
                    onChange={() => p.onPrefs({ palette: id })} />
                  <span><i className={`swatch swatch--${id}`} aria-hidden="true" />{PALETTES[id].label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="control-bar" role="toolbar" aria-label="Animation controls">
        <button type="button" className="icon-btn" onClick={p.onTogglePause}
          aria-label={p.paused ? "Play animation" : "Pause animation"}>
          {p.paused ? <PlayIcon /> : <PauseIcon />}
        </button>
        <button type="button" className="icon-btn" onClick={p.onRestart} aria-label="Restart animation">
          <RestartIcon />
        </button>
        <button type="button" ref={explorerButtonRef} className="icon-btn icon-btn--label" onClick={p.onToggleExplorer}
          aria-expanded={p.explorerOpen} aria-controls="language-explorer">
          <GlobeIcon /><span>Languages</span>
        </button>
        <button type="button" ref={settingsBtn} className="icon-btn" onClick={() => setSettingsOpen((o) => !o)}
          aria-label="Settings" aria-expanded={settingsOpen} aria-controls={panelId}>
          <SlidersIcon />
        </button>
        {p.hasAudio && (
          <button type="button" className="icon-btn" onClick={() => p.onPrefs({ muted: !p.prefs.muted })}
            aria-label={p.prefs.muted ? "Turn sound on" : "Turn sound off"} aria-pressed={!p.prefs.muted}>
            {p.prefs.muted ? <SoundOffIcon /> : <SoundOnIcon />}
          </button>
        )}
      </div>
    </div>
  );
}
