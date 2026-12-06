ALTER TABLE public.announcements ADD COLUMN author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid();
ALTER TABLE public.comments ADD COLUMN pinned boolean NOT NULL DEFAULT false;

CREATE TABLE public.reaction_slots (post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, emoji text NOT NULL, created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (post_id, emoji));
GRANT SELECT ON public.reaction_slots TO anon; GRANT SELECT, INSERT ON public.reaction_slots TO authenticated; GRANT ALL ON public.reaction_slots TO service_role;
ALTER TABLE public.reaction_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Slots are public" ON public.reaction_slots FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users add slots as themselves" ON public.reaction_slots FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = created_by AND NOT (select public.is_banned((select auth.uid()))));

CREATE TABLE public.reaction_votes (post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, emoji text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (post_id, user_id, emoji));
CREATE INDEX reaction_votes_user_idx ON public.reaction_votes (user_id);
GRANT SELECT ON public.reaction_votes TO anon; GRANT SELECT, INSERT, DELETE ON public.reaction_votes TO authenticated; GRANT ALL ON public.reaction_votes TO service_role;
ALTER TABLE public.reaction_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Votes are public" ON public.reaction_votes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users vote as themselves" ON public.reaction_votes FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id AND NOT (select public.is_banned((select auth.uid()))));
CREATE POLICY "Users remove own votes" ON public.reaction_votes FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.check_reaction_slot() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.emoji NOT IN ('👍','👎','🙂','😂','😭','😢','🥲','🌲','🥖','✨','⭐','🤔') THEN RAISE EXCEPTION 'Reaction not allowed'; END IF;
  IF EXISTS (SELECT 1 FROM reaction_slots WHERE post_id = NEW.post_id AND created_by <> NEW.created_by) THEN RAISE EXCEPTION 'Reactions already chosen'; END IF;
  IF (SELECT count(*) FROM reaction_slots WHERE post_id = NEW.post_id) >= 3 THEN RAISE EXCEPTION 'Reaction limit reached'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reaction_slot_check BEFORE INSERT ON public.reaction_slots FOR EACH ROW EXECUTE FUNCTION public.check_reaction_slot();
CREATE OR REPLACE FUNCTION public.check_reaction_vote() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.emoji <> '🔥' AND NOT EXISTS (SELECT 1 FROM reaction_slots WHERE post_id = NEW.post_id AND emoji = NEW.emoji) THEN RAISE EXCEPTION 'Reaction not on post'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reaction_vote_check BEFORE INSERT ON public.reaction_votes FOR EACH ROW EXECUTE FUNCTION public.check_reaction_vote();

CREATE TABLE public.follows (follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, followee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (follower_id, followee_id), CHECK (follower_id <> followee_id));
CREATE INDEX follows_followee_idx ON public.follows (followee_id);
GRANT SELECT ON public.follows TO anon; GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated; GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Follows are public" ON public.follows FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users follow as themselves" ON public.follows FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = follower_id AND NOT (select public.is_banned((select auth.uid()))));
CREATE POLICY "Users unfollow" ON public.follows FOR DELETE TO authenticated USING ((select auth.uid()) = follower_id);

CREATE TABLE public.notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, actor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE, kind text NOT NULL, post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE, detail text NOT NULL DEFAULT '', read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated; GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications" ON public.notifications FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Mark own read" ON public.notifications FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Clear own" ON public.notifications FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.notify(_user uuid, _actor uuid, _kind text, _post uuid, _detail text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO notifications (user_id, actor_id, kind, post_id, detail) SELECT _user, _actor, _kind, _post, left(coalesce(_detail,''), 140) WHERE _user IS NOT NULL AND _user IS DISTINCT FROM _actor;
$$;
REVOKE EXECUTE ON FUNCTION public.notify(uuid, uuid, text, uuid, text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_mentions(_body text, _actor uuid, _post uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  FOR r IN SELECT DISTINCT p.id FROM regexp_matches(coalesce(_body,''), '@([A-Za-z0-9_]{3,20})', 'g') m JOIN profiles p ON lower(p.username) = lower(m[1]) LIMIT 10 LOOP
    PERFORM notify(r.id, _actor, 'mention', _post, _body);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_mentions(text, uuid, uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.on_social_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_TABLE_NAME = 'post_likes' THEN PERFORM notify((SELECT user_id FROM posts WHERE id = NEW.post_id), NEW.user_id, 'like', NEW.post_id, '');
  ELSIF TG_TABLE_NAME = 'reaction_votes' THEN PERFORM notify((SELECT user_id FROM posts WHERE id = NEW.post_id), NEW.user_id, 'reaction', NEW.post_id, NEW.emoji);
  ELSIF TG_TABLE_NAME = 'comments' THEN PERFORM notify((SELECT user_id FROM posts WHERE id = NEW.post_id), NEW.user_id, 'comment', NEW.post_id, NEW.body); PERFORM notify_mentions(NEW.body, NEW.user_id, NEW.post_id);
  ELSIF TG_TABLE_NAME = 'follows' THEN PERFORM notify(NEW.followee_id, NEW.follower_id, 'follow', NULL, '');
  ELSIF TG_TABLE_NAME = 'posts' THEN
    INSERT INTO notifications (user_id, actor_id, kind, post_id, detail) SELECT f.follower_id, NEW.user_id, 'post', NEW.id, left(NEW.body, 140) FROM follows f WHERE f.followee_id = NEW.user_id;
    PERFORM notify_mentions(NEW.body, NEW.user_id, NEW.id);
  ELSIF TG_TABLE_NAME = 'bans' THEN PERFORM notify(NEW.user_id, NULL, 'ban', NULL, NEW.reason);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notify_like AFTER INSERT ON public.post_likes FOR EACH ROW EXECUTE FUNCTION public.on_social_event();
CREATE TRIGGER notify_reaction AFTER INSERT ON public.reaction_votes FOR EACH ROW EXECUTE FUNCTION public.on_social_event();
CREATE TRIGGER notify_comment AFTER INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION public.on_social_event();
CREATE TRIGGER notify_follow AFTER INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.on_social_event();
CREATE TRIGGER notify_post AFTER INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.on_social_event();
CREATE TRIGGER notify_ban AFTER INSERT ON public.bans FOR EACH ROW EXECUTE FUNCTION public.on_social_event();

CREATE OR REPLACE FUNCTION public.pin_comment(_comment uuid, _pinned boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pid uuid;
BEGIN
  SELECT c.post_id INTO pid FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.id = _comment AND p.user_id = auth.uid();
  IF pid IS NULL THEN RAISE EXCEPTION 'Not your post'; END IF;
  UPDATE comments SET pinned = false WHERE post_id = pid AND pinned;
  IF _pinned THEN UPDATE comments SET pinned = true WHERE id = _comment; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.pin_comment(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pin_comment(uuid, boolean) TO authenticated;