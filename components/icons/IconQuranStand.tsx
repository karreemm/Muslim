import { forwardRef, type SVGProps } from "react";

export interface IconQuranStandProps
  extends Omit<SVGProps<SVGSVGElement>, "stroke"> {
  stroke?: number | string;
  size?: number | string;
  color?: string;
  title?: string;
}

const IconQuranStand = forwardRef<SVGSVGElement, IconQuranStandProps>(
  ({ size = 24, color = "currentColor", stroke = 2, title, ...props }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {title && <title>{title}</title>}
      <path d="M12 5.500C10 3 6.500 4 4 2L1.500 11.500 12 16l10.500-4.500L20 2c-2.500 2-6 1-8 3.500Z" />
      <path d="M12 5.500V16" />
      <path d="M4.500 13L3 22c3.500-1.500 5.500-4 9-4s5.500 2.500 9 4l-1.500-9" />
      <path
        d="M6 6.500c1.500.5 2.500.5 3.500 1.200M5.500 9.500c1.500.5 2.800 1 4 2M18 6.500c-1.500.5-2.500.5-3.500 1.200M18.500 9.500c-1.500.5-2.800 1-4 2"
        strokeWidth={Number(stroke) * 0.65}
      />
    </svg>
  ),
);

IconQuranStand.displayName = "IconQuranStand";

export default IconQuranStand;
