export function CampusLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      <path d="M16 6L26 11.2L16 16.4L6 11.2L16 6Z" fill="#FFFFFF" />
      <path
        d="M9.5 14.5V20.5C9.5 22.6 12.4 24.5 16 24.5C19.6 24.5 22.5 22.6 22.5 20.5V14.5L16 17.9L9.5 14.5Z"
        fill="#DDD6FE"
      />
      <circle cx="25" cy="18.5" r="1.75" fill="#C4B5FD" />
    </svg>
  );
}
