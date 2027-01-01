# StudyCraft notes

## Free-budget mode
- Studify (AI learning partner) is switched off. The screen shows "Coming soon" and a "Tell me when it is ready" button.
  To switch it on later: deploy the `medme` Supabase function, add the `ANTHROPIC_API_KEY` secret in Supabase,
  then set `VITE_MEDME_ENABLED=true` in the app environment.
- Health news uses the `health-feed` Supabase function (free public feeds, no AI).
- Questions and study notes are added by the admin in the Admin panel: ask any free AI to write them, paste them in,
  check the preview, then add. Pasted questions are labelled "Unreviewed draft" unless the admin confirms they checked them.

## Admin panel
- Add questions, add study notes, post to the feed, question bank counts, feed status.
- Reported messages: the admin sees only messages that a student reported, and can delete them.

## Profiles, Connect and Messages
- Profile ("You"): photo, name, username, about line, followers / following / friends, rank, level, XP bar, themes.
- Profile photos: resized on the phone to 256x256 and stored in the public `avatars` bucket (one file per user, own folder only).
- Levels come from XP: level 2 at 50 XP, level 3 at 200 XP, level 4 at 450 XP (50 x (level - 1)^2).
- Themes: System, Dark, Light and Cobalt are free. Lagoon unlocks at level 2 and Dusk at level 3.
- Connect: follow classmates; when they follow back you are friends. Nobody can be found unless they switch on
  "Let classmates find me". Guests cannot be found, search, follow, comment or message. Users can block others.
- Messages: only between friends, 1000 characters, 15 per minute and 500 per day. Blocking closes the conversation.
  Messages can be deleted by the sender and reported by the recipient.
- Not built yet: study groups, personal goals, image or file messages.

## Environment
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (public keys only)
- `VITE_MEDME_ENABLED` (optional, `true` to show the Studify chat)

Developed by Joshua Likem Nyoape.
