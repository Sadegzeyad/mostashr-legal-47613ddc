import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openStorageFile, resolveStorageUrl } from "@/lib/storage-url";
import type { AdvisorAttachment } from "@/lib/advisor-attachments";

export function AdvisorAttachmentView({ attachment }: { attachment: AdvisorAttachment }) {
  const [url, setUrl] = useState<string | null>(null);
  const ref = `storage:consultations:${attachment.path}`;
  useEffect(() => {
    let active = true;
    void resolveStorageUrl(ref).then((value) => { if (active) setUrl(value); });
    return () => { active = false; };
  }, [ref]);
  return (
    <Button variant="ghost" className="h-auto max-w-full flex-col gap-1 p-1" onClick={() => void openStorageFile(ref)} aria-label={`فتح المرفق ${attachment.name}`}>
      {attachment.mimeType.startsWith("image/") && url ? <img src={url} alt={attachment.name} className="h-24 w-32 rounded-md object-contain" /> : <FileText className="h-8 w-8 text-primary" />}
      <span className="max-w-48 truncate text-xs">{attachment.name}</span>
    </Button>
  );
}