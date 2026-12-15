import { useState, type FormEvent } from "react";
import { LogIn, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { createAuthCallbackUrl } from "./auth-redirect";
type SignInMethod = "password" | "magic-link";

export function AuthModal() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("sign-in");
  const [signInMethod, setSignInMethod] = useState<SignInMethod>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const authCallbackUrl = createAuthCallbackUrl(window.location.origin, returnTo);
    try {
      if (tab === "sign-in" && recoveringPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: createAuthCallbackUrl(window.location.origin, returnTo, "recovery"),
        });
        if (error) throw error;
        toast.success("Tautan pemulihan dikirim", {
          description: "Periksa kotak masuk email Anda.",
        });
        setRecoveringPassword(false);
        setOpen(false);
        return;
      }

      if (tab === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: authCallbackUrl,
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Akun berhasil dibuat", {
            description: "Akses workspace akan ditampilkan setelah ditetapkan.",
          });
          setOpen(false);
        } else {
          setConfirmationEmail(email);
          toast.success("Pendaftaran diterima", {
            description: "Periksa email untuk konfirmasi. Akses workspace diberikan terpisah.",
          });
        }
        return;
      }

      if (signInMethod === "magic-link") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: authCallbackUrl },
        });
        if (error) throw error;
        toast.success("Tautan masuk dikirim", { description: "Periksa kotak masuk email Anda." });
        setOpen(false);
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

  const resendConfirmation = async () => {
    setIsSubmitting(true);
    try {
      const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: confirmationEmail,
        options: {
          emailRedirectTo: createAuthCallbackUrl(window.location.origin, returnTo),
        },
      });
      if (error) throw error;
      toast.success("Email konfirmasi dikirim", { description: "Periksa kotak masuk Anda." });
    } catch (error) {
      toast.error("Email konfirmasi tidak dapat dikirim", {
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
        options: {
          redirectTo: createAuthCallbackUrl(
            window.location.origin,
            `${window.location.pathname}${window.location.search}${window.location.hash}`,
          ),
        },
      });
      if (error) toast.error("OAuth tidak tersedia", { description: error.message });
    } catch (error) {
      toast.error("OAuth tidak tersedia", {
        description: error instanceof Error ? error.message : "Silakan coba kembali.",
      });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setRecoveringPassword(false);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <LogIn aria-hidden="true" />
          <span>Masuk / Akun</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Football ID</DialogTitle>
          <DialogDescription>
            Satu akun untuk identitas dan peran sepak bola Anda.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setTab(value);
            setRecoveringPassword(false);
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sign-in">Masuk</TabsTrigger>
            <TabsTrigger value="sign-up">Daftar Baru</TabsTrigger>
          </TabsList>
          <TabsContent value="sign-in">
            {recoveringPassword ? (
              <form className="space-y-3" onSubmit={handleSubmit}>
                <p className="text-small text-muted-foreground">
                  Kami akan mengirim tautan untuk membuat kata sandi baru.
                </p>
                <Input
                  type="email"
                  autoComplete="email"
                  aria-label="Email"
                  placeholder="Email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.currentTarget.value)}
                />
                <Button className="w-full" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Memproses..." : "Kirim tautan pemulihan"}
                </Button>
                <Button
                  className="w-full"
                  type="button"
                  variant="ghost"
                  onClick={() => setRecoveringPassword(false)}
                >
                  Kembali ke masuk
                </Button>
              </form>
            ) : (
              <>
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
                {signInMethod === "password" && (
                  <Button
                    className="mt-2 w-full"
                    type="button"
                    variant="ghost"
                    onClick={() => setRecoveringPassword(true)}
                  >
                    Lupa kata sandi?
                  </Button>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void signInWithProvider("google")}
                  >
                    Google
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void signInWithProvider("apple")}
                  >
                    Apple
                  </Button>
                </div>
              </>
            )}
          </TabsContent>
          <TabsContent value="sign-up">
            {confirmationEmail && (
              <div className="mb-4 space-y-2 rounded-md border p-3" role="status">
                <p className="text-small text-muted-foreground">
                  Tautan konfirmasi dikirim ke {confirmationEmail}.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => void resendConfirmation()}
                >
                  {isSubmitting ? "Mengirim..." : "Kirim ulang email konfirmasi"}
                </Button>
              </div>
            )}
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
              <p className="text-small text-muted-foreground">
                Akses workspace ditetapkan terpisah setelah akun dibuat.
              </p>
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
