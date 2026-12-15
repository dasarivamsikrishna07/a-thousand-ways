/** Small inline icons. Decorative: buttons carry their own accessible names. */
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false };

export const PlayIcon = () => (<svg {...base}><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" /></svg>);
export const PauseIcon = () => (<svg {...base}><path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth={2.4} /></svg>);
export const RestartIcon = () => (<svg {...base}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.5 4.5v3.8h3.8" /></svg>);
export const GlobeIcon = () => (<svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" /></svg>);
export const SlidersIcon = () => (<svg {...base}><path d="M5 7h9M18 7h1M5 17h3M12 17h7" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>);
export const SoundOnIcon = () => (<svg {...base}><path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>);
export const SoundOffIcon = () => (<svg {...base}><path d="M5 9.5h3l4-3.5v12l-4-3.5H5z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></svg>);
export const CloseIcon = () => (<svg {...base}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>);
export const StarIcon = () => (
  <svg {...base} viewBox="0 0 24 24"><path d="M12 2.8l2.6 6 6.5.6-4.9 4.3 1.5 6.4L12 16.8l-5.7 3.3 1.5-6.4-4.9-4.3 6.5-.6z" fill="currentColor" stroke="none" /></svg>
);
