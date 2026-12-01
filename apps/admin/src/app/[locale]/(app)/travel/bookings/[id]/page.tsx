import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BookingScreen } from "@/components/bookings/booking-screens";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("bookings"))("pageTitle") };
}

export default function Page(props: { params: Promise<{ locale: string; id: string }> }) {
  return <BookingScreen {...props} />;
}
