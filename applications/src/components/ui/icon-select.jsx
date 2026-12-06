import { Check, ChevronDown } from "lucide-react";
import { Select } from "radix-ui";

export function IconSelect({
  name,
  value,
  onChange,
  onBlur,
  ref,
  label,
  placeholder,
  options,
  renderIcon,
  ...props
}) {
  const selected = options.find((option) => option.id === value);

  return (
    <Select.Root
      name={name}
      value={selected?.id || ""}
      onValueChange={onChange}
      disabled={!options.length}
    >
      <Select.Trigger
        {...props}
        ref={ref}
        onBlur={onBlur}
        aria-label={label}
        className="flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-white px-3 text-sm font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-stone-50 disabled:text-muted-foreground data-[placeholder]:text-muted-foreground"
      >
        {selected && renderIcon(selected)}
        <span className="min-w-0 flex-1 truncate text-left">
          <Select.Value placeholder={placeholder} />
        </span>
        <Select.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[min(17rem,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width) overflow-hidden rounded-xl border border-orange-100 bg-white shadow-lg"
        >
          <Select.Viewport className="p-1">
            {options.map((option) => (
              <Select.Item
                key={option.id}
                value={option.id}
                className="flex min-h-10 cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-orange-50"
              >
                {renderIcon(option)}
                <span className="min-w-0 flex-1 truncate">
                  <Select.ItemText>{option.name}</Select.ItemText>
                </span>
                <Select.ItemIndicator>
                  <Check className="size-4 text-primary" aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
