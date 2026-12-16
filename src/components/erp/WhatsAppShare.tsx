import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { whatsappUrl } from "@/lib/erp/customer-tools";

export function WhatsAppShare({ phone, message }: { phone?: string | null; message: string }) {
  return <Button variant="outline" size="sm" title="مشاركة عبر واتساب" aria-label="مشاركة عبر واتساب" onClick={() => {
    const url = whatsappUrl(phone ?? "", message);
    if (!url) return toast.error("أضف رقم هاتف صحيحاً للعميل، مع رمز الدولة للأرقام خارج اليمن");
    window.open(url, "_blank", "noopener,noreferrer");
  }}><MessageCircle className="size-4" /><span>واتساب</span></Button>;
}