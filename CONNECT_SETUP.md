# QCO Connect deployment checklist

QCO Connect is part of the existing QCO website and reuses the existing Firebase student accounts. No new registration or account migration is required.

## 1. Publish Firestore rules

1. Open Firebase Console: https://console.firebase.google.com/
2. Select project `qco-9a7a7`.
3. Open **Firestore Database → Rules**.
4. Replace the rules with the complete contents of this repository's `firestore.rules`.
5. Publish the rules.

The new rules add access only for the `connectPosts` collection and its `likes` and `comments` subcollections. Existing quiz, student, Olympiad and certificate rules are retained.

## 2. Publish Storage rules for photo posts

1. In Firebase Console, open **Storage → Rules**.
2. Replace the rules with the complete contents of this repository's `storage.rules`.
3. Publish the rules.

This allows signed-in QCO student accounts to upload JPG, PNG or WebP images smaller than 5 MB to their own `connectImages/{uid}/` folder. Photo uploads will fail until these rules are published.

## 3. Test before announcing

- Sign in with two existing student accounts and confirm the registered profile name is shown.
- Publish a text-only post, then a photo post.
- Like and unlike each other's posts.
- Add comments from both accounts.
- Confirm a student cannot delete another student's post.
- Confirm an author can delete their own post.
- Test the admin moderation path using an account whose Firestore `users/{uid}.role` is `admin`.

## Notes

- GitHub Pages serves the website from the `main` branch.
- Firestore and Storage rules are separate Firebase Console deployments; merging this repository does not publish those rules automatically.
- The feed currently loads the latest 40 posts. Notifications, following, reporting workflow and richer public post permalinks are not part of this first release.
