import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera, ImageIcon, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const BUCKET = "item-images";
const MAX_SIDE = 900;

/**
 * Photos in the private item-images bucket are downloaded with the signed-in session (storage
 * access rules are checked on every download) and shown from in-page object URLs. No shareable
 * link is ever created, so removing a user's access stops photo access immediately.
 */
const blobUrls = new Map<string, string>();

export function useImageUrls(paths: (string | null | undefined)[]) {
  const list = [...new Set(paths.filter((p): p is string => !!p))].sort();
  const q = useQuery({
    queryKey: ["item-image-blobs", list],
    enabled: list.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const map = new Map<string, string>();
      await Promise.all(
        list.map(async (path) => {
          const { data, error } = await supabase.storage.from(BUCKET).download(path);
          if (error || !data) return;
          // Photo paths are unique per upload, so one in-page URL per path is reused and replaced on refresh.
          const prev = blobUrls.get(path);
          const url = URL.createObjectURL(data);
          blobUrls.set(path, url);
          if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
          map.set(path, url);
        }),
      );
      return map;
    },
  });
  return q.data instanceof Map ? q.data : new Map<string, string>();
}

export function ItemThumb({ url, alt, className }: { url?: string | null; alt: string; className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-md border bg-muted text-muted-foreground", className)}>
      {url ? <img src={url} alt={alt} loading="lazy" className="size-full object-cover" /> : <ImageIcon className="size-1/2 opacity-60" />}
    </span>
  );
}

/** Shrinks a phone photo to a small JPEG before upload so it loads fast everywhere. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("تعذّر تجهيز الصورة"))), "image/jpeg", 0.82));
}

export function ImagePicker({ value, onChange, disabled, id }: { value: string; onChange: (path: string) => void; disabled?: boolean; id?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = useImageUrls([value]).get(value);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) return setError("الملف المختار ليس صورة. اختر صورة بصيغة JPG أو PNG.");
    if (file.size > 20 * 1024 * 1024) return setError("الصورة كبيرة جداً (أكثر من 20 ميجا).");
    setBusy(true);
    try {
      const blob = await shrink(file);
      const path = `${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      onChange(path);
      toast.success("تم رفع الصورة — اضغط حفظ لتثبيتها");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/row-level security|403|Unauthorized/i.test(msg) ? "لا تملك صلاحية رفع الصور." : `تعذّر رفع الصورة: ${msg}`);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-3">
        <ItemThumb url={url} alt="صورة الصنف" className="size-20 rounded-lg" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={disabled || busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="animate-spin" /> : <Camera />}
            {value ? "تغيير الصورة" : "إضافة صورة"}
          </Button>
          {value && !disabled && (
            <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => onChange("")}>
              <X /> إزالة
            </Button>
          )}
        </div>
      </div>
      <input id={id} ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {error && <p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}
    </div>
  );
}
