# Research: a character call that feels alive (2026-12-19)

Five parallel research passes before building the talking character and the call screen: competitor call UX, the
Gemini Live API, character animation, design references and type, and the gestures of the Jellico reference. This
page keeps the findings we acted on and the sources behind them. The decisions are in DESIGN.md and the ADRs.

## Decisions taken from it

| Decision                                                                              | Why (source)                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every call state is a pose: listening leans in, thinking looks up and away            | Duolingo's Lily: the "pondering" pose hides model latency ([Rive](https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life))                                                                                                            |
| The character reacts within ~200 ms of the user stopping                              | Gaps between turns average ~200 ms across languages ([Stivers 2009](https://pubmed.ncbi.nlm.nih.gov/19553212/))                                                                                                                                           |
| Mouth from loudness: gate, fast open (~30 ms), slower close (~100 ms), shut on pauses | Lip-sync practice (attack/release, cutoff) in [CrystalLipSync](https://arawn-software-publishing.gitbook.io/crystal-lipsync/getting-started/quickstart.md), [VTube Studio](https://github.com/DenchiSoft/VTubeStudio/wiki/VTS-Model-Settings)             |
| Nods and stretch on syllable onsets; bigger eye moves on ~1 in 4                      | Head motion follows prosody ([Graf et al.](https://www.cstr.ed.ac.uk/downloads/publications/2002/paper.vtts.pdf)); most accents have no brow raise ([Edinburgh](https://era.ed.ac.uk/items/c1dfbb39-7eef-4b4d-aec0-8102dcc50453))                         |
| Listener nods follow the user's loudness, not words                                   | Rapport Agent used prosody only ([Gratch 2007](https://people.ict.usc.edu/gratch/public_html/GratchIVA07-rapport.pdf))                                                                                                                                    |
| ~20–26 blinks a minute, at phrase ends, sometimes double                              | Blink rate rises in conversation ([Bentivoglio 1997](https://pubmed.ncbi.nlm.nih.gov/9399231/)); listeners blink at phrase ends ([Hömke 2017](https://pure.mpg.de/pubman/item/item_2375489_8/component/file_2404568/H%C3%B6mke_Holler_Levinson_2017.pdf)) |
| Tiny gaze jumps; never a 100% stare; glance away when starting to talk                | Micro-saccades ([PMC7166123](https://pmc.ncbi.nlm.nih.gov/articles/PMC7166123)); gaze aversion reads as thinking ([Andrist 2013](https://www.microsoft.com/en-us/research/?p=557586))                                                                     |
| A voice per character, locked in the token                                            | Live voices are set once per session; 30 named voices ("Puck: upbeat") ([AI Studio speech docs](https://aistudio.google.com/docs/speech-generation))                                                                                                      |
| Mood read from the character's words, not a model tool call                           | Live tool calls are not promised to land mid-utterance ([Live tools](https://aistudio.google.com/docs/live-api/tools))                                                                                                                                    |
| The app asks the character to wrap up; it ends the call itself                        | Duolingo whispers "say it's time to go" so Lily always ends the call ([Duolingo](https://blog.duolingo.com/ai-and-video-call))                                                                                                                            |
| Cheeky, aimed at the situation, never at the learner's English; ramps up              | Lily's sarcasm grows with level; ChatGPT's "Monday" was "unfunny and tiring" when forced ([community](https://community.openai.com/t/imo-the-monday-april-fools-voice-was-kinda-irresponsible/1201275))                                                   |

## For the call screen (next slice)

- **Phone:** character in the top ~55%, a two-line caption strip under it, the user's own words live in a quieter
  style, a thumb-zone dock (captions, end, mute). Earlier turns in a pull-up sheet. Hoober: 49% hold the phone
  one-handed ([Smashing](https://smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users)).
- **Desktop:** a centred stage with the same caption strip; the transcript is a side panel, closed by default.
- **Captions:** the whole line visible, the current word in a soft pill of the character's colour. Bright yellow
  highlights were "too distracting" for learners ([arXiv 2307.05870](https://ar5iv.labs.arxiv.org/html/2307.05870));
  word-by-word reveal stops reading ahead. Gemini gives no word timings for the character's speech, so the current
  word is estimated from playback; timing is logged in debug to measure the drift.
- **Revised 2026-12-20 after building it:** the caption strip floated on the wall with nothing tying it to Pip,
  and a ring timer through the character fought it for attention. The caption is now a speech bubble hanging from
  the character, the time a small pill, and a turn pill says whose turn it is. Duolingo's call puts the character
  alone and big, with a CC toggle and a red end button ([Duolingo](https://blog.duolingo.com/video-call)); the
  select's cast leaves for the call.
- **One voice:** Live (`gemini-live-1`) and speech generation have separate voice libraries, so the same voice name
  is not guaranteed to sound alike ([Live capabilities](https://ai.google.dev/gemini-api/docs/live-api/capabilities),
  [speech generation](https://ai.google.dev/gemini-api/docs/speech-generation)). Every recorded line comes from Live.
- **Top complaints to avoid:** being cut off mid-thought ([Speak](https://speak.com/blog/building-speaks-voice-agent-platform),
  [OpenAI forum](https://community.openai.com/t/feature-request-advanced-voice-mode-keeps-interrupting-me/962909)),
  not seeing what the app heard (Talkpal and Praktika reviews), feedback buried after the call.
- **Mic priming** in the character's voice before the browser prompt: +14% grants for Google Meet
  ([web.dev](https://web.dev/case-studies/google-meet-permissions-best-practices)).
- **Type:** Fredoka (display, a width axis that can squash) with Atkinson Hyperlegible Next (captions and corrected
  sentences: I/l/1 and rn/m are designed apart).

## Jellico gestures (behaviour only, nothing copied)

A hard pull makes a real, smaller copy with its own eyes that you carry; dropped on the body it merges with a
"gulp", elsewhere it stays (at most six). The body shrinks to conserve volume. There is no pinch: a second finger is
ignored. We plan our own version (clone pieces, our own two-finger squash) after the payment journey.

## Round 3 (2026-12-20): making the call feel alive

- **Duolingo's Lily** ([Rive case study](https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life),
  [visemes](https://blog.duolingo.com/world-character-visemes)): 8 head x 8 body idles blended into 64+ variations; leans in
  or furrows her brows while listening; tilts her head or ponders during latency "so the wait feels intentional";
  picks up and hangs up on screen; 20+ mouth shapes driven by phoneme timings, not loudness.
- **Praktika reviews** ([Trustpilot](https://www.trustpilot.com/review/praktika.ai?page=6)): corrections hidden on a
  second screen break the flow; learners want to read the corrected sentence.
- **ChatGPT voice** moved back into the chat, and users keep asking for a character instead of the orb
  ([Engadget](https://www.engadget.com/ai/now-you-can-use-chatgpt-voice-without-leaving-your-chat-195000538.html)).
- **Listener behaviour:** about 7 nods a minute, mostly at the speaker's pauses
  ([Novick](https://www.cs.utep.edu/nigel/feedback/pdf/P15novick.pdf)); talking and listening gaze differ
  ([Eyes Alive](https://www.cis.upenn.edu/~badler/papers/EyesAlive.pdf)); overdone motion reads as fake
  ([TANDE](https://arxiv.org/pdf/2607.13357)).
- **Lip sync in the browser:** frequency bands to mouth shapes, about 50 ms, no model
  ([Agora](https://agora.io/en/blog/build-real-time-ai-avatars-with-lip-sync-using-agora-convoai-rpm)); or an audio
  worklet ([HeadAudio](https://github.com/kyr0/HeadAudio)); or a Rhubarb port in WebAssembly
  ([lip-sync-engine](https://cdn.jsdelivr.net/npm/lip-sync-engine@1.0.3/README.md)). We took the first.
