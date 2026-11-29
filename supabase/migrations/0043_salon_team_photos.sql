-- 0043: photos of the place and of the team on the salon's page (Francisco, 2026-11-29).
-- Optional for the salon. The gallery (0019) now says what each photo shows: the salon's work or
-- the place itself (rooms, chairs, the door). Each professional can have a photo and one line about
-- them, shown where the client picks who to book with. The salon ticks that the person agreed to
-- the photo (image rights, Código Civil art. 79), and the date is kept.

alter table salon_photos add column kind text not null default 'trabalho'
  check (kind in ('trabalho', 'espaco'));

alter table professionals
  add column photo_path text check (photo_path is null or length(photo_path) <= 200),
  add column bio text check (bio is null or length(bio) <= 80),
  add column photo_consent_at timestamptz;

-- A photo needs the person's agreement on record.
alter table professionals add constraint professionals_photo_consent
  check (photo_path is null or photo_consent_at is not null);
