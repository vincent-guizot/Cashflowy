import {
  Utensils,
  Car,
  ShoppingBag,
  Zap,
  Home,
  HeartPulse,
  GraduationCap,
  Gift,
  BriefcaseBusiness,
  TrendingUp,
  CircleEllipsis,
  ArrowLeftRight,
  CalendarDays,
  Sparkles,
  Ticket,
  Users,
  HandHeart,
  Receipt,
  Wallet,
} from "lucide-react";
import { DEFAULT_CATEGORIES } from "@/firebase/functions/src/default-categories.js";

const categoryIcons = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  zap: Zap,
  home: Home,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  gift: Gift,
  briefcase: BriefcaseBusiness,
  "trending-up": TrendingUp,
  ellipsis: CircleEllipsis,
  "calendar-days": CalendarDays,
  sparkles: Sparkles,
  ticket: Ticket,
  users: Users,
  "hand-heart": HandHeart,
  receipt: Receipt,
  wallet: Wallet,
};

export const CATEGORIES = [
  {
    id: "transfer",
    name: "Transfer",
    icon: ArrowLeftRight,
    color: "#40ace3",
    type: "transfer",
  },
  ...DEFAULT_CATEGORIES.map((category) => ({
    ...category,
    icon: categoryIcons[category.icon] || CircleEllipsis,
  })),
];
export const TRANSACTION_TYPES = [
  { id: "income", name: "Pemasukan" },
  { id: "expense", name: "Pengeluaran" },
  { id: "transfer", name: "Transfer" },
];
export const COLLECTIONS = [
  "transactions",
  "wallets",
  "budgets",
  "goals",
  "profile",
];
