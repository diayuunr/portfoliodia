/**
 * Lightweight placeholder shown while a 3D chunk downloads (and on the server).
 * Pure CSS, no three.js imports. The glowing orb echoes the lantern so the
 * swap to the real scene feels continuous.
 */
export default function SceneFallback({ label = "Loading scene…" }: { label?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-6" role="status" aria-live="polite">
      <div className="relative flex h-40 w-40 items-center justify-center">
        <div className="lantern-halo absolute inset-0 rounded-full animate-flicker" />
        <div className="h-10 w-10 rounded-full bg-lantern/70 shadow-lantern animate-float-slow" />
      </div>
      <span className="eyebrow">{label}</span>
    </div>
  );
}
