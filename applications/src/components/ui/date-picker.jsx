import { useId, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  X,
} from "lucide-react";
import { DayPicker } from "react-day-picker";
import { id as indonesia } from "date-fns/locale";
import { addDays, format, startOfMonth } from "date-fns";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@/lib/utils";
import {
  dateLabel,
  monthLabel,
  parseLocalDate,
  parseLocalMonth,
  localDateValue,
  localMonthValue,
  MONTH_NAMES,
} from "@/helpers/date-picker";
import "react-day-picker/style.css";

function PickerHeading({ title, description, id, descriptionId }) {
  return (
    <div className="shrink-0 border-b border-orange-100 bg-linear-to-br from-orange-50 via-amber-50/60 to-white px-4 py-3.5">
      <p id={id} className="flex items-center gap-2 text-sm font-extrabold">
        <span className="grid size-7 place-items-center rounded-lg bg-white text-orange-500 shadow-xs">
          <CalendarDays className="size-4" />
        </span>
        {title}
      </p>
      <p
        id={descriptionId}
        className="mt-1.5 text-xs leading-relaxed text-stone-500"
      >
        {description}
      </p>
    </div>
  );
}
function PickerTrigger({
  label,
  empty,
  className,
  fullWidth,
  triggerRef,
  ref: popoverRef,
  ...props
}) {
  return (
    <button
      ref={(node) => {
        for (const target of [triggerRef, popoverRef]) {
          if (typeof target === "function") target(node);
          else if (target) target.current = node;
        }
      }}
      type="button"
      className={cn(
        "group inline-flex min-h-10 max-w-full min-w-0 items-center gap-2 rounded-xl border border-orange-100 bg-white px-3 py-2 text-left text-sm font-bold shadow-xs transition-colors hover:border-orange-200 hover:bg-orange-50/50 focus-visible:ring-2 focus-visible:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-rose-300",
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-orange-50 text-orange-500">
        <CalendarDays className="size-3.5" />
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          empty && "font-normal text-muted-foreground",
        )}
      >
        {label}
      </span>
      <ChevronDown className="size-3.5 shrink-0 text-orange-400 transition-transform group-data-[state=open]:rotate-180" />
    </button>
  );
}
export function MonthPicker({
  value = "",
  onChange,
  min,
  max,
  clearable = false,
  compact = true,
  className,
  id,
  name,
  onBlur,
  disabled,
  required,
  ref: forwardedRef,
  "aria-label": ariaLabel = "Pilih bulan",
  "aria-invalid": ariaInvalid,
}) {
  const selected = parseLocalMonth(value);
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(
    selected?.getFullYear() ?? now.getFullYear(),
  );
  const [boundary, setBoundary] = useState(null);
  const selectedButton = useRef(null);
  const titleId = useId(),
    descriptionId = useId();
  const minimum = parseLocalMonth(min),
    maximum = parseLocalMonth(max);
  const firstYear =
    minimum?.getFullYear() ?? Math.min(now.getFullYear() - 100, year);
  const lastYear =
    maximum?.getFullYear() ?? Math.max(now.getFullYear() + 20, year);
  const yearOptions = Array.from(
    { length: Math.max(0, lastYear - firstYear + 1) },
    (_, i) => firstYear + i,
  );
  const allowed = (next) =>
    (!minimum || next >= min) && (!maximum || next <= max);
  const choose = (next) => {
    if (next && !allowed(next)) return;
    onChange?.(next);
    setOpen(false);
  };
  const currentMonth = localMonthValue(now);
  const handleRef = (node) => {
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next)
          setYear(
            Math.min(
              lastYear,
              Math.max(firstYear, selected?.getFullYear() ?? now.getFullYear()),
            ),
          );
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <PickerTrigger
          id={id}
          name={name}
          triggerRef={(node) => {
            handleRef(node);
          }}
          value={value}
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          aria-required={required}
          disabled={disabled}
          onBlur={onBlur}
          label={monthLabel(value, compact) || "Pilih bulan"}
          empty={!selected}
          className={className}
          onPointerDown={(event) =>
            setBoundary(event.currentTarget.closest(".mobile-shell"))
          }
          onFocus={(event) =>
            setBoundary(event.currentTarget.closest(".mobile-shell"))
          }
        />
      </PopoverTrigger>
      <PopoverContent
        collisionBoundary={boundary}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          selectedButton.current?.focus();
        }}
      >
        <PickerHeading
          title="Pilih periode"
          description="Pilih bulan untuk melihat catatan keuanganmu."
          id={titleId}
          descriptionId={descriptionId}
        />
        <div className="min-h-0 overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tahun sebelumnya"
              disabled={year <= firstYear}
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <label className="flex items-center gap-2 rounded-xl bg-orange-50/70 px-3">
              <span className="sr-only">Tahun</span>
              <select
                aria-label="Tahun"
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                className="w-auto border-0 bg-transparent py-2 text-center text-base font-extrabold shadow-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tahun berikutnya"
              disabled={year >= lastYear}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MONTH_NAMES.map((month, index) => {
              const next = `${year}-${String(index + 1).padStart(2, "0")}`;
              const active = next === value;
              return (
                <button
                  type="button"
                  key={month}
                  ref={
                    active || (!selected && index === now.getMonth())
                      ? selectedButton
                      : undefined
                  }
                  aria-label={month}
                  aria-pressed={active}
                  disabled={!allowed(next)}
                  onClick={() => choose(next)}
                  className={cn(
                    "relative min-h-11 rounded-xl border border-transparent px-1 py-2 text-xs font-bold transition-colors hover:border-orange-200 hover:bg-orange-50 focus-visible:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-30",
                    active
                      ? "border-orange-200 bg-orange-100/80 text-orange-800"
                      : "bg-stone-50/70 text-stone-600",
                  )}
                >
                  {month}
                  {active && (
                    <Check className="absolute top-1 right-1 size-2.5 text-orange-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-orange-100 bg-white/80 px-4 py-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!allowed(currentMonth)}
            onClick={() => choose(currentMonth)}
          >
            <CornerDownLeft className="size-3.5" />
            Bulan ini
          </Button>
          {clearable && !required ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => choose("")}
            >
              <X className="size-3.5" />
              Kosongkan
            </Button>
          ) : (
            <span className="text-[11px] text-stone-400">
              Langsung diterapkan
            </span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
export function DatePicker({
  value = "",
  onChange,
  min,
  max,
  clearable = false,
  className,
  id,
  name,
  onBlur,
  disabled,
  required,
  placeholder = "Pilih tanggal",
  ref: forwardedRef,
  "aria-label": ariaLabel = "Pilih tanggal",
  "aria-invalid": ariaInvalid,
}) {
  const selected = parseLocalDate(value);
  const now = new Date();
  const minimum = parseLocalDate(min),
    maximum = parseLocalDate(max);
  const startMonth = minimum
    ? startOfMonth(minimum)
    : new Date(
        Math.min(
          now.getFullYear() - 100,
          selected?.getFullYear() ?? now.getFullYear(),
        ),
        0,
        1,
      );
  const endMonth = maximum
    ? startOfMonth(maximum)
    : new Date(
        Math.max(
          now.getFullYear() + 20,
          selected?.getFullYear() ?? now.getFullYear(),
        ),
        11,
        1,
      );
  const clampMonth = (date) =>
    date < startMonth
      ? startMonth
      : date > endMonth
        ? endMonth
        : startOfMonth(date);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => clampMonth(selected || now));
  const [boundary, setBoundary] = useState(null);
  const titleId = useId(),
    descriptionId = useId();
  const allowed = (next) =>
    (!minimum || next >= min) && (!maximum || next <= max);
  const choose = (next) => {
    if (next && !allowed(next)) return;
    onChange?.(next);
    setOpen(false);
  };
  const matchers = [
    ...(minimum ? [{ before: minimum }] : []),
    ...(maximum ? [{ after: maximum }] : []),
  ];
  const handleRef = (node) => {
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(clampMonth(selected || new Date()));
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <PickerTrigger
          id={id}
          name={name}
          triggerRef={handleRef}
          value={value}
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          aria-required={required}
          disabled={disabled}
          onBlur={onBlur}
          label={dateLabel(value, true) || placeholder}
          empty={!selected}
          fullWidth
          className={className}
          onPointerDown={(event) =>
            setBoundary(event.currentTarget.closest(".mobile-shell"))
          }
          onFocus={(event) =>
            setBoundary(event.currentTarget.closest(".mobile-shell"))
          }
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionBoundary={boundary}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <PickerHeading
          title="Pilih tanggal"
          description={
            selected
              ? dateLabel(value)
              : "Cari tanggal dengan bulan dan tahun di bawah."
          }
          id={titleId}
          descriptionId={descriptionId}
        />
        <div className="flex min-h-0 justify-center overflow-y-auto px-3 pt-3 pb-2">
          <DayPicker
            className="cashflowy-calendar"
            mode="single"
            required
            month={month}
            onMonthChange={setMonth}
            selected={selected}
            onSelect={(date) => {
              if (date) choose(localDateValue(date));
            }}
            locale={indonesia}
            weekStartsOn={1}
            showOutsideDays
            fixedWeeks
            autoFocus
            captionLayout="dropdown"
            navLayout="after"
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={matchers}
            labels={{
              labelMonthDropdown: () => "Bulan kalender",
              labelYearDropdown: () => "Tahun kalender",
              labelNext: () => "Bulan berikutnya",
              labelPrevious: () => "Bulan sebelumnya",
              labelDayButton: (date) =>
                format(date, "d MMMM yyyy", { locale: indonesia }),
            }}
          />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-orange-100 bg-white/80 px-4 py-3">
          {[
            { label: "Hari ini", date: now },
            { label: "Kemarin", date: addDays(now, -1) },
          ].map((item) => (
            <Button
              key={item.label}
              type="button"
              size="sm"
              variant="secondary"
              disabled={!allowed(localDateValue(item.date))}
              onClick={() => choose(localDateValue(item.date))}
            >
              {item.label}
            </Button>
          ))}
          {clearable && !required && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => choose("")}
            >
              <X className="size-3.5" />
              Kosongkan
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
