import type { SVGProps } from "react";

type BaseProps = Omit<SVGProps<SVGSVGElement>, "color" | "stroke" | "strokeWidth"> & {
  /** Fill color. Use "none" for outline only. */
  color?: string;
  /** Outline color. */
  stroke?: string;
  /** Outline thickness in screen pixels (stays the same at any size). */
  strokeWidth?: number;
  /** Accessible name. */
  title?: string;
};

export type MuslimLogoProps = BaseProps & {
  /**
   * Height of the logo. Width follows automatically.
   * Minimum suggested height: 44px, so "APP" stays readable.
   * For smaller spaces use MuslimIcon.
   */
  size?: number | string;
  /** Color of "APP". */
  appColor?: string;
};

export type MuslimIconProps = BaseProps & {
  /** Width and height of the icon. */
  size?: number | string;
};

const RATIO = 3184 / 741;

export function MuslimLogo({
  size = 56,
  color = "hsl(var(--primary))",
  appColor = "hsl(var(--primary))",
  stroke = "none",
  strokeWidth = 0,
  title = "Muslim app",
  style,
  ...props
}: MuslimLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="68 -727 3184 741"
      height={size}
      width={typeof size === "number" ? size * RATIO : undefined}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      role="img"
      aria-label={title}
      style={{ overflow: "visible", ...style }}
      {...props}
    >
      <g transform="scale(1 -1)">
        <g fill={color}>
          <path vectorEffect="non-scaling-stroke" transform="translate(0.0 0)" d="M72 0V703H168L425 291L682 703H778V0H643V420L471 144H379L208 419V0Z" />
          <path vectorEffect="non-scaling-stroke" d="M947.7 483.0A305.1 305.1 0 1 1 1428.6 483.0A254.0 254.0 0 1 0 947.7 483.0Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(1526.3 0)" d="M224 -11Q183 -11 143.5 0.0Q104 11 71.0 30.5Q38 50 14 78L92 157Q117 129 150.0 115.0Q183 101 223 101Q255 101 271.5 110.0Q288 119 288 137Q288 157 270.5 168.0Q253 179 225.0 186.5Q197 194 166.5 203.5Q136 213 108.0 228.5Q80 244 62.5 271.5Q45 299 45 343Q45 389 67.5 423.0Q90 457 132.0 476.0Q174 495 231 495Q291 495 339.5 474.0Q388 453 420 411L341 332Q319 359 291.5 371.0Q264 383 232 383Q203 383 187.5 374.0Q172 365 172 349Q172 331 189.5 321.0Q207 311 235.0 303.5Q263 296 293.5 286.5Q324 277 351.5 260.0Q379 243 396.5 215.0Q414 187 414 143Q414 72 363.0 30.5Q312 -11 224 -11Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(1958.3 0)" d="M58 0V723H189V0Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(2193.3 0)" d="M58 0V483H190V0ZM124 561Q92 561 71.0 582.5Q50 604 50 636Q50 667 71.0 689.0Q92 711 124 711Q157 711 177.5 689.0Q198 667 198 636Q198 604 177.5 582.5Q157 561 124 561Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(2429.3 0)" d="M58 0V483H189V441Q206 458 229 471Q271 493 324 493Q374 493 415 471Q449 452 472 420Q496 451 531 470Q575 493 629.0 493.0Q683 493 726.0 470.5Q769 448 794.0 406.0Q819 364 819 306V0H688V285Q688 327 661.5 350.5Q635 374 596 374Q571 374 549.5 363.5Q528 353 516.0 333.0Q504 313 504 285V0H373V285Q373 327 346.5 350.5Q320 374 281 374Q255 374 234.0 363.5Q213 353 201.0 333.0Q189 313 189 285V0Z" />
        </g>
        <g fill={appColor}>
          <path vectorEffect="non-scaling-stroke" transform="translate(957.9 545.5) scale(0.2240)" d="M20 0 303 703H414L696 0H551L502 131H212L162 0ZM458 245 358 511 256 245Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(1131.5 545.5) scale(0.2240)" d="M72 0V703H349Q416 703 469.5 676.0Q523 649 554.0 599.5Q585 550 585.0 482.0Q585 414 554.0 364.5Q523 315 469.5 288.0Q416 261 349 261H208V0ZM208 592V372H335Q367 372 393.0 385.0Q419 398 434.0 422.5Q449 447 449 482Q449 516 434.0 541.0Q419 566 393.0 579.0Q367 592 335 592Z" />
          <path vectorEffect="non-scaling-stroke" transform="translate(1282.9 545.5) scale(0.2240)" d="M72 0V703H349Q416 703 469.5 676.0Q523 649 554.0 599.5Q585 550 585.0 482.0Q585 414 554.0 364.5Q523 315 469.5 288.0Q416 261 349 261H208V0ZM208 592V372H335Q367 372 393.0 385.0Q419 398 434.0 422.5Q449 447 449 482Q449 516 434.0 541.0Q419 566 393.0 579.0Q367 592 335 592Z" />
        </g>
      </g>
    </svg>
  );
}

export function MuslimIcon({
  size = 48,
  color = "hsl(var(--primary))",
  stroke = "none",
  strokeWidth = 0,
  title = "Muslim",
  style,
  ...props
}: MuslimIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-305 -542 610 610"
      width={size}
      height={size}
      fill={color}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      role="img"
      aria-label={title}
      style={{ overflow: "visible", ...style }}
      {...props}
    >
      <path
        vectorEffect="non-scaling-stroke"
        transform="scale(1 -1)"
        d="M-240.5 483.0A305.1 305.1 0 1 1 240.5 483.0A254.0 254.0 0 1 0 -240.5 483.0Z"
      />
    </svg>
  );
}
