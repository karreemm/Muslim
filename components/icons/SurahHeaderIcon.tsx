"use client";

import { useId, type SVGProps } from "react";

export type SurahHeaderIconProps = Omit<
  SVGProps<SVGSVGElement>,
  "color" | "strokeWidth"
> & {
  /** Line colour. Defaults to the parent's text colour. */
  color?: string;
  /** Line thickness in viewBox units (the artwork is 2009.5 wide). */
  strokeWidth?: number;
  /** Show the rounded outer border. */
  showFrame?: boolean;
  /** Accessible name. Without it the icon is treated as decorative. */
  title?: string;
};

export default function SurahHeaderIcon({
  color = "currentColor",
  strokeWidth = 4.5,
  showFrame = true,
  title,
  ...props
}: SurahHeaderIconProps) {
  const id = `surah-half-${useId().replace(/:/g, "")}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 2009.5 291"
      width="100%"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {title && <title>{title}</title>}
      {showFrame && <rect x="2" y="8" width="2005.5" height="278" rx="16" />}
      <g id={id}>
        <path d="M28 34.7H413.3C468.3 34.7 512.3 86.7 512.3 147.7C512.3 209.3 468.3 261.7 413.3 261.7H28" />
        <path d="M27 62V230" />
        <path d="M28 100C32.7 119.3 40 133.3 48 147.7C40 162.7 32.7 180 28 200" />
        <path d="M292 98.7C278.3 75 256.7 57.7 232 57.7H48.3C49 96.7 55 123.3 76.7 147.7C101.7 181.7 139.3 204.3 176.7 204.3C201.7 204.3 220.7 180 220.7 147.7C220.7 115 201.7 90 176.7 90C140 90 103.3 115 76.7 147.7C58.3 173.3 49 200 48.3 238.3H232.7C273.3 238.3 304.7 196.7 304.7 147.7C304.7 106.7 316.7 80 346.7 57.7H285.7C295 65 303.3 75 309.7 85" />
        <path d="M309 212.3C301.7 222.7 295 230.7 285.7 238.3H346.7C335 226.7 325 213.3 316.3 200.7" />
        <path d="M67 77.3C68 90 70.7 101.7 76.7 112.3C93.3 95 113.3 81.7 136 76" />
        <path d="M67 219.3C68 206.7 70.7 193.3 76.7 182.3C93.3 201.7 113.3 213.3 136.7 219.7" />
        <path d="M130.7 118.7C124 135 124 158.3 131.3 175.7" />
        <path d="M222.7 81.3C256.7 83.3 284 113.3 284 147.7C284 183.3 256.7 213.3 222.7 213.3C238.3 196.7 246.7 173.3 246.7 147.7C246.7 120 238.3 96.7 222.7 81.3Z" />
        <path d="M475 34H590C560 36.7 530 53.3 514 77.3C505 60 491.7 45 475 34Z" />
        <path d="M476.7 262H590.7C560 259.3 531.7 241.7 514 218.3C505 235 491.7 251.7 476.7 262Z" />
        <path d="M403.3 135.3C396.7 123.3 393.3 96.7 408 81C422.7 96.7 419.3 123.3 412.7 135.3" />
        <path d="M403.3 160.3C396.7 172 393.3 198.7 408 214.3C422.7 198.7 419.3 172 412.7 160.3" />
        <path d="M395.7 143.3C383.3 132.7 361.7 132 347 148C361.7 163.3 383.3 162.7 395.7 152.7" />
        <path d="M420.3 143.3C432.7 132.7 454.3 132 469 148C454.3 163.3 432.7 162.7 420.3 152.7" />
        <path d="M398 139.3C383.3 136.7 363.3 120 364.7 100.3C383.3 99.3 401.7 118.3 404 135.3" />
        <path d="M418 139.3C432.7 136.7 452.7 120 451.3 100.3C432.7 99.3 414.3 118.3 412 135.3" />
        <path d="M397.7 156.7C383.3 159 363.3 175.7 364.7 195.3C383.3 196.3 401.7 177.3 403.7 160.7" />
        <path d="M418.3 156.7C432.7 159 452.7 175.7 451.3 195.3C432.7 196.3 414.3 177.3 412.3 160.7" />
        <ellipse cx="173" cy="147.7" rx="25" ry="31" />
        <ellipse cx="408" cy="148" rx="82" ry="90" />
        <circle cx="408" cy="148" r="13.3" />
        <circle cx="85.7" cy="79" r="5.3" />
        <circle cx="86" cy="217.3" r="5.3" />
        <circle cx="207" cy="79" r="5.3" />
        <circle cx="207.3" cy="217.3" r="5.3" />
        <circle cx="105.3" cy="145.7" r="5.3" />
        <circle cx="173" cy="147.7" r="5.3" />
        <circle cx="261.7" cy="126.3" r="5.3" />
        <circle cx="266.3" cy="148" r="5.3" />
        <circle cx="261.7" cy="170.3" r="5.3" />
        <circle cx="515.7" cy="49.7" r="5.3" />
        <circle cx="516.7" cy="247.3" r="5.3" />
        <circle cx="385" cy="89.7" r="5.3" />
        <circle cx="430.3" cy="89.7" r="5.3" />
        <circle cx="353.3" cy="124.3" r="5.3" />
        <circle cx="462" cy="124.3" r="5.3" />
        <circle cx="353.3" cy="172" r="5.3" />
        <circle cx="462" cy="172" r="5.3" />
        <circle cx="385" cy="207" r="5.3" />
        <circle cx="430.3" cy="207" r="5.3" />
        <path d="M1006 34.7H614.3L590 58.3H587.3C543.3 61.7 512.3 106.7 512.3 147.7C512.3 190 543.3 234.7 587.3 238H590.7L614.3 261.3H1006" />
      </g>
      {/* Right half is a mirror of the left */}
      <use href={`#${id}`} transform="matrix(-1 0 0 1 2009.5 0)" />
    </svg>
  );
}
