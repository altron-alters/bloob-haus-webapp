# vinyl-sleeve

A record sleeve with its record inside. Closed, it shows its cover. Click it and the sleeve turns
to the front, the record slides out, and the page with its music video opens below. Click again
and the record goes back in. Spin it by hand the way a letter turns: drag sideways and it turns
with your finger, flick it and it carries on, and it comes to rest on the nearest side (spinning
tucks the record in but leaves the page open). A vertical swipe still scrolls the page. When the
page opens some other way (arriving from another page of the site, a `#link`), the record comes
out to match. Two fingers bring the sleeve close to see the covers' details (up to 4 times,
the page staying put) and it springs back when you let go; a trackpad pinch does the same. While
it is close it holds still and draws sharper, and one finger moves it around. The line under the
sleeve is a button too, with a soft ring pulsing out from it until the record has been out once.

| key | required | default | meaning |
|---|---|---|---|
| `bloob-shape` | yes | | `vinyl-sleeve` |
| `title` | yes | | the cover's title |
| `front`, `back` | yes | | square cover pictures (2250 px works well); a path next to the note or a name |
| `label` | no | a plain cream label | the record label's art. **Not visible yet:** the record only comes a third of the way out, so its label stays inside the sleeve (TECH-DEBT #54) |
| `start_side` | no | `back` | which side shows first: `back` or `front` |
| `vinyl_color` | no | `#0b0b0d` | the record's color |
| `youtube` | no | | the music video, shown when the record is out |

**Body:** any text, and behind-the-scenes pictures as ordinary markdown images, in order.

**No date pills.** The page inside a sleeve shows no "Written on" or "Updated on" pill, even when
the note has `date_created` / `date_updated`: a record is not a dated post. A page that wants them
back says so in a `::: settings` block (the defaults sit in `manifest.json` → `settings`):

```markdown
::: settings
show_date_created: on
show_date_updated: on
:::
```

```markdown
---
bloob-shape: vinyl-sleeve
title: The Carbon Underground & Net-Ø
front: assets/front.png
back: assets/back.png
label: assets/label.jpg
youtube: https://www.youtube.com/watch?v=VIDEO_ID
---
Happy Halloween from Alter Engineers.

![Setting up the projector](assets/bts-01.jpg)
```
