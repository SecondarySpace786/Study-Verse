# Cloud and AI setup

The app works without any of this. Each step turns one feature on.

## 1. Textbooks on this computer

```powershell
pnpm textbooks
```

The PDFs are saved in `public/textbooks/`, which git ignores. They come from ilmkidunya.com, a third-party study site, and the books are marked "not for sale". Keep them for your own study.

## 2. Accounts and sync (Supabase)

1. Create a project at <https://supabase.com>.
2. Copy `.env.example` to `.env.local` and fill in three values from **Project Settings > API Keys**:
   1. **Project URL**
   2. **Publishable key** (`sb_publishable_...`), safe for the browser
   3. **Secret key** (`sb_secret_...`), which bypasses all access rules. Keep it out of git and never prefix it with `NEXT_PUBLIC_`.
3. Open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql` and run it, then do the same with `0002_profiles.sql`. Both are safe to run again.
4. In **Authentication > URL Configuration**, add `<your app address>/account` as a redirect URL.
5. For Google sign-in, enable the Google provider under **Authentication > Sign In / Providers**.
6. Create your account on the app's Account page, then turn off **Allow new users to sign up**. Anyone who can sign up can read the uploaded textbooks and use your AI key.
7. Upload the textbooks once, so your other devices can read them:

```powershell
pnpm textbooks:upload
```

8. Check the setup:

```powershell
pnpm cloud:check
```

`pnpm cloud:check --live` also tests sync, access rules and Realtime. It creates two temporary users and deletes them afterwards.

## 3. AI tutor

Add `ANTHROPIC_API_KEY` to `.env.local`. Requests are billed to that key (Claude Opus 5.6: $4 per million input tokens, $20 per million output tokens).

Voice uses the browser's speech recognition and voices, so it is free. Chrome and Edge support it, and Urdu quality depends on the voices installed on the device.

## How sync behaves

1. The newest edit of a record wins. Pages read and question flags from two devices are both kept when a device first joins.
2. Changes made offline are queued and sent after reconnecting.
3. One device holds one account's library. Export a backup before connecting a device that already has study data.
