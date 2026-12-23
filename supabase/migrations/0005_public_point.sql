-- Listings with an approximate location are published at a stored random point
-- instead of the real one (see server/utils/publicLocation.ts). The admin sets
-- it on every save; this fills it in once for the rows that already exist:
-- 120–280 m away in a random direction, inside the 300 m circle on the map.
with offsets as materialized (
  select
    id,
    (data->>'lat')::float8 as lat,
    (data->>'lng')::float8 as lng,
    random() * 2 * pi() as angle,
    sqrt(120 ^ 2 + random() * (280 ^ 2 - 120 ^ 2)) as r
  from listings
  where data->>'approxLocation' = 'true'
    and jsonb_typeof(data->'lat') = 'number'
    and jsonb_typeof(data->'lng') = 'number'
    and not data ? 'publicPoint'
)
update listings l
set data = l.data || jsonb_build_object('publicPoint', jsonb_build_object(
  'lat', round((o.lat + o.r * cos(o.angle) / 111320)::numeric, 5),
  'lng', round((o.lng + o.r * sin(o.angle) / (111320 * cos(radians(o.lat))))::numeric, 5)
))
from offsets o
where l.id = o.id;
