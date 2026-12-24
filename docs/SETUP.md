# Cloud and AI setup

The app works without any of this. Each step turns one feature on.

## 1. Textbooks on this computer

```powershell
pnpm textbooks
```

The PDFs are saved in `public/textbooks/`, which git ignores. They come from ilmkidunya.com, a third-party study site, and the books are marked "not for sale". Keep them for your own study.

## 2. Accounts and sync (Supabase)

Signing in is **required**, so this step is needed before the app can be used.

1. Create a project at <https://supabase.com>.
2. Copy `.env.example` to `.env.local` and fill in three values from **Project Settings > API Keys**:
   1. **Project URL**
   2. **Publishable key** (`sb_publishable_...`), safe for the browser
   3. **Secret key** (`sb_secret_...`), which bypasses all access rules. Keep it out of git and never prefix it with `NEXT_PUBLIC_`.
3. Open **SQL Editor** and run each file in `supabase/migrations/` in order. All are safe to run again.
   1. `0001_init.sql`: study records, access rules, private file buckets
   2. `0002_profiles.sql`: names and pictures
   3. `0003_account_isolation.sql`: every upload names its owner
4. In **Authentication > URL Configuration**, set the **Site URL** and add these **redirect URLs**:
   1. `<your app address>/login**`
   2. `<your app address>/reset-password`
5. In **Authentication > Sign In / Providers**:
   1. **Email**: turn on **Confirm email**
   2. **Password requirements**: minimum length `12`; require lowercase, uppercase, digits and symbols
   3. Turn on **leaked password protection** if your plan offers it
   4. Enable **Google** for Google sign-in
6. Upload the textbooks once, so every device can read them:

```powershell
pnpm textbooks:upload
```

7. Check the setup:

```powershell
pnpm cloud:check
```

`pnpm cloud:check --live` also tests sync, access rules between two accounts and Realtime. It creates two temporary users and deletes them afterwards.

**Who can join.** With **Allow new users to sign up** on, anyone who reaches the app can create an account, read the textbooks and use your AI key. Turn it off once your students have joined if that matters.

### Study data saved before accounts existed

Older data stays in the browser and is **never given to whoever signs in next**.

1. If it was already synced, it opens for the account that synced it.
2. Otherwise, name its owner before that person signs in, then restart the app:

```
NEXT_PUBLIC_LEGACY_DATA_OWNER=owner@example.com
```

## 3. AI tutor

Add `ANTHROPIC_API_KEY` to `.env.local`. Requests are billed to that key (Claude Opus 5.6: $4 per million input tokens, $20 per million output tokens).

Voice uses the browser's speech recognition and voices, so it is free. Chrome and Edge support it, and Urdu quality depends on the voices installed on the device.

## How sync behaves

1. The newest edit of a record wins. Pages read and question flags from two devices are both kept when a device first joins.
2. Changes made offline are queued and sent after reconnecting.
3. Every account has its **own local database** on a shared computer.
4. **Signing out** uploads pending changes, then removes that account's copy. If the upload fails, the app asks first and keeps the copy for that account only.
5. Uploaded PDFs and note attachments sync, and one too large to upload keeps the copy on the device. Scanned page text does not sync and can be generated again.

```
Browser
 |-- studyverse-user-<A>   only opened after A signs in
 |-- studyverse-user-<B>   only opened after B signs in
 `-- studyverse            data from before accounts
```
