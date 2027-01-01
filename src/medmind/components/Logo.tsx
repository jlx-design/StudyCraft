// Open book M: two pages form an M, amber spark above. "tile" adds the cobalt app-icon square.
export default function Logo({ size = 96, tile = false }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} viewBox={tile ? '0 0 80 80' : '8 10 64 56'} role="img" aria-label="StudyCraft logo">
      {tile && <rect width="80" height="80" rx="20" fill="#2447E8" />}
      <path d="M15 58V30Q28 25 40 36V60Q28 52 15 58Z" fill="#fff" />
      <path d="M65 58V30Q52 25 40 36V60Q52 52 65 58Z" fill="#fff" fillOpacity=".72" />
      <circle cx="40" cy="19" r="5" fill="#F7C948" />
    </svg>);
}
