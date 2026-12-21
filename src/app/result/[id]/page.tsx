import { Suspense } from "react";
import { castIdSchema } from "@/features/characters/cast";
import { ResultSkeleton } from "@/features/feedback/components/result-panels";
import { ResultStage } from "./result-stage";

async function Result({ params, searchParams }: PageProps<"/result/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // Only paints the first frame in the caller's world; the stored call decides once it has loaded.
  const hint = castIdSchema.safeParse(query.with);
  return <ResultStage id={id} hint={hint.success ? hint.data : "pip"} />;
}

/** A call's result. Private to whoever made the call, so nothing here is prerendered: the browser loads it. */
export default function ResultPage({ params, searchParams }: PageProps<"/result/[id]">) {
  return (
    <Suspense
      fallback={
        <main
          data-world="pip"
          className="min-h-dvh bg-world-wall px-6 pt-80 text-world-ink md:px-16 md:pt-28"
        >
          <div className="max-w-xl">
            <ResultSkeleton status="Opening your fixes…" />
          </div>
        </main>
      }
    >
      <Result params={params} searchParams={searchParams} />
    </Suspense>
  );
}
