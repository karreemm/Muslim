"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Loading from "./Loading";

import { useTranslation } from "@/hooks/general/useTranslation";
import DeleteConfirmModal from "@/components/modals/DeleteConfirmModal";
import { ClearAllButton } from "@/components/general/ClearAllButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { IconInbox } from "@tabler/icons-react";

interface Column<T> {
  key: string;
  title: string;
  width?: string;
  align?: "left" | "center" | "right";
  hiddenOnMobile?: boolean;
  render?: (item: T, index: number) => React.ReactNode;
}

interface Action<T> {
  icon: React.ReactNode;
  label: string;
  onClick: (item: T) => void;
  variant?: "primary" | "destructive" | "ghost";
  href?: (item: T) => string;
  customRender?: (item: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  actions?: Action<T>[];
  keyExtractor: (item: T, index: number) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  clearAllAction?: {
    label: string;
    onClick: () => void;
    confirmationTitle?: string;
    confirmationDescription?: string;
    confirmText?: string;
    cancelText?: string;
  };
  isLoading?: boolean;
  showLatestBadge?: boolean;
  maxHeight?: string;
  containerClassName?: string;
  /** Keep the caller's order instead of reversing (newest-first data). */
  preserveOrder?: boolean;
  /** Key of the row whose details are open. */
  expandedKey?: string | null;
  /** Rendered below the matching row when it is expanded. */
  renderExpanded?: (item: T) => React.ReactNode;
  /** Called when a row body is clicked. Action buttons stop propagation. */
  onRowClick?: (item: T) => void;
  rowClassName?: (item: T) => string;
  /** When provided, phones render these cards instead of the table. */
  renderMobileCard?: (item: T, index: number) => React.ReactNode;
}

export default function DataTable<T>({
  columns,
  data,
  actions,
  keyExtractor,
  emptyTitle,
  emptyDescription,
  clearAllAction,
  isLoading = false,
  showLatestBadge = true,
  maxHeight = "50vh",
  containerClassName = "",
  preserveOrder = false,
  expandedKey = null,
  renderExpanded,
  onRowClick,
  rowClassName,
  renderMobileCard,
}: DataTableProps<T>) {
  const [mounted, setMounted] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [columnWidths, setColumnWidths] = useState<number[] | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const headerTableRef = useRef<HTMLTableElement>(null);
  const bodyTableRef = useRef<HTMLTableElement>(null);
  const lastContainerWidthRef = useRef(0);
  const measurementKeyRef = useRef<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    setMounted(true);
  }, []);

  const actionsHeaderLabel = t("common.actions");

  const displayData = preserveOrder ? data : [...data].reverse();
  const columnsSignature = `${columns
    .map(
      (col) =>
        `${col.key}:${col.title}:${col.hiddenOnMobile ? "hidden" : "shown"}`,
    )
    .join("|")}|actions:${actions?.length ?? 0}`;
  const measurementKey = `${columnsSignature}:${displayData.length}`;

  useEffect(() => {
    const container = bodyScrollRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (Math.abs(width - lastContainerWidthRef.current) < 1) return;
      lastContainerWidthRef.current = width;
      setContainerWidth(width);
      setColumnWidths(null);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (columnWidths !== null) {
      if (measurementKeyRef.current === measurementKey) return;
      measurementKeyRef.current = measurementKey;
      setColumnWidths(null);
      return;
    }
    const headerTable = headerTableRef.current;
    const bodyTable = bodyTableRef.current;
    if (!headerTable || !bodyTable) return;

    const headerCells = Array.from(
      headerTable.querySelectorAll<HTMLTableCellElement>("thead tr > *"),
    );
    const bodyCells = Array.from(
      bodyTable.querySelectorAll<HTMLTableCellElement>("tbody tr:first-child > *"),
    );
    const count = Math.max(headerCells.length, bodyCells.length);
    if (count === 0) return;

    const nextWidths = Array.from({ length: count }, (_, index) =>
      Math.max(
        headerCells[index]?.getBoundingClientRect().width ?? 0,
        bodyCells[index]?.getBoundingClientRect().width ?? 0,
      ),
    );
    const width = bodyTable.parentElement?.clientWidth ?? 0;
    measurementKeyRef.current = measurementKey;
    setContainerWidth((current) => (current === width ? current : width));
    setColumnWidths(nextWidths);
  }, [columnWidths, measurementKey]);

  const syncHeaderScroll = useCallback(() => {
    const header = headerScrollRef.current;
    const body = bodyScrollRef.current;
    if (!header || !body) return;
    header.scrollLeft = body.scrollLeft;
  }, []);

  const measuredTotalWidth = columnWidths
    ? columnWidths.reduce((sum, width) => sum + width, 0)
    : 0;
  const tableWidth = Math.max(measuredTotalWidth, containerWidth);
  const tableStyle: React.CSSProperties =
    columnWidths === null
      ? {
          width: "max-content",
          visibility: "hidden",
        }
      : {
          tableLayout: "fixed",
          width: `${tableWidth}px`,
          minWidth: `${tableWidth}px`,
        };

  if (isLoading) {
    return <Loading />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={<IconInbox className="h-10 w-10" />}
        title={emptyTitle || t("common.noResults")}
        description={emptyDescription}
        className={`transition-all duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      />
    );
  }

  return (
    <div
      className={`
        space-y-6
        transition-all duration-500
        ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}
        ${containerClassName}
      `}
    >
      {renderMobileCard ? (
        <div className="space-y-3 md:hidden">
          {displayData.map((item, idx) => (
            <React.Fragment key={keyExtractor(item, idx)}>
              {renderMobileCard(item, idx)}
            </React.Fragment>
          ))}
        </div>
      ) : null}

      <div className={renderMobileCard ? "hidden md:block" : undefined}>
        <div className="surface-card relative shadow-lg overflow-hidden">
          <div ref={headerScrollRef} className="overflow-hidden bg-primary">
            <table ref={headerTableRef} className="w-full text-sm" style={tableStyle}>
              {columnWidths ? (
                <colgroup>
                  {columnWidths.map((width, index) => (
                    <col key={index} style={{ width: `${width}px` }} />
                  ))}
                </colgroup>
              ) : null}
              <thead className="bg-primary text-primary-foreground">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`
                      bg-primary py-3 px-3 sm:py-4 sm:px-6 font-semibold text-xs uppercase tracking-wider
                      ${col.align === "center" ? "text-center" : col.align === "right" ? "text-right" : "text-left"}
                      ${col.hiddenOnMobile ? "hidden md:table-cell" : ""}
                    `}
                      style={{ width: col.width }}
                    >
                      {col.title}
                    </th>
                  ))}
                  {actions && actions.length > 0 && (
                    <th
                      className="bg-primary py-3 px-3 sm:py-4 sm:px-6 font-semibold text-xs uppercase tracking-wider text-center"
                      suppressHydrationWarning
                    >
                      {actionsHeaderLabel}
                    </th>
                  )}
                </tr>
              </thead>
            </table>
          </div>

          <div
            ref={bodyScrollRef}
            className="overflow-x-auto overflow-y-auto"
            style={{ maxHeight }}
            onScroll={syncHeaderScroll}
          >
            <table ref={bodyTableRef} className="w-full text-sm" style={tableStyle}>
              {columnWidths ? (
                <colgroup>
                  {columnWidths.map((width, index) => (
                    <col key={index} style={{ width: `${width}px` }} />
                  ))}
                </colgroup>
              ) : null}
              <tbody className="divide-y divide-border/50">
                {displayData.map((item, idx) => {
                  const rowKey = keyExtractor(item, idx);
                  const isExpanded = expandedKey === rowKey;

                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        onClick={
                          onRowClick ? () => onRowClick(item) : undefined
                        }
                        className={`group bg-card hover:bg-primary/5 transition-colors duration-200 ${
                          onRowClick ? "cursor-pointer" : ""
                        } ${isExpanded ? "bg-primary/5" : ""} ${
                          rowClassName?.(item) ?? ""
                        }`}
                      >
                        {columns.map((col) => (
                          <td
                            key={col.key}
                            className={`
                            px-3 py-3 sm:px-6 sm:py-4 whitespace-nowrap
                            ${col.align === "center" ? "text-center" : col.align === "right" ? "text-right" : "text-left"}
                            ${col.hiddenOnMobile ? "hidden md:table-cell" : ""}
                          `}
                          >
                            {col.render ? (
                              col.render(item, idx)
                            ) : (
                              <div className="flex flex-col items-center gap-1">
                                {showLatestBadge && idx === 0 && (
                                  <span className="inline-flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full font-medium border border-primary/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                                    Latest
                                  </span>
                                )}
                                <span className="text-foreground">
                                  {(item as any)[col.key]}
                                </span>
                              </div>
                            )}
                          </td>
                        ))}
                        {actions && actions.length > 0 && (
                          <td className="px-3 py-3 sm:px-6 sm:py-4">
                            <div className="flex items-center justify-center gap-1 sm:gap-4">
                              {actions.map((action, actionIdx) =>
                                action.customRender ? (
                                  <React.Fragment key={actionIdx}>
                                    {action.customRender(item)}
                                  </React.Fragment>
                                ) : (
                                  <IconButton
                                    key={actionIdx}
                                    label={action.label}
                                    variant={action.variant || "ghost"}
                                    size="sm"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      action.onClick(item);
                                    }}
                                    className="hover:scale-110"
                                  >
                                    {action.icon}
                                  </IconButton>
                                ),
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                      {renderExpanded && isExpanded ? (
                        <tr className="bg-primary/5">
                          <td
                            colSpan={columns.length + (actions?.length ? 1 : 0)}
                            className="p-0"
                          >
                            {renderExpanded(item)}
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-card/80 to-transparent pointer-events-none" />
        </div>
      </div>

      {clearAllAction && (
        <>
          <ClearAllButton
            label={clearAllAction.label}
            onClick={() => setIsDeleteModalOpen(true)}
          />

          {isDeleteModalOpen && (
            <DeleteConfirmModal
              isOpen={isDeleteModalOpen}
              title={
                clearAllAction.confirmationTitle || t("common.confirmDeletion")
              }
              description={
                clearAllAction.confirmationDescription ||
                t("common.deleteAllItemsConfirm")
              }
              confirmText={clearAllAction.confirmText || t("common.delete")}
              cancelText={clearAllAction.cancelText || t("common.cancel")}
              onConfirm={() => {
                clearAllAction.onClick();
                setIsDeleteModalOpen(false);
              }}
              onClose={() => setIsDeleteModalOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
