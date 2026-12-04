import { forwardRef, type ReactNode, type SVGProps } from "react";
import type { Icon as TablerIcon } from "@tabler/icons-react";

export interface SadaqahIconProps
  extends Omit<SVGProps<SVGSVGElement>, "stroke"> {
  size?: number | string;
  color?: string;
  stroke?: number | string;
  strokeWidth?: number | string;
  title?: string;
}

type BaseProps = SadaqahIconProps & { children: ReactNode };

const Base = forwardRef<SVGSVGElement, BaseProps>(function Base(
  {
    size = 24,
    color = "currentColor",
    stroke,
    strokeWidth,
    title,
    children,
    ...props
  },
  ref,
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth ?? stroke ?? 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
});

const CreateSadaqahIconBase = forwardRef<SVGSVGElement, SadaqahIconProps>(
  (props, ref) => (
    <Base {...props} ref={ref}>
      <path d="M10 21v-9M10 15c-4 0-7-2-7-6 4 0 7 2 7 6zM10 12c0-4 2-6 6-6 0 4-2 6-6 6zM6 21h8M18 14v6M15 17h6" />
    </Base>
  ),
);

CreateSadaqahIconBase.displayName = "CreateSadaqahIcon";

const MySadaqatIconBase = forwardRef<SVGSVGElement, SadaqahIconProps>(
  (props, ref) => (
    <Base {...props} ref={ref}>
      <path d="M3 21h18M8 21v-9M8 12C8 9 6 7 3 7c0 3 2 5 5 5zM8 12c0-3 1.5-5 4-5 0 3-1.5 5-4 5zM17 21v-5M17 16c0-2.5-1.5-4-4-4 0 2.5 1.5 4 4 4zM17 16c0-2.5 1.5-4 4-4 0 2.5-1.5 4-4 4z" />
    </Base>
  ),
);

MySadaqatIconBase.displayName = "MySadaqatIcon";

/** Tabler-compatible exports so the shared navigation/AppIcon path can use them. */
export const CreateSadaqahIcon =
  CreateSadaqahIconBase as unknown as TablerIcon;
export const MySadaqatIcon = MySadaqatIconBase as unknown as TablerIcon;
