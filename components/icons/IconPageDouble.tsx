import { forwardRef, type SVGProps } from "react";

export interface IconPageDoubleProps extends Omit<SVGProps<SVGSVGElement>, "stroke"> {
  size?: number | string;
  color?: string;
  stroke?: number | string;
  title?: string;
}

const IconPageDouble = forwardRef<SVGSVGElement, IconPageDoubleProps>(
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
      <path d="M4 4h4.500a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M15.500 4H20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4.500a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M5.500 8.500h1.500M5.500 12h1.500M5.500 15.500h1.500M17 8.500h1.500M17 12h1.500M17 15.500h1.500" />
    </svg>
  ),
);

IconPageDouble.displayName = "IconPageDouble";
export default IconPageDouble;
