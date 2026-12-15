-- Metadata Dokumen Identitas Pemain (Akta Kelahiran & Kartu Keluarga)
CREATE TABLE IF NOT EXISTS public.identity_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  document_kind TEXT NOT NULL CHECK (document_kind IN ('birth_certificate', 'family_card')),
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  verification_notes TEXT,
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indeks performa query per pemain
CREATE INDEX IF NOT EXISTS idx_identity_documents_player_id
  ON public.identity_documents(player_id);

-- Row Level Security
ALTER TABLE public.identity_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.identity_documents FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.identity_documents TO authenticated;
GRANT UPDATE (status, verification_notes, verified_at, verified_by)
  ON TABLE public.identity_documents TO authenticated;
GRANT ALL ON TABLE public.identity_documents TO service_role;

-- Belum ada relasi pemain-akun pada public.players; akses self-service pemain harus menunggu pemetaan tersebut.
CREATE POLICY "Guardians can view their players' identity documents"
  ON public.identity_documents
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_guardian_of_player(player_id)));

-- Pejabat dapat melihat dokumen untuk verifikasi.
CREATE POLICY "Officials can view all identity documents for verification"
  ON public.identity_documents
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'association'))
    OR (SELECT public.has_role((SELECT auth.uid()), 'competition_organizer'))
  );

-- Wali dapat mengunggah dokumen pemain yang terhubung dengannya.
CREATE POLICY "Guardians can upload identity documents"
  ON public.identity_documents
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_guardian_of_player(player_id)));

-- Hanya pejabat asosiasi yang dapat mengubah kolom verifikasi.
CREATE POLICY "Officials can update document verification status"
  ON public.identity_documents
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'association')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'association')));