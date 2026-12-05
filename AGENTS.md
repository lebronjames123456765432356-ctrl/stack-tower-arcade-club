<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Games are standalone HTML files in `public/games/<slug>.html`, listed in `src/lib/games.ts` and embedded via iframe on `/games/$slug` — keeps each game self-contained so new ones drop in without porting.
- Public community reads use server publishable clients with RLS, while writes use authenticated server functions — keeps SSR public without exposing privileged data.
- Game scores are iframe messages validated by origin, source and game slug; the database atomically keeps the best score — prevents accidental cross-game saves and concurrent overwrites.
- Developer roles are database-managed and bound to verified Google accounts; role checks and removal permissions stay server-side — prevents self-promotion.
- Community photos use a private bucket with owner-only storage policies; the server signs short-lived links only for paths on published posts — no client role can read other users' files directly.
- Avatars upload to ImageKit under a fixed per-user file name (overwrite + ?v= cache-bust), falling back to an inline data URL — old pictures are replaced, never kept.
