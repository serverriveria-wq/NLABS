import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSiteSettings } from "@/lib/site-branding";

/** IDs de los usuarios verificados (una sola consulta compartida; si la columna aún no existe devuelve vacío). */
export function useVerifiedIds() {
  return useQuery({
    queryKey: ["verified-ids"],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.from("profiles" as never).select("id").eq("verified", true);
      if (error) return [];
      return ((data ?? []) as unknown as { id: string }[]).map((r) => r.id);
    },
    staleTime: 60_000,
  });
}

/** Icono de verificado junto al NOMBRE (no al @). El admin puede cambiar la imagen en Shell → Branding. */
export function VerifiedBadge({ userId, show, className = "h-4 w-4" }: { userId?: string | null; show?: boolean; className?: string }) {
  const ids = useVerifiedIds();
  const site = useSiteSettings();
  const verified = show ?? (!!userId && !!ids.data?.includes(userId));
  if (!verified) return null;
  const src = site.data?.section_icons?.verified || "/assets/verified.webp";
  return <img src={src} alt="Verificado" title="Verificado" className={"inline-block shrink-0 align-[-0.2em] " + className} draggable={false} />;
}
