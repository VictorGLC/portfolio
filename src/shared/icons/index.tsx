export function BrazilFlag() {
  return (
    <svg className="br-flag" width="16" height="11" viewBox="0 0 20 14" role="img" aria-label="Brasil">
      <rect width="20" height="14" rx="1.4" fill="#1e6f43" />
      <polygon points="10,1.7 18.1,7 10,12.3 1.9,7" fill="#d3a629" />
      <circle cx="10" cy="7" r="3.1" fill="#1f3a70" />
      <path
        d="M7.1 6.3 Q10 5.5 12.9 7.2"
        fill="none"
        stroke="#e8e5de"
        strokeWidth="0.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.02c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.12 3.06.74.81 1.18 1.83 1.18 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  )
}

export function LinkedInIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14Zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75ZM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68Zm1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  )
}

export function HomeIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 9.2L10 3.8l6.5 5.4" />
      <path d="M5.5 8.5V16h9V8.5" />
    </svg>
  )
}

export function MonitorIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="14" height="9.5" rx="2.2" />
      <path d="M7.5 16.5h5M10 13.5v3" />
    </svg>
  )
}

export function BoardIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.2" y="4.2" width="13.6" height="11.6" rx="2.2" />
      <circle cx="8" cy="8.8" r="1.6" />
      <path d="M11.6 8.5h2.8M6.5 12.6h7.2" />
    </svg>
  )
}

export function PdfIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9V2h8l4 4v3M12 2v4h4M4 17v1h12v-1" />
      <path d="M2 16v-5h2a1.4 1.4 0 0 1 0 2.8H2M8 11v5h1a2.5 2.5 0 0 0 0-5ZM14 16v-5h4m-4 2.5h3" />
    </svg>
  )
}

export function GalleryIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.2" y="4.2" width="13.6" height="11.6" rx="2.2" />
      <path d="M4.5 13.5l3.6-3.4 2.7 2.4 2.2-2 2.6 3" />
      <circle cx="13.2" cy="7.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path d="M5.2 5.2L14.8 14.8" />
          <path d="M14.8 5.2L5.2 14.8" />
        </>
      ) : (
        <>
          <path d="M3.5 5.8H16.5" />
          <path d="M3.5 10H13.8" />
          <path d="M3.5 14.2H16.5" />
        </>
      )}
    </svg>
  )
}
