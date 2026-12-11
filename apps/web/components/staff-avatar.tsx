export function StaffAvatar({ src, name }: { src?: string | null; name?: string }) {
  if (src) return <img alt={name ?? ""} src={src} />;
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <circle cx="48" cy="48" r="48" fill="#dfe7ff" />
      <circle cx="48" cy="40" r="18" fill="#f3c7a6" />
      <path d="M30 36c2-14 10-20 18-20s16 6 18 20" fill="#2b2a45" />
      <ellipse cx="48" cy="30" rx="20" ry="8" fill="#1f1e36" />
      <rect x="28" y="36" width="40" height="7" rx="3.5" fill="#c14b3d" />
      <circle cx="40" cy="40" r="5.2" fill="#fff" stroke="#c14b3d" strokeWidth="1.6" />
      <circle cx="56" cy="40" r="5.2" fill="#fff" stroke="#c14b3d" strokeWidth="1.6" />
      <circle cx="40" cy="40" r="2.2" fill="#2b2a45" />
      <circle cx="56" cy="40" r="2.2" fill="#2b2a45" />
      <path d="M44 44c2 2 6 2 8 0" fill="none" stroke="#c98a72" strokeWidth="1.4" />
      <path d="M22 96c4-24 14-34 26-34s22 10 26 34" fill="#3d5de0" />
      <path d="M42 62h12l4 34H38z" fill="#c14b3d" />
      <path d="M36 70h24v6H36z" fill="#2f4ec4" />
    </svg>
  );
}
