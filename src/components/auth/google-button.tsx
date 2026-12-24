"use client";

import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";

export function GoogleButton({ busy, disabled, onClick }: { busy: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <>
      <div className="flex items-center gap-3 text-xs text-ink-faint">
        <span className="h-px flex-1 bg-line" />
        {tr("or")}
        <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="outline" size="lg" className="w-full" disabled={disabled} onClick={onClick}>
        {busy ? <LoaderCircle className="animate-spin" /> : <GoogleLogo />}
        {tr("Continue with Google")}
      </Button>
    </>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.09-.38-4.55H24v9.020h12.940c-.58 2.96-2.26 5.480-4.780 7.180l7.730 6c4.51-4.18 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.45-.76-2.99-.76-4.590s.27-3.14.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.930-2.13 15.890-5.810l-7.73-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.22-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}
