-- =====================================================================
-- NLabs · migración v12  (ejecútala UNA vez en Supabase → SQL Editor)
-- Pega el CONTENIDO de este archivo, no su nombre. Es idempotente.
-- =====================================================================

-- 1) Icono de verificado (solo lo da/quita un administrador)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false;

-- Protección: un usuario NO puede ponerse a sí mismo verificado ni cambiar su insignia.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false;
    NEW.badge_label := NULL;
    NEW.badge_gradient := NULL;
  ELSE
    NEW.verified := OLD.verified;
    NEW.badge_label := OLD.badge_label;
    NEW.badge_gradient := OLD.badge_gradient;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_privileged ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged();

-- 2) La página pública de proyectos también muestra el verificado de los participantes
CREATE OR REPLACE FUNCTION public.get_public_project(p_ref text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p public.projects%ROWTYPE;
  allowed text[] := ARRAY['id','slug','name','description','type','status','difficulty','visibility','tags','deadline','start_date',
    'banner_url','thumbnail_url','preview_video_url','song_name','song_url','bpm','level_id','gd_version','level_length','progress',
    'tools','github_enabled','github_url','palette','created_at'];
  proj jsonb; members jsonb; parts jsonb;
BEGIN
  SELECT * INTO p FROM public.projects
   WHERE (slug = p_ref OR id::text = p_ref) AND visibility = 'public' AND COALESCE(is_draft, false) = false
   LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) INTO proj
    FROM jsonb_each(to_jsonb(p)) AS t(k, v) WHERE k = ANY(allowed);
  SELECT COALESCE(jsonb_agg(jsonb_build_object('username', pr.username, 'display_name', pr.display_name,
                                               'avatar_url', pr.avatar_url, 'role', pm.role_label, 'verified', pr.verified)), '[]'::jsonb)
    INTO members
    FROM public.project_members pm JOIN public.profiles pr ON pr.id = pm.user_id
   WHERE pm.project_id = p.id;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('name', pa.name, 'percent_range', pa.percent_range, 'status', pa.status)
                            ORDER BY pa.position), '[]'::jsonb)
    INTO parts FROM public.project_parts pa WHERE pa.project_id = p.id;
  RETURN proj || jsonb_build_object('members', members, 'parts', parts);
END $$;
REVOKE ALL ON FUNCTION public.get_public_project(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_project(text) TO anon, authenticated;

-- 3) Bucket de archivos de proyecto (chat con adjuntos, avatares): si ya existe no se toca
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('project-media', 'project-media', false, 52428800)
ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "nlabs_project_media_select" ON storage.objects;
CREATE POLICY "nlabs_project_media_select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'project-media');
DROP POLICY IF EXISTS "nlabs_project_media_insert" ON storage.objects;
CREATE POLICY "nlabs_project_media_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'project-media');
DROP POLICY IF EXISTS "nlabs_project_media_delete" ON storage.objects;
CREATE POLICY "nlabs_project_media_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'project-media' AND owner = auth.uid());
