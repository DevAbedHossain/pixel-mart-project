"use client";

import { useRef, useState } from "react";
import { ImageUp, Link2, Loader2, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authInputClass } from "@/components/auth/form-field";
import { checkImageFile, imgbbEnabled, uploadToImgbb } from "@/lib/imgbb";
import { isHttpUrl } from "@/lib/validation";
import { cn } from "@/lib/utils";

type Mode = "upload" | "link";

/**
 * Profile photo: upload to ImgBB or paste a direct image link (brief allows both).
 * `value` is always the final image URL that is sent to Better Auth.
 */
export function PhotoField({
  value,
  onChange,
  error,
  onUploadingChange,
}: {
  value: string;
  onChange: (url: string) => void;
  error?: string | null;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(imgbbEnabled ? "upload" : "link");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const shownError = uploadError ?? error;
  const preview = isHttpUrl(value.trim()) ? value.trim() : null;

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);
    setFileName(file.name);
    setUploading(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadToImgbb(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
      setFileName(null);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setUploadError(null);
  }

  return (
    <fieldset className="space-y-2" aria-describedby={shownError ? "photo-error" : undefined}>
      <legend className="sr-only">Profile photo</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="text-sm font-medium">
          Profile photo
        </span>
        {imgbbEnabled && (
          <div role="group" aria-label="Photo source" className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
            {(["upload", "link"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                onClick={() => switchMode(option)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  mode === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {option === "upload" ? "Upload" : "Image link"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        <Avatar className="size-14 shrink-0 border">
          {preview && <AvatarImage src={preview} alt="Profile photo preview" />}
          <AvatarFallback className="bg-muted text-muted-foreground">
            {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImageUp className="size-5" aria-hidden />}
          </AvatarFallback>
        </Avatar>

        {mode === "upload" ? (
          <div className="min-w-0 flex-1">
            <input
              ref={fileInput}
              id="photo-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <Label
              htmlFor="photo-file"
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 text-sm font-medium transition-colors hover:border-primary/50 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-ring",
                shownError && "border-destructive",
                uploading && "pointer-events-none opacity-60"
              )}
            >
              {uploading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Uploading…
                </>
              ) : (
                <>
                  <ImageUp className="size-4" aria-hidden />
                  <span className="truncate">{fileName && preview ? `Uploaded: ${fileName}` : "Choose an image"}</span>
                </>
              )}
            </Label>
            <p className="mt-1.5 text-xs text-muted-foreground">JPG, PNG, WebP or GIF, up to 5 MB.</p>
          </div>
        ) : (
          <div className="relative min-w-0 flex-1">
            <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="photo-url"
              type="url"
              inputMode="url"
              aria-label="Profile photo link"
              aria-invalid={Boolean(shownError)}
              placeholder="https://i.ibb.co/your-photo.jpg"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              className={cn(authInputClass, "pr-10 pl-9")}
            />
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                aria-label="Clear photo link"
                className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>

      {shownError && (
        <p id="photo-error" className="text-sm text-destructive">
          {shownError}
        </p>
      )}
    </fieldset>
  );
}
