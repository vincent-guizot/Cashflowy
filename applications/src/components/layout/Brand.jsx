import { ASSETS } from "@/constants/assets";
import { cn } from "@/lib/utils";

export function Brand({ className }) {
  return (
    <img
      src={ASSETS.logo}
      alt="Cashflowy"
      className={cn("brand-image w-32", className)}
    />
  );
}
