import { Link } from "@tanstack/react-router";
import { Fingerprint, LogOut, Settings, ShieldCheck, UserRound, UserCog } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getRole } from "@/config/roles";
import { useRole } from "@/lib/role-context";
import { PersonAvatar } from "@/components/ds/avatars";
import { supabase } from "@/integrations/supabase/client";

export function ProfileMenu() {
  const [profileOpen, setProfileOpen] = useState(false);
  const { role, email, profile, availableRoles, authenticated } = useRole();
  const accountName = profile?.fullName ?? email ?? "Football ID account";
  const workspaceLabel =
    authenticated && availableRoles.length === 0 ? "Role belum ditetapkan" : getRole(role).label;

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Tidak dapat keluar", { description: error.message });
    else toast.success("Anda telah keluar");
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open profile menu"
          >
            <PersonAvatar name={accountName} size="sm" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-semibold">{accountName}</div>
            {email && <div className="text-small text-muted-foreground">{email}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {authenticated && availableRoles.length === 0 && (
            <DropdownMenuItem asChild>
              <Link to="/onboarding">
                <UserCog /> Lengkapi peran
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link to="/football-id">
              <Fingerprint /> My Football ID
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
            <UserRound /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <ShieldCheck /> Privacy & consent
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/settings">
              <Settings /> Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void signOut()}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">Profile</DialogTitle>
            <DialogDescription>
              One account and Football ID across every role workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-4">
            <PersonAvatar name={accountName} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{accountName}</div>
              {email && <div className="truncate text-small text-muted-foreground">{email}</div>}
              <div className="mt-1 text-small text-muted-foreground">
                Current workspace: {workspaceLabel}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
