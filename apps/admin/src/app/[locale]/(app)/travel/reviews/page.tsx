import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReviewsScreen } from "@/components/bookings/booking-screens";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("reviews") };
}

export default function Page(props: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ReviewsScreen {...props} />;
}
