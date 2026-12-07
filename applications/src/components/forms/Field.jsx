import { useId } from "react";

export function Field({ label, error, children }) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label className="block space-y-2 text-sm font-bold">
        <span>{label}</span>
        {children}
      </label>
      {error && (
        <p id={id} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
