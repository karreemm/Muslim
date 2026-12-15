import type { SVGProps } from "react";

export interface KaabaIconProps extends Omit<SVGProps<SVGSVGElement>, "stroke"> {
  /** Width and height in px (or any CSS length). Matches Tabler's `size` prop. */
  size?: number | string;
  /** Fill color. Defaults to `currentColor` so it follows the parent's text color. */
  color?: string;
  /** Accepted for Tabler API compatibility; this is a solid glyph, so it is ignored. */
  stroke?: number | string;
}

const BAND_PATH = "M12 1 2.5 6.3 2.5 7.95 12 3.65 21.5 7.95 21.5 6.3Z";

const BODY_PATH =
  "M12 5.75 2.5 9.31 2.5 10.59 3.74 10.13 4.01 10.22 4.01 10.86 3.83 11.04 2.5 11.32 2.5 20 12 23 21.5 20 21.5 11.32 20.17 11.04 19.99 10.86 19.99 10.22 20.26 10.13 21.5 10.59 21.5 9.31Z" +
  // Kiswa window cut-outs (drawn with evenodd so they punch through the body)
  "M16.34 9.22 16.7 9.12 18.53 9.67 18.62 10.49 18.16 10.59 16.43 10.13Z" +
  "M7.66 9.22 7.66 9.95 7.48 10.13 5.84 10.59 5.29 10.4 5.47 9.67 7.21 9.12Z" +
  "M15.24 8.85 15.61 9.12 15.42 9.76 14.97 9.31Z" +
  "M8.67 8.76 9.03 9.22 8.76 9.76 8.39 9.49Z" +
  "M9.76 8.49 12.23 7.85 14.15 8.39 14.24 9.49 13.96 9.58 11.95 9.03 9.85 9.58Z";

/**
 * Solid Kaaba glyph, traced from a reference image onto a 24×24 grid.
 * Drop-in alongside Tabler icons: <KaabaIcon size={20} color="currentColor" />
 */
export function KaabaIcon({
  size = 24,
  color = "currentColor",
  stroke: _stroke,
  ...rest
}: KaabaIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      aria-hidden={rest["aria-label"] ? undefined : true}
      {...rest}
    >
      <path fillRule="evenodd" clipRule="evenodd" d={BAND_PATH} />
      <path fillRule="evenodd" clipRule="evenodd" d={BODY_PATH} />
    </svg>
  );
}

export default KaabaIcon;
