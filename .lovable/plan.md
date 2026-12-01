# Google sign-in, leaderboards, developer controls and a community Homepage

## What you'll get
- **Sign in with Google** in the site header. The name and picture from each Google account show up on leaderboards and posts.
- **Developer access for your Google account.** Your account gets the developer role. With it you get a Remove button on every leaderboard entry and every post or comment. Nobody else sees those buttons or can remove anything.
- **Mini Games page** (the current games grid, moved to its own page and renamed "Mini Games"). Each game page shows a Top 10 leaderboard under the game. A signed-in player's score is saved when a run or round ends.
  - Stack Tower and Hoop Streak: highest score wins.
  - Pullback Golf: fewest total shots over a full 5-hole round wins.
  - Each player keeps only their best score per game.
- **Overall leaderboard** on the Mini Games page. It uses points by rank: in each game, 1st place gets 100 points, 2nd gets 99, and so on. Your points from all the games are added up, so playing every game helps.
- **New Homepage** (the first page visitors see), styled after the post feed on [BloxdHub](https://bloxdhub.com/):
  - Signed-in users write a post with text and up to 4 images.
  - The feed shows newest posts first. Each post has the author's picture and name, "x minutes ago", an image carousel, likes and comments.
  - Anyone can read the feed. Only signed-in users can post, like or comment.
  - Authors can delete their own posts. You can delete anyone's.
  - The header links to Homepage and Mini Games.

```text
Header: [UG Games]  Homepage | Mini Games            [Sign in with Google]
/            Homepage feed (composer + posts)
/minigames   games grid + overall leaderboard
/games/:slug game + Top 10 for that game
```

## Not included now
BloxdHub also has coins, followers, reactions beyond likes, reporting and a "For You" feed. These can come later.

## Technical details
- Enable Lovable Cloud and turn on Google sign-in. Create a `profiles` table (display name, avatar), filled automatically on sign-up.
- Roles live in a `user_roles` table with a `has_role()` security-definer function. Once you sign in for the first time, your account gets the `admin` role, matched by your Google email.
- Tables:
  - `scores` (user, game slug, best score), unique per user and game.
  - `posts` (user, text, image paths).
  - `post_likes`.
  - `comments`.
- Images go in a public storage bucket, `post-images`.
- Access rules: everyone can read. Owners can insert or delete their own rows. Admins can delete any row. Each table gets grants.
- Score submit: games send `postMessage({type:'ug-score', slug, score})` to the parent page, which saves the score through a server function. That function checks the user and keeps the better value (lower for golf). A `lowerIsBetter` flag is added to `src/lib/games.ts`.
- The overall ranking is a SQL view or function that computes 101 minus the rank in each game, then sums it per user.
- Routes: the current `index.tsx` content moves to `minigames.tsx`, and the new feed goes in `index.tsx`.
- Limitation: scores come from the browser, so a skilled user could fake one. Your Remove button is how you clean those up.
