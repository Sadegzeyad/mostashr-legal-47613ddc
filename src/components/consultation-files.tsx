import { useEffect, useState } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
export function FilePreview({ file, remove }: { file: File; remove: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-2">
      {file.type.startsWith("image/") ? (
        <img src={url} alt={file.name} className="h-12 w-12 rounded-lg object-cover" />
      ) : (
        <FileText className="h-6 w-6 shrink-0 text-secondary" />
      )}
      <span className="min-w-0 flex-1 truncate text-xs">{file.name}</span>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`حذف ${file.name}`}
        onClick={remove}
      >
        <X />
      </Button>
    </div>
  );
}
export function StoredFile({ path, label }: { path: string; label: string }) {
  async function open() {
    const { data, error } = await supabase.storage.from("consultations").createSignedUrl(path, 60);
    if (error || !data) {
      toast.error("تعذّر فتح المرفق");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  return (
    <Button type="button" variant="outline" size="sm" onClick={open}>
      <Paperclip />
      {label}
    </Button>
  );
}
