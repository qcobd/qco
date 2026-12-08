# QCO Connect — deployment

Features: existing QCO accounts/profile names; text/photo posts; likes; comments; edit/delete own posts; delete own comments; shareable post links; WhatsApp-style polls with 2–6 options, one vote per member with the ability to change their selection, visible voter names and shared poll links; feed search; refresh and pagination; post reporting; admin moderation.

## Firestore
Firebase Console → project qco-9a7a7 → Firestore Database → Rules. Replace the entire Rules editor with the complete repository file `firestore.rules`, then Publish.

## Storage
Firebase Console → project qco-9a7a7 → Storage → Rules. Replace the entire Rules editor with the complete repository file `storage.rules`, then Publish.

## Test
Test existing login, profile edits, quizzes, submissions, results, notices and Science Olympiad registration. Then test Connect posting, photos, likes, comments, polls and voter lists, editing, deletion, reporting and admin moderation using separate student and admin accounts.

Publishing GitHub changes does not deploy Firebase rules; publish both rule files separately. Poll voting uses immutable one-vote-per-member records; voter names are visible to authenticated QCO Connect members.
