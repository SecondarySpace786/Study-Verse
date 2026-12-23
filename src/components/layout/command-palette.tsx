"use client";

import { Command } from "cmdk";
import { useLiveQuery } from "dexie-react-hooks";
import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useDeferredValue, useEffect, useState } from "react";
import { tr } from "@/lib/i18n";
import { Text } from "@/components/shared/bits";
import { NAV } from "@/data/nav";
import { matches } from "@/lib/text";
import { searchEverything } from "@/services/search";
import { useUi } from "@/stores/ui";

const ITEM = "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm outline-none data-[selected=true]:bg-muted";
const GROUP = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-ink-soft";

export function CommandPalette() {
  const { search: open, setSearch: setOpen } = useUi();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const { search, setSearch } = useUi.getState();
        setSearch(!search);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade bg-[#0b0d20]/55 backdrop-blur-[3px]" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-3 top-[8dvh] z-50 mx-auto max-w-2xl animate-pop overflow-hidden rounded-3xl border bg-raised shadow-lift">
          <Dialog.Title className="sr-only">{tr("Search StudyVerse")}</Dialog.Title>
          <Palette close={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Palette({ close }: { close: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const settled = useDeferredValue(query);
  const groups = useLiveQuery(() => searchEverything(settled), [settled]);
  const pages = NAV.flatMap((g) => g.items).filter((item) => matches(query, item.label, tr(item.label)));
  const go = (href: string) => {
    close();
    router.push(href);
  };
  return (
    <Command shouldFilter={false} label={tr("Search StudyVerse")}>
      <div className="flex items-center gap-3 border-b px-5">
        <Search className="size-5 shrink-0 text-ink-faint" />
        <Command.Input autoFocus dir="auto" value={query} onValueChange={setQuery} placeholder={tr("Search chapters, questions, notes, book text…")} className="h-15 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-ink-faint" />
        <kbd className="rounded-md bg-muted px-2 py-1 text-xs font-semibold text-ink-soft">{tr("Esc")}</kbd>
      </div>
      <Command.List className="scroll-thin max-h-[62dvh] overflow-y-auto p-2">
        <Command.Empty className="px-6 py-12 text-center text-sm text-ink-soft">{tr("Nothing found for “{0}”. Scanned pages can be searched after text recognition in the reader.", query)}</Command.Empty>
        {groups?.map((group) => (
          <Command.Group key={group.name} heading={group.name} className={GROUP}>
            {group.hits.map((hit) => (
              <Command.Item key={hit.id} value={`${group.name}-${hit.id}`} onSelect={() => go(hit.href)} className={ITEM}>
                <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: hit.color ?? "var(--ink-faint)" }} />
                <span className="min-w-0 flex-1">
                  <Text className="block truncate font-semibold">{hit.title}</Text>
                  {hit.detail && <Text className="block truncate text-xs text-ink-soft">{hit.detail}</Text>}
                </span>
                <CornerDownLeft className="size-4 text-ink-faint" />
              </Command.Item>
            ))}
          </Command.Group>
        ))}
        {pages.length > 0 && (
          <Command.Group heading="Pages" className={GROUP}>
            {pages.map(({ href, label, icon: Icon }) => (
              <Command.Item key={href} value={`page-${href}`} onSelect={() => go(href)} className={ITEM}><Icon className="size-4.5 text-ink-soft" /><span className="font-medium">{tr(label)}</span></Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}
