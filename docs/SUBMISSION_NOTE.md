# Jelly Talk: submission note

**Live:** https://jelly-talk.vercel.app (works logged out, no sign-up) · **Code:** https://github.com/arsxlanali/jelly-talk
**Test payment:** card `4242 4242 4242 4242`, any future date, any CVC, any name. Checkout is Stripe test mode.

## The idea

**What:** a web app where you practise speaking English out loud with animated jelly characters. Pip, the free
friend, chats with you about your day for three minutes. Then you see what to say better, in your own sentences.

**Who for:** adults who learned English from books and apps, can read and write it, and freeze when they have to
speak: at work, in an interview, abroad. Speaking practice needs someone to talk to, and a tutor costs more than most
learners can pay every week.

**Why now:** live voice AI now costs cents a minute, so a real spoken conversation can be a product feature rather
than a tutor's hour. Duolingo is moving its character video call into its main paid plan, which tells learners that
talking to a character is normal. A small speaking-tutor app with 2D characters (Verbi) reached ~$27.8K MRR in eight
months. Nobody yet lets you start talking on the web in seconds, before any sign-up.

## The user journey

1. **First open:** Pip waves from a jelly stage, with one button, **Talk to Pip**. No account and no form.
2. **Within the first minute:** allow the mic and Pip is already talking. His face listens, thinks and talks as the
   call goes.
3. **The moment of value, at three minutes:** up to three fixes to things _you_ said ("you said → better → why"),
   your best sentence, your filler words and a cautious speaking range, never a certified level. When nothing needs
   fixing, it says so instead of inventing a correction.
4. **Coming back:** Pip brings your top fix into the next call. _Your practice_ keeps every call, a tab per friend.

## Monetisation

**Jelly Talk Plus: $59.99 a year (shown first, $5.00 a month) or $12.99 a month, with a 7-day free trial.** The page
says the date of the first charge and how to cancel before it.

**What Plus gives:** the full report after every call, the other friends, and more talk time.

- **Sterling** interviews you for your own job, from a pasted job ad if you like.
- **Bloop** trains your ear on English sounds that blur together.
- **Miso** plays the waiter or the hotel desk, something goes wrong, and you see whether you got what you came for.
- **Talk time:** 120 minutes a month, up to 10 per call.

**Where the paywall sits:** at the three moments a learner wants more. The paywall's headline answers whichever
door they came through.

- **On the result,** where the full report is visible but locked.
- **On tapping a locked friend.**
- **At the daily limit.**

Checkout runs on Stripe. Only Stripe's signed webhook grants Plus, and then the friend walks in.

**Why they'll pay:** they've just heard themselves improve with Pip, and the next step is a specific one: the job
interview they're dreading, or the sound they keep missing.

**Why the guards matter:** every live minute costs money. A voice session can only start once the server has checked
the visitor's minutes left, a per-IP limit and a global daily spend ceiling. Plus is a monthly pool sized so a heavy
learner doesn't cost more than they pay.

## The first 100 paying users

1. **English-teaching micro-creators (the main channel).** Start with three on TikTok and Instagram, paid per video
   ($50–100 to test). Each shows a real learner sentence before and after, and links straight to "talk to Pip for 3
   minutes". Grow to ten only for creators whose viewers actually start calls and pay.
2. **A shareable card from the result**, "what I'd say better", so a learner's own progress becomes the ad.
3. **Learner communities:** r/EnglishLearning and language Discords, with moderators' permission, offering useful
   practice rather than ads. Interview-prep communities for Sterling.
4. **Teachers:** two or three English teachers who send students to practise between lessons and see where they
   struggle.
5. **A Product Hunt launch,** for early feedback more than for learners.

**The funnel, as an assumption to test:** ~15,000 visits → 20% start a call → ~3.5% of those pay ≈ 100 paying users.
Each free 3-minute call costs about $0.23, so 3,000 calls cost ~$700 before creator fees. I'd watch each channel's
cost per paying user, and drop any channel whose users don't come back.
