import type { Icon as TablerIcon } from "@tabler/icons-react";

export type TranslateFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

export type ArrowIcon = TablerIcon;
