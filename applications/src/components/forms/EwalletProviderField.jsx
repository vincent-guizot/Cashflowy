import { EWALLET_PROVIDERS } from "@/constants/wallet";

export function EwalletProviderField({ registration, existingProvider }) {
  const providers =
    existingProvider && !EWALLET_PROVIDERS.includes(existingProvider)
      ? [...EWALLET_PROVIDERS, existingProvider]
      : EWALLET_PROVIDERS;

  return (
    <label className="block space-y-2 text-sm font-bold">
      <span>Penyedia e-wallet</span>
      <select
        className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm font-normal"
        {...registration}
      >
        <option value="">Pilih penyedia (opsional)</option>
        {providers.map((provider) => (
          <option key={provider} value={provider}>
            {provider}
          </option>
        ))}
      </select>
    </label>
  );
}
