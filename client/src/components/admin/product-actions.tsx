"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, CheckCircle2, Loader2, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteAnyProduct, moderateProduct, PRODUCT_MOVES, type AdminProduct } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/** Everything an admin can do to a product. "restore" is approving an archived product. */
export type ProductAction = "approve" | "restore" | "reject" | "archive" | "delete";

type Target = Pick<AdminProduct, "id" | "name" | "status" | "seller">;

/** The actions allowed for a product's current status, in display order. Delete is always allowed. */
export function actionsFor(product: Pick<AdminProduct, "status">): ProductAction[] {
  const moves = PRODUCT_MOVES[product.status];
  const list: ProductAction[] = [];
  if (moves.includes("approved")) list.push(product.status === "archived" ? "restore" : "approve");
  if (moves.includes("rejected")) list.push("reject");
  if (moves.includes("archived")) list.push("archive");
  list.push("delete");
  return list;
}

export const ACTION_META: Record<ProductAction, { label: string; icon: React.ElementType; destructive?: boolean }> = {
  approve: { label: "Approve", icon: CheckCircle2 },
  restore: { label: "Restore", icon: ArchiveRestore },
  reject: { label: "Reject", icon: XCircle, destructive: true },
  archive: { label: "Archive", icon: Archive },
  delete: { label: "Delete", icon: Trash2, destructive: true },
};

const CONFIRM: Record<Exclude<ProductAction, "reject">, { title: string; text: string; button: string; done: string }> = {
  approve: {
    title: "Approve this product?",
    text: "goes live in the marketplace straight away and buyers can purchase it.",
    button: "Approve product",
    done: "Product approved and live in the marketplace.",
  },
  restore: {
    title: "Restore this product?",
    text: "goes back on sale in the marketplace.",
    button: "Restore product",
    done: "Product restored to the marketplace.",
  },
  archive: {
    title: "Archive this product?",
    text: "is hidden from the marketplace and can't be bought. Buyers who own it keep their downloads. You can restore it later.",
    button: "Archive product",
    done: "Product archived.",
  },
  delete: {
    title: "Delete this product?",
    text: "is removed from the marketplace and from the seller's products. Buyers who own it keep their downloads. This can't be undone.",
    button: "Delete product",
    done: "Product deleted.",
  },
};

const REASON_MIN = 5;
const REASON_MAX = 500;

/** Confirmation for every product action; reject asks for the reason the seller will see. */
export function ProductActionDialog({
  action,
  onClose,
  onDone,
}: {
  action: { kind: ProductAction; product: Target } | null;
  onClose: () => void;
  onDone: (kind: ProductAction) => void;
}) {
  return (
    <>
      <Dialog open={action?.kind === "reject"} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-md">
          {action?.kind === "reject" && <RejectForm key={action.product.id} product={action.product} onCancel={onClose} onDone={() => onDone("reject")} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        action={action && action.kind !== "reject" ? { kind: action.kind, product: action.product } : null}
        onClose={onClose}
        onDone={onDone}
      />
    </>
  );
}

function ConfirmDialog({
  action,
  onClose,
  onDone,
}: {
  action: { kind: Exclude<ProductAction, "reject">; product: Target } | null;
  onClose: () => void;
  onDone: (kind: ProductAction) => void;
}) {
  const [busy, setBusy] = useState(false);
  const copy = action ? CONFIRM[action.kind] : null;

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    if (!action || !copy) return;
    setBusy(true);
    const result =
      action.kind === "delete"
        ? await deleteAnyProduct(action.product.id)
        : await moderateProduct(action.product.id, action.kind === "archive" ? "archived" : "approved");
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(copy.done);
    onDone(action.kind);
  }

  return (
    <AlertDialog open={action !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium text-foreground">{action?.product.name}</span> by {action?.product.seller.name} {copy?.text}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy} variant={action?.kind === "delete" ? "destructive" : "default"}>
            {busy && <Loader2 className="animate-spin" aria-hidden />} {copy?.button}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RejectForm({ product, onCancel, onDone }: { product: Target; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trimmed = reason.trim();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) {
      setError(`Write a reason of ${REASON_MIN}–${REASON_MAX} characters. The seller will see it.`);
      return;
    }
    setBusy(true);
    const result = await moderateProduct(product.id, "rejected", trimmed);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`${product.name} rejected. ${product.seller.name} can see the reason and resubmit.`);
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate>
      <DialogHeader>
        <DialogTitle className="font-sans text-lg tracking-normal">Reject product</DialogTitle>
        <DialogDescription>
          <span className="font-medium text-foreground">{product.name}</span>
          {product.status === "approved" ? " will be taken off the marketplace. " : " "}
          Tell {product.seller.name} what to fix.
        </DialogDescription>
      </DialogHeader>

      <div className="my-5 space-y-2">
        <Label htmlFor="product-reject-reason">Reason for rejecting</Label>
        <Textarea
          id="product-reject-reason"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
          maxLength={REASON_MAX}
          rows={4}
          autoFocus
          placeholder="For example: The preview images are blurry. Upload sharper screenshots and resubmit."
          aria-describedby="product-reject-help"
          aria-invalid={error ? true : undefined}
        />
        <p id="product-reject-help" className={cn("flex justify-between gap-3 text-xs", error ? "text-destructive" : "text-muted-foreground")}>
          <span>{error ?? "Shown to the seller on their product page."}</span>
          <span className="tabular-nums text-muted-foreground">
            {trimmed.length}/{REASON_MAX}
          </span>
        </p>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden />} Reject product
        </Button>
      </DialogFooter>
    </form>
  );
}
