"use client";

import { useState } from "react";
import { IconSearch } from "@tabler/icons-react";

import FilterDropdown, { type FilterOption } from "@/components/listen/FilterDropdown";
import { AppIcon } from "@/components/icons/AppIcon";
import { useMainNavbarOffset } from "@/hooks/general/useMainNavbarOffset";

export interface SearchFilter {
  key: string;
  label: string;
  selectedLabel: string;
  items: FilterOption[];
  onSelect: (value: string) => void;
}

interface SearchNavbarProps {
  language: string;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
  } | null;
  filters: SearchFilter[];
}

/** Shared sticky search/filter bar used by Quran, listen, radio, and hadith. */
export default function SearchNavbar({ search, filters }: SearchNavbarProps) {
  const mainNavbarOffset = useMainNavbarOffset();
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  return (
    <div
      className="sticky z-40 w-full border-b border-border bg-background/80 backdrop-blur-xl transition-[top] duration-300 ease-out"
      style={{ top: `${mainNavbarOffset}px` }}
    >
      <div className="mx-auto w-[92%] max-w-7xl pt-[var(--page-top)] pb-4 lg:py-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          {search ? (
            <form
              className="relative w-full lg:w-[400px]"
              onSubmit={(event) => event.preventDefault()}
            >
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                <AppIcon icon={IconSearch} className="text-sm text-foreground/60" />
              </div>
              <input
                type="search"
                value={search.value}
                onChange={(event) => search.onChange(event.target.value)}
                placeholder={search.placeholder}
                className="w-full rounded-2xl bg-card border border-border py-3 pl-11 pr-4 text-foreground outline-none transition-all duration-300 placeholder:text-muted-foreground/60 hover:border-border/80 focus:border-primary"
              />
            </form>
          ) : (
            <span />
          )}

          {filters.length > 0 ? (
            <div className="flex flex-wrap items-center gap-4">
              {filters.map((filter) => (
                <div key={filter.key} className="w-full sm:w-64">
                  <FilterDropdown
                    label={filter.label}
                    selectedLabel={filter.selectedLabel}
                    isOpen={openFilter === filter.key}
                    setIsOpen={(open) => setOpenFilter(open ? filter.key : null)}
                    items={filter.items}
                    onSelect={filter.onSelect}
                    disabled={filter.items.length <= 1}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
