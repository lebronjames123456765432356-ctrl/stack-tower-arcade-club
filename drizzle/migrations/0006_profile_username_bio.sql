ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text, ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_format CHECK (username IS NULL OR username ~ '^[A-Za-z0-9_]{3,20}$');
ALTER TABLE public.profiles ADD CONSTRAINT profiles_bio_len CHECK (char_length(bio) <= 300);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (lower(username));