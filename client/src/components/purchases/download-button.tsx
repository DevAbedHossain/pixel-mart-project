"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getDownloadLink } from "@/lib/client-api";

/**
 * Asks the API for a 5-minute download link, then opens it. A fresh link is
 * made on every click, so an expired one never needs handling here.
 */
export function DownloadButton({
  productId,
  name,
  onDownloaded,
  ...props
}: {
  productId: string;
  name: string;
  onDownloaded?: () => void;
} & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setBusy(true);
    const result = await getDownloadLink(productId);
    setBusy(false);
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success(`Downloading ${result.data.fileName}`);
    onDownloaded?.();
    window.location.assign(result.data.url);
  }

  return (
    <Button {...props} disabled={busy || props.disabled} onClick={() => void handleClick()} aria-label={`Download ${name}`}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} Download
    </Button>
  );
}
