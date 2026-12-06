export const EWALLET_PROVIDERS = [
  "OVO",
  "GoPay",
  "DANA",
  "LinkAja",
  "ShopeePay",
];

export function ewalletProvider(wallet) {
  if (wallet?.kind !== "ewallet") return "";
  const name = wallet.provider || wallet.name;
  return (
    EWALLET_PROVIDERS.find(
      (provider) => provider.toLowerCase() === name?.trim().toLowerCase(),
    ) ||
    wallet.provider ||
    ""
  );
}
