import { useEffect, useState } from "react";
import { Download, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export function InstallProgram() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  async function install() {
    if (!prompt) return setHelp(true);
    await prompt.prompt(); await prompt.userChoice; setPrompt(null);
  }
  return <><Button variant="outline" size="sm" disabled={installed} onClick={() => void install()}>{installed ? <CheckCircle2 /> : <Download />}{installed ? "البرنامج مثبت" : "تثبيت البرنامج"}</Button>
    <Dialog open={help} onOpenChange={setHelp}><DialogContent dir="rtl"><DialogHeader><DialogTitle>تثبيت البرنامج على الهاتف</DialogTitle></DialogHeader><p className="text-sm leading-7">افتح رابط البرنامج المنشور في المتصفح، ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». على iPhone اختر «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</p><p className="text-sm text-muted-foreground">العمل دون إنترنت متاح في البرنامج المنشور بعد الدخول وتحميل بياناتك مرة أثناء الاتصال؛ لا يعمل داخل معاينة المحرر.</p></DialogContent></Dialog>
  </>;
}