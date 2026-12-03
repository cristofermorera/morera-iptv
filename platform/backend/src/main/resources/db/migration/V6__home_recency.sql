ALTER TABLE channel ADD COLUMN added_at timestamptz, ADD COLUMN updated_at timestamptz;

UPDATE channel c SET added_at = p.created_at, updated_at = p.created_at
FROM playlist p WHERE p.id = c.playlist_id;

ALTER TABLE channel
    ALTER COLUMN added_at SET DEFAULT now(),
    ALTER COLUMN added_at SET NOT NULL,
    ALTER COLUMN updated_at SET DEFAULT now(),
    ALTER COLUMN updated_at SET NOT NULL;

CREATE FUNCTION iptv_track_channel_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF ROW(NEW.name, NEW.category, NEW.kind, NEW.source, NEW.tvg_id)
        IS DISTINCT FROM ROW(OLD.name, OLD.category, OLD.kind, OLD.source, OLD.tvg_id) THEN
        NEW.updated_at := now();
    END IF;
    RETURN NEW;
END
$$;

CREATE TRIGGER channel_update_date
    BEFORE UPDATE OF name, category, kind, source, tvg_id ON channel
    FOR EACH ROW EXECUTE FUNCTION iptv_track_channel_update();

CREATE INDEX channel_recent_added ON channel(playlist_id, kind, added_at DESC, position);
