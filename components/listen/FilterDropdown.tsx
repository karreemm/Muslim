"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconChevronDown } from "@tabler/icons-react";
import { AppIcon } from "@/components/icons/AppIcon";

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  label: string;
  selectedLabel: string;
  isOpen: boolean;
  setIsOpen: (value: boolean) => void;
  items: FilterOption[];
  onSelect: (value: string) => void;
  disabled?: boolean;
}

export default function FilterDropdown({
  label,
  selectedLabel,
  isOpen,
  setIsOpen,
  items,
  onSelect,
  disabled = false,
}: FilterDropdownProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    setDropdownStyle({
      position: "fixed",
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    });
  }, []);

  useEffect(() => {
    if (isOpen) updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current?.contains(target)) return;
      if (containerRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, setIsOpen]);

  const dropdown =
    isOpen && !disabled && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={dropdownRef}
            style={dropdownStyle}
            className="surface-panel scroll-fade-bottom max-h-72 overflow-y-auto p-1 shadow-2xl backdrop-blur-xl"
          >
            {items.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  onSelect(item.value);
                  setIsOpen(false);
                }}
                className={`w-full rounded-lg px-3 py-2.5 text-start text-sm transition-colors hover:bg-muted ${
                  item.label === selectedLabel
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className="relative flex w-full min-w-0 items-center gap-2">
      <span className="shrink-0 whitespace-nowrap text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <div className="relative min-w-0 flex-1">
        <button
          ref={buttonRef}
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen(!isOpen)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/70 px-4 py-2 text-sm text-foreground transition-all duration-200 hover:border-primary/40 hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="truncate text-start">{selectedLabel}</span>
          <AppIcon
            icon={IconChevronDown}
            className={`text-xs text-muted-foreground transition-transform duration-200 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>
      {dropdown}
    </div>
  );
}
