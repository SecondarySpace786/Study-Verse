"use client";

import { AlertDialog } from "radix-ui";
import { create } from "zustand";
import { tr } from "@/lib/i18n";
import { buttonVariants } from "@/components/ui/button";

interface Request {
  title: string;
  body: string;
  action: string;
  danger?: boolean;
}

interface ConfirmStore {
  request: (Request & { resolve: (ok: boolean) => void }) | null;
}

const useConfirm = create<ConfirmStore>(() => ({ request: null }));

/** Asks before anything that cannot be undone. Resolves to true only when the student agrees. */
export function confirm(request: Request): Promise<boolean> {
  return new Promise((resolve) => useConfirm.setState({ request: { ...request, resolve } }));
}

export function ConfirmHost() {
  const request = useConfirm((s) => s.request);
  const close = (ok: boolean) => {
    request?.resolve(ok);
    useConfirm.setState({ request: null });
  };
  return (
    <AlertDialog.Root open={!!request} onOpenChange={(open) => !open && close(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[70] animate-fade bg-[#0b0d20]/55 backdrop-blur-[3px]" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 animate-pop rounded-3xl border bg-raised p-6 shadow-lift">
          <AlertDialog.Title className="font-display text-xl font-bold">{request?.title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-ink-soft">{request?.body}</AlertDialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel className={buttonVariants({ variant: "soft" })}>{tr("Cancel")}</AlertDialog.Cancel>
            <AlertDialog.Action className={buttonVariants({ variant: request?.danger ? "danger" : "primary" })} onClick={() => close(true)}>
              {request?.action}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
