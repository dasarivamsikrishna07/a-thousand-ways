const BURST = ["💖", "💗", "💕", "✨", "💞", "🩷"];

/** One-shot ring of hearts flying outward from the centre of its container. */
export function HeartBurst({ count = 18 }: { count?: number }) {
  return (
    <div className="heart-burst" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 120 + (i % 3) * 45;
        return (
          <span
            key={i}
            className="heart-burst__heart"
            style={{
              ["--dx" as string]: `${Math.cos(angle) * dist}px`,
              ["--dy" as string]: `${Math.sin(angle) * dist}px`,
              animationDelay: `${(i % 4) * 40}ms`,
            }}
          >
            {BURST[i % BURST.length]}
          </span>
        );
      })}
    </div>
  );
}
