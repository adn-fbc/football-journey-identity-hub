import { useState, type FormEvent } from "react";
import { LogIn, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

const SIGNUP_ROLES = [
  { id: "player", label: "Pemain Muda" },
  { id: "parent", label: "Orang Tua / Wali" },
  { id: "coach", label: "Pelatih" },
  { id: "org_admin", label: "SSB / Akademi" },
] as const;

type SignupRole = (typeof SIGNUP_ROLES)[number]["id"];
type SignInMethod = "password" | "magic-link";

export function AuthModal() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("sign-in");
  const [signInMethod, setSignInMethod] = useState<SignInMethod>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [requestedRole, setRequestedRole] = useState<SignupRole>("parent");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (tab === "sign-up") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim(), requested_role: requestedRole },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        toast.success("Pendaftaran diterima", {
          description:
            "Periksa email untuk konfirmasi. Role aktif ditentukan dari user_roles setelah verifikasi.",
        });
        return;
      }

      if (signInMethod === "magic-link") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Tautan masuk dikirim", { description: "Periksa kotak masuk email Anda." });
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      toast.success("Berhasil masuk");
      setOpen(false);
    } catch (error) {
      toast.error("Autentikasi gagal", {
        description: error instanceof Error ? error.message : "Silakan coba kembali.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const signInWithProvider = async (provider: "google" | "apple") => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.href },
      });
      if (error) toast.error("OAuth tidak tersedia", { description: error.message });
    } catch (error) {
      toast.error("OAuth tidak tersedia", {
        description: error instanceof Error ? error.message : "Silakan coba kembali.",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <LogIn aria-hidden="true" />
          <span>Masuk / Akun</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Football ID</DialogTitle>
          <DialogDescription>Satu akun untuk identitas dan peran sepak bola Anda.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sign-in">Masuk</TabsTrigger>
            <TabsTrigger value="sign-up">Daftar Baru</TabsTrigger>
          </TabsList>
          <TabsContent value="sign-in">
            <div className="mb-4 flex gap-2" role="group" aria-label="Metode masuk">
              <Button
                type="button"
                variant={signInMethod === "password" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSignInMethod("password")}
              >
                Kata sandi
              </Button>
              <Button
                type="button"
                variant={signInMethod === "magic-link" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSignInMethod("magic-link")}
              >
                <Mail aria-hidden="true" />
                Magic link
              </Button>
            </div>
            <form className="space-y-3" onSubmit={handleSubmit}>
              <Input
                type="email"
                autoComplete="email"
                aria-label="Email"
                placeholder="Email"
                required
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
              />
              {signInMethod === "password" && (
                <Input
                  type="password"
                  autoComplete="current-password"
                  aria-label="Kata sandi"
                  placeholder="Kata sandi"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.currentTarget.value)}
                />
              )}
              <Button className="w-full" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Memproses..." : "Masuk"}
              </Button>
            </form>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => void signInWithProvider("google")}>
                Google
              </Button>
              <Button type="button" variant="outline" onClick={() => void signInWithProvider("apple")}>
                Apple
              </Button>
            </div>
          </TabsContent>
          <TabsContent value="sign-up">
            <form className="space-y-3" onSubmit={handleSubmit}>
              <Input
                autoComplete="name"
                aria-label="Nama lengkap"
                placeholder="Nama lengkap"
                required
                value={fullName}
                onChange={(event) => setFullName(event.currentTarget.value)}
              />
              <Input
                type="email"
                autoComplete="email"
                aria-label="Email"
                placeholder="Email"
                required
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
              />
              <Input
                type="password"
                autoComplete="new-password"
                aria-label="Buat kata sandi"
                placeholder="Buat kata sandi (minimal 8 karakter)"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
              />
              <label className="block space-y-1.5 text-small font-medium" htmlFor="initial-role">
                Identitas awal
                <select
                  id="initial-role"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={requestedRole}
                  onChange={(event) => setRequestedRole(event.currentTarget.value as SignupRole)}
                >
                  {SIGNUP_ROLES.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button className="w-full" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Memproses..." : "Buat akun"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}