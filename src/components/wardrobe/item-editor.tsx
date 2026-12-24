"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { deleteItemAction, setItemStatusAction, updateItemAction } from "@/server/actions/wardrobe";
import type { WardrobeItem } from "@/server/services/wardrobe";
import { ItemFields, readItemDraft } from "./item-fields";
import { SuggestDetails, type AiState } from "@/components/ai/suggest-details";
import { mergeSuggestion } from "@/domain/ai";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function ItemEditForm({ item, ai }: { item: WardrobeItem; ai?: AiState }) {
  const [state, action] = useActionState(updateItemAction.bind(null, item.id), null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Partial<WardrobeItem>>(item);
  const [fieldsKey, setFieldsKey] = useState(0);
  return (
    <form ref={formRef} action={action} className="space-y-6" aria-labelledby="edit-heading">
      <h2 id="edit-heading" className="text-display text-2xl">
        Details
      </h2>
      {state?.ok && <Alert tone="success">Changes saved.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error.message}</Alert>}
      {ai?.configured && item.imageAssetId && (
        <SuggestDetails
          assetId={item.imageAssetId}
          ai={ai}
          onApply={(sug) => {
            if (!formRef.current) return;
            setDraft(mergeSuggestion(readItemDraft(formRef.current), sug));
            setFieldsKey((k) => k + 1);
          }}
        />
      )}
      <ItemFields key={fieldsKey} item={draft} errors={errors} idPrefix="edit" />
      <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
    </form>
  );
}

export function ItemManageActions({
  item,
  outfitCount,
}: {
  item: WardrobeItem;
  outfitCount: number;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const archived = item.status === "archived";

  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await setItemStatusAction(item.id, archived ? "active" : "archived");
              if (!res.ok) setError(res.error.message);
            })
          }
        >
          {archived ? (
            <ArchiveRestore aria-hidden className="h-4 w-4" />
          ) : (
            <Archive aria-hidden className="h-4 w-4" />
          )}
          {archived ? "Restore to wardrobe" : "Archive"}
        </Button>
        <ConfirmDialog
          title="Delete this item?"
          confirmLabel="Delete item"
          body={
            <>
              <p>
                <strong>{item.name}</strong> and its photo will be permanently deleted.
              </p>
              {outfitCount > 0 && (
                <p className="mt-2">
                  It appears in {outfitCount} saved {outfitCount === 1 ? "outfit" : "outfits"}.
                  Those outfits will show a removed-item placeholder.
                </p>
              )}
              <p className="mt-2">If you might wear it again, archive it instead.</p>
            </>
          }
          onConfirm={() => deleteItemAction(item.id)}
          triggerClassName="text-danger hover:bg-danger-soft"
          triggerLabel={
            <>
              <Trash2 aria-hidden className="h-4 w-4" /> Delete
            </>
          }
        />
      </div>
      <p className="text-muted text-xs">
        Archived items stay in your records but are hidden from the outfit builder and suggestions.
      </p>
    </div>
  );
}
