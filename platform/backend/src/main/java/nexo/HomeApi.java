package nexo;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HomeApi {
    private final JdbcTemplate db;
    HomeApi(JdbcTemplate db) { this.db = db; }

    record Tile(UUID id, String name, String group, String type, boolean favorite, String tvgId, Instant addedAt) {}
    record Title(UUID listId, String key, String title, String group, Instant updatedAt) {}
    record Home(List<Tile> movies, List<Title> series, List<Title> novelas, List<Tile> channels) {}

    @GetMapping("/api/home")
    Home home(@AuthenticationPrincipal Jwt jwt) {
        var user = CatalogApi.user(jwt);
        return new Home(tiles(user, "movies"), titles(user, false), titles(user, true), tiles(user, "live"));
    }

    private List<Tile> tiles(UUID user, String kind) {
        String ordering = "live".equals(kind) ? "f.channel_id is not null desc, p.created_at desc, c.position, c.id"
            : "c.added_at desc, c.position, c.id";
        return db.query("""
            select c.id,c.name,c.category,c.kind,f.channel_id is not null,c.tvg_id,c.added_at
            from channel c join playlist p on p.id=c.playlist_id
            left join favorite f on f.channel_id=c.id and f.account_id=?
            where p.owner_id=? and c.kind=?
            order by
            """ + ordering + " limit 8",
            (r,n) -> new Tile(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getString(4),
                r.getBoolean(5),r.getString(6),r.getTimestamp(7).toInstant()), user, user, kind);
    }

    private List<Title> titles(UUID user, boolean novels) {
        return db.query("""
            with grouped as (
              select c.playlist_id, c.series_key, min(c.name) as sample, min(c.category) as category,
                     max(c.updated_at) as updated_at, min(c.position) as position
              from channel c join playlist p on p.id=c.playlist_id
              where p.owner_id=? and c.kind='series'
                and (c.category ~* '(telenovela|novela)')=?
              group by c.playlist_id,c.series_key
            ), preferred as (
              select distinct on (series_key) * from grouped
              order by series_key,updated_at desc,position,playlist_id
            )
            select playlist_id,series_key,coalesce(nullif(btrim((iptv_episode_parts(sample))[1], ' -._'), ''),sample),
                   category,updated_at
            from preferred order by updated_at desc,position,series_key limit 8
            """, (r,n) -> new Title(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getString(4),r.getTimestamp(5).toInstant()),
            user, novels);
    }
}
