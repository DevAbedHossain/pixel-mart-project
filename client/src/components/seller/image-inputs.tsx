"use client";

import Image from "next/image";
import { useState } from "react";
import { ImagePlus, Link2, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkImageFile, imgbbEnabled, uploadToImgbb } from "@/lib/imgbb";
import { isHttpUrl } from "@/lib/validation";
import { cn } from "@/lib/utils";

/** Upload through ImgBB (when a key is set) or paste a link. Returns the final image URL. */
function useUploader(onUploadingChange?: (busy: boolean) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: File[]): Promise<string[]> {
    const problem = files.map(checkImageFile).find(Boolean);
    if (problem) {
      setError(problem);
      return [];
    }
    setError(null);
    setBusy(true);
    onUploadingChange?.(true);
    try {
      return await Promise.all(files.map(uploadToImgbb));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      return [];
    } finally {
      setBusy(false);
      onUploadingChange?.(false);
    }
  }

  return { busy, error, setError, upload };
}

function LinkAdder({ id, onAdd, label }: { id: string; onAdd: (url: string) => string | null; label: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  function add() {
    const url = text.trim();
    if (!isHttpUrl(url)) {
      setError("Paste a link that starts with http:// or https://.");
      return;
    }
    const problem = onAdd(url);
    if (problem) setError(problem);
    else {
      setText("");
      setError(null);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Link2
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id={id}
            type="url"
            inputMode="url"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="https://i.ibb.co/…/image.jpg"
            aria-label={label}
            aria-invalid={Boolean(error)}
            className="h-10 rounded-lg pl-9"
          />
        </div>
        <Button type="button" variant="outline" className="h-10" onClick={add}>
          Add link
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** Thumbnail: one image, 4:3 preview. */
export function ThumbnailField({
  id,
  value,
  onChange,
  error,
  onUploadingChange,
}: {
  id: string;
  value: string;
  onChange: (url: string) => void;
  error?: string | null;
  onUploadingChange?: (busy: boolean) => void;
}) {
  const { busy, error: uploadError, upload } = useUploader(onUploadingChange);
  const shown = uploadError ?? error;
  const preview = isHttpUrl(value) ? value : null;

  return (
    <div className="space-y-2" id={id} tabIndex={-1}>
      <p className="text-sm font-medium">Thumbnail image</p>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          className={cn(
            "relative grid aspect-[4/3] w-full shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted sm:w-48",
            shown && "border-destructive",
          )}
        >
          {preview ? (
            <>
              <Image src={preview} alt="Thumbnail preview" fill sizes="192px" className="object-cover" />
              <button
                type="button"
                onClick={() => onChange("")}
                aria-label="Remove thumbnail"
                className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-background/90 text-foreground shadow hover:bg-background"
              >
                <X className="size-4" aria-hidden />
              </button>
            </>
          ) : busy ? (
            <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Uploading" />
          ) : (
            <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          {imgbbEnabled && (
            <label
              className={cn(
                "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 text-sm font-medium hover:border-primary/50 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-ring",
                busy && "pointer-events-none opacity-60",
              )}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) {
                    const [url] = await upload([file]);
                    if (url) onChange(url);
                  }
                }}
              />
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
              {busy ? "Uploading…" : preview ? "Replace image" : "Upload image"}
            </label>
          )}
          <LinkAdder
            id={`${id}-url`}
            label="Thumbnail image link"
            onAdd={(url) => {
              onChange(url);
              return null;
            }}
          />
          <p className="text-xs text-muted-foreground">
            Shown on product cards. A 4:3 image of at least 1200 × 900 looks best. Up to 5 MB.
          </p>
          {shown && (
            <p id={`${id}-error`} className="text-sm text-destructive">
              {shown}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Preview images: 1–max images, shown in the product page gallery. */
export function PreviewImagesField({
  id,
  value,
  onChange,
  error,
  max = 6,
  onUploadingChange,
}: {
  id: string;
  value: string[];
  onChange: (urls: string[]) => void;
  error?: string | null;
  max?: number;
  onUploadingChange?: (busy: boolean) => void;
}) {
  const { busy, error: uploadError, setError, upload } = useUploader(onUploadingChange);
  const shown = uploadError ?? error;
  const room = max - value.length;

  const addAll = (urls: string[]) => onChange([...new Set([...value, ...urls])].slice(0, max));

  return (
    <div className="space-y-2" id={id} tabIndex={-1}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">Preview images</p>
        <span className="text-xs text-muted-foreground tabular-nums">
          {value.length}/{max}
        </span>
      </div>

      <ul
        className={cn(
          "grid grid-cols-3 gap-3 sm:grid-cols-6",
          shown && value.length === 0 && "rounded-xl ring-1 ring-destructive",
        )}
      >
        {value.map((url, index) => (
          <li key={url} className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-muted">
            <Image src={url} alt={`Preview image ${index + 1}`} fill sizes="120px" className="object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((item) => item !== url))}
              aria-label={`Remove preview image ${index + 1}`}
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-background/90 shadow hover:bg-background"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {room > 0 && imgbbEnabled && (
          <li>
            <label
              className={cn(
                "grid aspect-[4/3] cursor-pointer place-items-center rounded-lg border border-dashed text-muted-foreground hover:border-primary/50 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-ring",
                busy && "pointer-events-none opacity-60",
              )}
            >
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                aria-label="Upload preview images"
                onChange={async (e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (files.length > room) {
                    setError(`You can add ${room} more ${room === 1 ? "image" : "images"}.`);
                    return;
                  }
                  if (files.length) addAll(await upload(files));
                }}
              />
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Plus className="size-5" aria-hidden />}
            </label>
          </li>
        )}
      </ul>

      {room > 0 && (
        <LinkAdder
          id={`${id}-url`}
          label="Preview image link"
          onAdd={(url) => {
            if (value.includes(url)) return "That image is already added.";
            addAll([url]);
            return null;
          }}
        />
      )}
      <p className="text-xs text-muted-foreground">
        1 to {max} screenshots buyers see on the product page.{imgbbEnabled ? " Upload several at once or paste links." : ""}
      </p>
      {shown && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {shown}
        </p>
      )}
    </div>
  );
}
