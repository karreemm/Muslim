import type { SVGProps } from "react";

type MyTafseerIconProps = Omit<
  SVGProps<SVGSVGElement>,
  "stroke" | "strokeWidth"
> & {
  size?: number | string;
  stroke?: number | string;
  strokeWidth?: number;
};

export function MyTafseerIcon({
  size = 24,
  stroke,
  strokeWidth = 2.4,
  ...props
}: MyTafseerIconProps) {
  const resolvedStrokeWidth =
    stroke !== undefined ? Number(stroke) : strokeWidth;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={
        Number.isFinite(resolvedStrokeWidth) ? resolvedStrokeWidth : strokeWidth
      }
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {/* open book */}
      <path d="M3.4 11.6C6.2 10.5 9.2 10.8 12 12.5V21.2C9.2 19.5 6.2 19.2 3.4 20.2z" />
      <path d="M20.6 11.6C17.8 10.5 14.8 10.8 12 12.5V21.2C14.8 19.5 17.8 19.2 20.6 20.2z" />
      {/* light rays */}
      <path d="M12 2.4V5.4M4.6 4.4L6.2 6.4M19.4 4.4L17.8 6.4" />
      {/* saved bookmark inside the right page */}
      <path
        d="M14.7 10.8H17.9V18L16.3 16.7L14.7 18z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}
