import { forwardRef, type SVGProps } from "react";

export interface IconPageSingleProps extends Omit<SVGProps<SVGSVGElement>, "stroke"> {
  size?: number | string;
  color?: string;
  stroke?: number | string;
  title?: string;
}

const IconPageSingle = forwardRef<SVGSVGElement, IconPageSingleProps>(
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
      <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M9 8h6M9 12h6M9 16h6" />
    </svg>
  ),
);

IconPageSingle.displayName = "IconPageSingle";
export default IconPageSingle;
