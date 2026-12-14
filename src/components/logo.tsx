export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#0f1a2e" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="#2f8bff" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="3.2" fill="#2f8bff" />
    </svg>
  );
}
