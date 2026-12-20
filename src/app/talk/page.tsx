import { TalkStage } from "./[character]/talk-stage";

/** The talk screen with nobody named in the address: it opens on Pip, the free one. */
export default function TalkPage() {
  return (
    <main className="flex flex-1 flex-col">
      <TalkStage initial="pip" />
    </main>
  );
}
