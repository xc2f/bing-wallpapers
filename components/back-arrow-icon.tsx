export default function BackArrowIcon({
  size = 18,
  className = "",
}: {
  size?: number;
  className?: string;
} = {}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      className={`shrink-0 ${className}`.trim()}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 10H4m5-5-5 5 5 5" />
    </svg>
  );
}
