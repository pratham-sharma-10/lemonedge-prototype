"use client";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/utils";
import { useToast } from "@/components/toast";

export function CopyButton({ text, label = "Copy", size = "sm", variant = "outline" }: { text: string; label?: string; size?: "sm" | "md"; variant?: "outline" | "ghost" | "subtle" }) {
  const toast = useToast();
  return (
    <Button
      variant={variant}
      size={size}
      onClick={async () => {
        const ok = await copyText(text);
        toast(ok ? "Copied to clipboard" : "Could not copy. Select the text and copy it manually.", ok ? "success" : "warning");
      }}
    >
      <Copy aria-hidden /> {label}
    </Button>
  );
}
