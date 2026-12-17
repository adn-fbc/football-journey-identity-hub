import { LogOut, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function RegistrationWorkspaceSupport() {
  const email = import.meta.env.VITE_REGISTRATION_ADMIN_EMAIL?.trim();
  const whatsapp = import.meta.env.VITE_REGISTRATION_ADMIN_WHATSAPP?.trim();
  const whatsappNumber = whatsapp?.replace(/\D/g, "");

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Tidak dapat keluar", { description: error.message });
  };

  return (
    <section className="space-y-3 border-y py-5" aria-labelledby="registration-support-title">
      <div>
        <h2 id="registration-support-title" className="text-h3">
          Bantuan validasi
        </h2>
        <p className="mt-1 text-small text-muted-foreground">
          Hubungi admin pendaftaran bila dokumen perlu diperiksa lebih lanjut.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {email && (
          <Button asChild size="sm" variant="outline">
            <a href={`mailto:${email}`}>
              <Mail aria-hidden="true" />
              {email}
            </a>
          </Button>
        )}
        {whatsappNumber && (
          <Button asChild size="sm" variant="outline">
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden="true" />
              WhatsApp admin
            </a>
          </Button>
        )}
        {!email && !whatsappNumber && (
          <p className="text-small text-muted-foreground">
            Kontak admin belum dikonfigurasi. Silakan hubungi pengelola aplikasi.
          </p>
        )}
        <Button type="button" size="sm" variant="outline" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" />
          Keluar
        </Button>
      </div>
    </section>
  );
}
