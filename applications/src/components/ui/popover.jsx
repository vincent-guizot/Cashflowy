import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

export function Popover(props) {
  return <PopoverPrimitive.Root {...props} />;
}
export function PopoverTrigger(props) {
  return <PopoverPrimitive.Trigger {...props} />;
}
export function PopoverContent({
  className,
  align = "end",
  sideOffset = 10,
  children,
  ...props
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "popover-content z-50 flex max-h-[min(calc(100dvh-24px),var(--radix-popover-content-available-height))] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-orange-100 bg-popover text-foreground shadow-[0_18px_60px_-12px_#80552650] outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
