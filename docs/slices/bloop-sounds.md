# Slice: Bloop, a sound game ("which word did you hear?")

Status: **approved**, 21 December 2026, and added to AGENTS.md "Scope agreed". Built alongside Miso, not after it.
The engineer chose Google for both friends: Gemini is the only judge in the sound test, and Gemini voices make the word
clips. Azure and the open phoneme model below stay as the fallback if Gemini fails the test.

## The question that decides everything

Can we honestly tell a learner their pronunciation was wrong?

- **In free speech, no.** Our feedback reads a transcript, and speech recognition quietly repairs a mispronounced word.
  Judging the audio does not save it: in [PEDBench](https://arxiv.org/html/2610.20830) (October 2026) our Flash model
  missed 72% of the errors in non-native sentences and flagged 5% of correct sounds. Azure's paid service missed 55%
  and flagged 11%.
- **Models guess by stereotype.** They report "typical learner" sounds such as th and r whatever the audio says
  ([paper](https://arxiv.org/html/2606.15325v1)).
- **On single words, maybe.** On clear, acted errors in PEDBench, Flash missed 21% and wrongly flagged 6%; Azure
  missed 9% and flagged 6%. We found no measurement on learners' own single words. That is our test.

So Bloop never says "you said it wrong". Bloop says **"I heard _ship_."**

## Goal

A Plus learner trains their ear on two words people mix up, then finds out which one Bloop hears when they say it.

**Honest promise:** "Train your ear on words people mix up, then see which word Bloop hears."

## Test before building

1. **One hour, one person.** Record 40 words as written and 40 as the partner word (ship for sheep). Flash gets the clip
   and both words in random order, and answers A, B or "not sure". **If Gemini is not at least 90% right, the Mouth round is dropped.** (Azure did better
   on acted errors; it is the fallback to try only if Gemini fails, and would need its own decision.)
2. **If it passes: 8 learners** with at least four first languages, and 2 fluent speakers, 48 words each, with consent.
   Three fluent listeners choose without knowing the target; where all three agree is the truth. All must hold:
   - at least 90% agreement with the listeners;
   - at most 5% false alarms overall, and 10% for any one learner;
   - at least 70% of the words the listeners also misheard are caught;
   - "not sure" on at most 15%.

The pass marks are ours, and the sample is small: a measured 5% could really be 3 to 8%.

**What the test costs: nothing.** The 80 clips are under 3 minutes of audio.

- [Azure's free tier](https://azure.microsoft.com/en-us/pricing/details/speech/) gives 5 hours of speech to text a month,
  and pronunciation assessment is
  [charged as speech to text](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment).
  That it counts towards the free hours is implied, not stated: check it on the first run. 5 hours would also cover
  about 450 sessions a month after launch.
- [wav2vec2 phoneme models](https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX) (Apache 2.0) are free
  for good and can run where the voice never leaves us. At 197 MB or more they are too big to download on a phone.
- Gemini's free tier only for our own voices: people may review what is sent. The 8 learners' recordings need a paid key.

## What the learner does (about 10 minutes, no call)

Picks one pair: ship/sheep, light/right, berry/very or bed/bad. We never ask for or guess where they come from.

| Round     | What happens                                                            | Needs the test? |
| --------- | ----------------------------------------------------------------------- | --------------- |
| **Ear**   | Hear a word, tap which one. 16 goes, four voices, the answer at once    | no              |
| **Mouth** | Say the word on the card. Bloop says which one it heard. One retry each | **yes**         |
| **Echo**  | Record a short phrase and play it next to the model voice. Not judged   | no              |
| Last go   | The three words that got mixed up most                                  | no              |

**Result:** "Your ear: 13 of 16", "Bloop heard the word you meant: 8 of 11", the mixed-up words with replay, one tip for
the mouth, tomorrow's pair. No score out of 100, no level, no accent label.

**Why a game:** listening practice with several voices gives large gains in telling sounds apart, and smaller ones in
speaking ([review](https://www.cambridge.org/core/product/6ABB8C1F32D88D53EA8D05A4565E76F6/core-reader)). The Mouth
round exists to help close that gap.

## Build order

1. The test above.
2. **Ear and Echo.** Both are honest whatever the test says, and Echo recordings never leave the browser.
3. **Mouth,** only if both parts of the test pass.
4. **Switch Bloop on.** Bloop takes no calls, so `takesCalls` is the wrong question by then: the cast has to say what a
   friend _offers_ (a call or a game) before the landing, `/plus` and the talk screen can show Bloop as ready.

## What it needs

- **About 200 word clips** (4 pairs × 6 word pairs × 2 words × 4 voices), made once and checked by a fluent listener.
  This is most of the work in step 2.
- **One server route** for Mouth: Plus check, daily attempts, the spend ceiling, a clip of about 2 seconds. The clip is
  judged and forgotten, never stored or logged.
- **One migration:** attempts per day, and per attempt the pair, the target and what was heard.
- **The privacy page changes first.** It says the voice goes straight from the browser to Google; in Mouth it would pass
  through our server. The Gemini key must be on the paid tier, since free use may be read by people.
- Its own result screen: the transcript feedback can't be reused.

**Rules for the judge:** never told which word was meant; answers only A, B or "not sure"; "the other word" counts only
when two runs with swapped order agree. "Not sure" never counts against the learner, and "I said it right" is always
one tap away.

## Cost

About $0.03 a session for 20 checks (an estimate), and no call minutes, so members can practise when their 120 are used
up. Azure scores per sound would cost about $0.17 to $0.22 a session and need their own test.

## Fix now, whatever happens

Bloop's lines in `cast.ts` already promise what we can't do: "Hears the “th” you swallowed" and "That “th” you swallow?
We'll make it sing." The landing shows the first one today. "Th" is also one of the less important sounds for being
understood. Suggested: "Ship or sheep? Bloop plays with the words people mix up."

## Risks

- **Telling someone with a strong accent they are wrong when they are not.** The per-learner limit in the test is there
  for this; if one group fails it, that pair loses its Mouth round.
- Noise: check the loudness first, then "not sure".
- Unknown: whether made-up voices train the ear as well as recorded people.
