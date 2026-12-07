import { NotebookPen } from "lucide-react";
import { CATEGORIES } from "@/constants/categories";
import { cn } from "@/lib/utils";

export function CategoryIcon({
  categoryId,
  category: suppliedCategory,
  className,
}) {
  const category =
    suppliedCategory ||
    CATEGORIES.find((item) => item.id === categoryId) ||
    CATEGORIES.at(-1);
  const Icon =
    typeof category.icon === "string"
      ? CATEGORIES.find((item) => item.id === categoryId)?.icon || NotebookPen
      : category.icon;
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl",
        className,
      )}
      style={{ backgroundColor: category.color + "1c", color: category.color }}
    >
      <Icon aria-hidden="true" className="size-5" />
    </span>
  );
}
