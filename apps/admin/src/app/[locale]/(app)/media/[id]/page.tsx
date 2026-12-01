import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { accessToken } from "@/lib/session";

/** An old link to an image: open it in the module it belongs to. */
export default async function MediaAssetRedirect({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const scope = (await apiFetch<{ scope: string }>(`/api/v1/media/assets/${encodeURIComponent(id)}`, { token: await accessToken() })).body.data?.scope ?? "travel";
  redirect(`/${locale}/${scope}/photos/${id}`);
}
