import type { ReactNode, SVGProps } from "react";
import type { Icon as TablerIcon } from "@tabler/icons-react";

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number | string;
};

type BaseProps = IconProps & { children: ReactNode };

function Base({ size = 24, children, ...props }: BaseProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

const sebhaBeads = [
  [9.8, 16.6], [12.8, 16.3], [16, 14.6], [18.6, 12], [20.3, 8.8], [20.6, 5.8], [19.5, 3.5],
  [17.2, 2.4], [14.2, 2.7], [11, 4.4], [8.4, 7], [6.7, 10.2], [6.4, 13.2],
];

export const SebhaIcon = ({ size = 24, ...props }: IconProps) => (
  <Base size={size} {...props} fill="currentColor" stroke="none">
    {sebhaBeads.map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="1.35" />
    ))}
    <ellipse cx="6.6" cy="16.6" rx="1.2" ry="2.1" transform="rotate(45 6.6 16.6)" />
    <path
      d="M5.2 18l-.8.8M4.6 18.4C3 19 2 20.5 2 22.5M4.6 18.6c-.6 1.2-.5 2.5.2 3.9M4.8 18.6c.2 1 1 2 2.4 2.7"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
    />
  </Base>
);

export const SebhaNavIcon = SebhaIcon as unknown as TablerIcon;
