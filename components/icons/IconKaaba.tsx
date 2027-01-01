import { forwardRef, useId, type SVGProps } from "react";

export interface IconKaabaProps
  extends Omit<SVGProps<SVGSVGElement>, "stroke" | "color"> {
  size?: number | string;
  /** Leave empty for the original colors; set it for a one-color icon. */
  color?: string;
  title?: string;
}

const CUBE = "M256 40 456 96V408L256 472 56 408V96Z";

const DETAILS = [
  "M56 119 256 183 456 119V151L256 215 56 151Z", // band
  "M80 191 128 206V238L80 223Z",
  "M176 222 192 240 176 256 160 240Z",
  "M224 237 256 247 288 237V269L256 279 224 269Z",
  "M336 222 352 240 336 256 320 240Z",
  "M384 206 432 191V223L384 238Z",
].join("");

const DOOR = "M288 328 360 304V438.6L288 461.7Z";

const IconKaaba = forwardRef<SVGSVGElement, IconKaabaProps>(
  ({ size = 24, color, title, ...props }, ref) => {
    const maskId = `kaaba-${useId().replace(/:/g, "")}`;

    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 512 512"
        fill="none"
        role={title ? "img" : undefined}
        aria-hidden={title ? undefined : true}
        {...props}
      >
        {title && <title>{title}</title>}
        {color ? (
          <>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="512"
              height="512"
            >
              <path d={CUBE} fill="#fff" />
              <path d={DETAILS + DOOR} fill="#000" />
              {/* gap between the roof and the walls */}
              <path d="M56 96 256 160 456 96" stroke="#000" strokeWidth="10" />
            </mask>
            <path d={CUBE} fill={color} mask={`url(#${maskId})`} />
          </>
        ) : (
          <>
            {/* left and right walls */}
            <path d="M56 96 256 160V472L56 408Z" fill="#1a1a1a" />
            <path d="M256 160 456 96V408L256 472Z" fill="#000" />
            {/* roof */}
            <path d="M56 96 256 40 456 96 256 160Z" fill="#4d4d4d" />
            <path d="M108 112.6 256 72 404 112.6 256 160Z" fill="#333" />
            {/* band and ornaments */}
            <path d={DETAILS} fill="#fbd63b" />
            <path
              d="M256 183 456 119V151L256 215ZM256 247 288 237V269L256 279ZM336 222 352 240 336 256 320 240ZM384 206 432 191V223L384 238Z"
              fill="#f8be31"
            />
            {/* door */}
            <path d={DOOR} fill="#f8be31" />
            <path
              d="M360 304V438.6L288 461.7C336 442 358 398 358 340Z"
              fill="#f7a62b"
            />
          </>
        )}
      </svg>
    );
  },
);

IconKaaba.displayName = "IconKaaba";
export default IconKaaba;
