import type { Icon as TablerIcon, IconProps } from "@tabler/icons-react";

export type AppIconProps = IconProps & {
  icon: TablerIcon;
};

/**
 * Thin adapter around Tabler icons so existing text-based sizing continues to
 * work. Tabler defaults to 24px, while the previous Font Awesome icons sized
 * themselves from the current font size.
 */
export function AppIcon({
  icon: IconComponent,
  size = "1em",
  stroke = 2,
  ...props
}: AppIconProps) {
  return (
    <IconComponent
      size={size}
      stroke={stroke}
      focusable="false"
      aria-hidden="true"
      {...props}
    />
  );
}
