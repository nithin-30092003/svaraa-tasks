/** Lotus mark used next to the "svaraa" wordmark. */
export function SvaraaLogo({ className }: { className?: string }) {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden
    >
      {petals.map((deg) => (
        <ellipse key={deg} cx="20" cy="11" rx="4.2" ry="8.5" transform={`rotate(${deg} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="3" />
    </svg>
  );
}
