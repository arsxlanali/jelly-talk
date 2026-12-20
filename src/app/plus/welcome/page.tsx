import { WelcomeStage } from "./welcome-stage";

/** Where Stripe Checkout returns: it waits for the webhook to grant Plus, because the redirect proves nothing. */
export default function WelcomePage() {
  return <WelcomeStage />;
}
