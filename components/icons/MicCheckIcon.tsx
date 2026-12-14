import { useId, type SVGProps } from "react";

type MicCheckIconProps = SVGProps<SVGSVGElement> & {
  size?: number | string;
  strokeWidth?: number;
  /** Ignored; AppIcon passes a Tabler-style stroke prop. */
  stroke?: number | string;
};

export function MicCheckIcon({
  size = 24,
  strokeWidth = 1.8,
  stroke: _stroke,
  ...props
}: MicCheckIconProps) {
  const maskId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="24"
        height="24"
      >
        <rect width="24" height="24" fill="white" />
        <circle cx="17.5" cy="17.5" r="5.8" fill="black" />
      </mask>
      <g mask={`url(#${maskId})`}>
        <rect x="7" y="2.5" width="6" height="11" rx="3" />
        <path d="M4.5 10.5a5.5 5.5 0 0 0 11 0M10 16v5M6.5 21h7" />
      </g>
      <circle cx="17.5" cy="17.5" r="4.2" />
      <path d="M15.6 17.6l1.4 1.4 2.6-2.8" />
    </svg>
  );
}
