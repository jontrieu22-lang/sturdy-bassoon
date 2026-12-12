# Steel and Alloy release workflow

Use GitHub as the source of truth. Work on `dev` for routine changes.
Run `npm test` and `npm run build` before pushing to `origin/dev`.
Check the Vercel preview for that commit and share its stable branch URL for playtesting.
Use Vercel for ongoing deployments. Leave the existing ChatGPT Site alone unless requested.

The game saves locally per hostname. Playtesting on the dev domain keeps production saves separate.
Use `/?fresh=1` for a temporary campaign, `/?battle=1` for combat practice,
and `/?battle=2` for Ironbridge. Refresh these routes to restart without saving.

When the user approves a release, merge the tested changes into `main`.
Verify the production deployment in Vercel and sync dev with main after release.
