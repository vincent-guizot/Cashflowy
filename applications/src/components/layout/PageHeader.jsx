import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandHeader } from "./BrandHeader";

export function PageHeader({
  title,
  subtitle,
  illustration,
  action,
  back = true,
}) {
  const navigate = useNavigate();
  return (
    <header className="relative pt-2">
      <BrandHeader className="mb-4" action={action} />
      <div className="flex min-h-28 items-center gap-2">
        <div className="relative z-1 min-w-0 flex-1">
          {back && (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Kembali"
              className="mb-1 -ml-2 h-7 gap-1 px-2 text-xs text-stone-500"
              onClick={() => {
                if (window.history.state?.idx > 0) navigate(-1);
                else navigate("/");
              }}
            >
              <ArrowLeft className="size-3.5" />
              Kembali
            </Button>
          )}
          <h1 className="text-[1.55rem] leading-tight font-extrabold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 max-w-58 text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
        {illustration && (
          <img
            src={illustration}
            alt=""
            className="hero-art h-28 w-28 shrink-0"
          />
        )}
      </div>
    </header>
  );
}
