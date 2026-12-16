# How it works

## Screens

| Tab      | What it does                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Map      | Pistes by difficulty, lifts, huts, webcams, search, 3D terrain, offline download; fade closed or ridden |
| Route    | Fastest way from A to B within limits for difficulty, drag lifts and flats                              |
| Track    | Records with the screen awake, imports GPX/TCX, exports GPX                                             |
| Progress | Share of the resort ridden, pistes and lifts ticked off, badges                                         |
| Now      | Conditions per piste and hour, people counted on webcams with the picture as proof                      |

Each resort also has an about page (`/<resort>/about`): piste km by colour, lifts by type, heights,
longest and steepest pistes, an aspect rose, and piste maps listed on skimap.org.

## Resort data

Everything the client needs for a resort is static: `static/data/<id>.json` (map and routing graph),
`<id>-terrain.json` (per-segment terrain), optional `<id>-webcams.json`, plus the
catalogue `static/data/resorts.json`. The pipeline that builds them is described in [data](data.md).

## Offline

The service worker keeps the resort file and its terrain from the first visit. "Download for offline
use" also saves basemap tiles, glyphs, terrain tiles and the forecast. OpenFreeMap allows at most 3,000
tiles or 50 MB per download with 4 parallel requests and an app User-Agent, so large resorts stop at a
lower zoom, and basemap requests go through `/api/offline-tiles`, which only forwards OpenFreeMap tile,
TileJSON and glyph paths. A resort counts as saved only when every file arrived.

## Conditions

`src/lib/conditions/model.ts` scores each ~100 m piste segment 0–100 per hour from three parts: the snow
surface (a thaw/refreeze model driven by air temperature at that height and by the sun reaching the slope,
given its aspect, steepness and the terrain around it), the light (sun, shade, flat light, fog, low sun
ahead) and the wind (free-air wind scaled by exposure). The forecast comes from Open-Meteo through
`/api/weather/<resort>`, cached for an hour. The model does not know which pistes were groomed.

## People on webcams

The browser runs YOLO11n on the whole picture of each selected webcam. The map and counter share
one list of imported and contributed cameras. A check covers at most eight cameras, starting with
the camera you picked and those that show lift entrances. Tap any uncounted camera to include it.
The picture and detection marks stay on your device. Pictures without CORS headers go through
`/api/webcam-resolve/picture`.

At fifteen ski areas, selected lifts have a known boarding area in a Panomax picture
(`src/lib/queues/lift-points.ts`). Previously confirmed contributions can also identify a lift entrance.
For these panoramas the detector also reads high-resolution tiles from the same minute. Those
detections replace the ones in the matching part of the overview so each skier counts once.
Missing tiles leave the lift wait unknown. The planner estimates waits from the people near that
entrance and the lift's throughput. Live counts
require a picture timestamp within the past hour and expire after 30 minutes or once the picture is
too old. Archived Panomax checks never affect route times. Snow, fog and distance can hide people.

Signed-in mappers can add a camera and its position at `/contribute/webcam`. A saved camera appears
on the map and can be counted when a recent picture is available.

## Open and closed

`/api/status/<resort>` reads the resort's live status feed (Intermaps, Infosnow, Itinemap, Lumiplay,
Lumiplan, Open Data Hub, MtnPowder, Aspen, Ski amadé, SkiStar or Monterosa; `src/lib/status/feeds.ts`),
caches it for 5 minutes and credits the publisher. The client matches feed names to the map: lifts by
name, pistes by number. Anything the feed does not name stays "unknown" and is never faded.

## Ask an AI

The Now screen sends what it shows (numbers and ids only) to `POST /api/snapshot`. The server writes
Markdown with names from the resort file, keeps it a week and answers with a short link (`/s/<id>`) that
can be pasted into any assistant. Every piste and lift in it links back to the map.

## OpenStreetMap edits

Signed-in mappers fix lifts and pistes from a map card (`/<resort>/edit`) or answer one-tap questions
(`/<resort>/questions`) about missing details such as seats, piste colour, grooming or lighting. Both show
a review before uploading one changeset under the mapper's own account. Survey answers only fill tags
that are missing on the live ways (including alternates such as `piste:lit` for `lit`) and only touch
the ways the mapper reviewed: the request lists them in `surveyWayIds` and the server refuses it if
they differ. Before uploading, the server refetches every way and checks it is still a ski lift or piste.
On a piste that is also a road (`highway=*`), the name, number, lighting and one-way answers go in
`piste:name`, `piste:ref`, `piste:lit` and `piste:oneway` so the road's own tags stay untouched.
