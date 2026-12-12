# METRICS_TOKEN

The **Profile Cards** workflow (`.github/workflows/profile-cards.yml`) reads commit counts and language totals with the repository secret `METRICS_TOKEN`. Nothing else uses it. Only aggregate numbers are stored (`assets/cards/stats.json`); repository names are never written anywhere.

## Create or replace the token

1. [Personal access tokens (classic)](https://github.com/settings/tokens) → **Generate new token (classic)**.
2. Scopes: `repo` (to count commits in private repositories) and `read:org` (organisation repositories). Nothing else is needed.
3. Copy the token, then under this repository's **Settings → Secrets and variables → Actions**, create or update the secret `METRICS_TOKEN`.
4. **Actions → Profile Cards → Run workflow**. The run must end green, and the activity card must show today's "as of" date.

The workflow also needs **Settings → Actions → General → Workflow permissions: Read and write**, so it can commit the refreshed cards.

## When the run is red

- "needs METRICS_TOKEN": the secret is missing. Add it as above.
- "GitHub API 401": the token expired or was revoked. Replace it.
- "GitHub API 403/429" after three attempts: rate limits. The next scheduled run usually succeeds; run it by hand if not.
- Organisation repositories missing from the numbers: the organisation may restrict classic tokens. Approve the token in the organisation's settings.

A red run changes nothing on the profile: the card keeps its last numbers and its last "as of" date.
