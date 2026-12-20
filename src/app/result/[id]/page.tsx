import { Suspense } from "react";
import { ResultSkeleton } from "@/features/feedback/components/result-panels";
import { ResultStage } from "./result-stage";

async function Result({ params }: Pick<PageProps<"/result/[id]">, "params">) {
  const { id } = await params;
  return <ResultStage id={id} />;
}

/** A call's result. Private to whoever made the call, so nothing here is prerendered: the browser loads it. */
export default function ResultPage({ params }: PageProps<"/result/[id]">) {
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
      <Result params={params} />
    </Suspense>
  );
}
