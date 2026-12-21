import { Suspense } from "react";
import { HomePill } from "@/components/ui/home-pill";
import { friendToGreet } from "@/features/billing/offer";
import { WelcomeStage } from "./welcome-stage";

async function Welcome({ searchParams }: Pick<PageProps<"/plus/welcome">, "searchParams">) {
  const { friend } = await searchParams;
  return <WelcomeStage friend={friendToGreet(friend)} />;
}

/**
 * Where Stripe Checkout returns: it waits for the webhook to grant Plus, because the redirect proves nothing. Until
 * the address is read nobody stands there yet, so someone who came for Bloop never sees Sterling first.
 */
export default function WelcomePage({ searchParams }: PageProps<"/plus/welcome">) {
  return (
    <Suspense fallback={<HomePill />}>
      <Welcome searchParams={searchParams} />
    </Suspense>
  );
}
