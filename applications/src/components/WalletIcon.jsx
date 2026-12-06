import { Banknote, Building2, CreditCard, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

const icons = {
  cash: Banknote,
  bank: Building2,
  ewallet: Smartphone,
  e_wallet: Smartphone,
  credit_card: CreditCard,
};

export function WalletIcon({ wallet, className, iconClassName }) {
  const Icon = icons[wallet.kind || wallet.type] || Banknote;
  const color = wallet.color || "#28a8df";

  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        className,
      )}
      style={{ backgroundColor: `${color}18`, color }}
    >
      <Icon className={cn("size-6", iconClassName)} aria-hidden="true" />
    </span>
  );
}
