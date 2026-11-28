import { cn } from "@/components/ui/cn";

type QuranBasmalaLineProps = {
  className?: string;
};

export function QuranBasmalaLine({ className }: QuranBasmalaLineProps) {
  return (
    <p
      className={cn("w-full text-center leading-none", className)}
      dir="rtl"
      style={{
        fontFamily: "var(--font-amiri-quran), 'Amiri Quran', serif",
        fontSize: "0.9em",
        lineHeight: 1.5,
        paddingBottom: "0.2em",
      }}
    >
      ﷽
    </p>
  );
}
