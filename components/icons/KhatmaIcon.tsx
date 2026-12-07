"use client";

import { useId, type SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

export function KhatmaIcon({ size = 24, ...props }: IconProps) {
  const maskId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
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
        <path
          d="M15 12l2 2 3-4"
          fill="none"
          stroke="black"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path d="M2 5c4-1.5 7-.5 9 1v14c-2-1.5-5-2-9-1z" />
        <path d="M22 5c-4-1.5-7-.5-9 1v14c2-1.5 5-2 9-1z" />
      </g>
    </svg>
  );
}

export default KhatmaIcon;
