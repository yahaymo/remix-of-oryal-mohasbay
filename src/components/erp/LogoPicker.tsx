import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgramLogo } from "./ProgramLogo";

export function LogoPicker({ value, onChange, disabled }: { value: string | null; onChange: (image: string | null) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return setError("اختر صورة PNG أو JPG أو WebP");
    setBusy(true);
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = 256; canvas.height = 256;
      const scale = Math.min(256 / image.width, 256 / image.height);
      canvas.getContext("2d")?.drawImage(image, (256 - image.width * scale) / 2, (256 - image.height * scale) / 2, image.width * scale, image.height * scale);
      image.close();
      onChange(canvas.toDataURL("image/png"));
    } catch { setError("تعذّر تجهيز الشعار، اختر صورة أخرى"); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return <div className="space-y-2">
    <div className="flex items-center gap-3"><ProgramLogo image={value} name="البرنامج" /><Button type="button" variant="outline" disabled={disabled || busy} onClick={() => input.current?.click()}><ImagePlus />{busy ? "جارٍ التجهيز…" : "اختيار شعار"}</Button>{value && <Button type="button" variant="ghost" size="icon" aria-label="إزالة الشعار" disabled={disabled} onClick={() => onChange(null)}><X /></Button>}</div>
    <input ref={input} aria-label="ملف شعار البرنامج" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}