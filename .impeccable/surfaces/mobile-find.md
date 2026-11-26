# Mobile Find

## Scope

Native phone screen for checking a fridge photo, correcting its ingredient
list, and finding recipes. The visitor is operating the app while deciding
what to cook. The current task is to scan or add ingredients, confirm them,
then inspect ranked matches. Keep detection and recipe ranking on the existing
Python API. Keep the saved list and shopping list local.

## Direction contract

THESIS: Make the path from an actual fridge photo to an editable pantry list
and ranked dinner ideas visible in one continuous screen. Refuse a generic
AI chat or a disconnected upload wizard.

OWN-WORLD: Use the established Ingredia tokens: forest green, bone and white,
soft sage selection, hairline borders, Geist text, Geist Mono for scores and
tracked labels, and restrained native surfaces. Keep warning color for
missing ingredients only.

STORY: The person chooses a photo or adds ingredients by hand, sees the photo
settle into detected ingredient tags, removes or adds ingredients, and asks
Ingredia to find matches. Each result shows match strength, prep time,
matched items, missing items, and a direct add-to-list action.

FIRST VIEWPORT: Keep the brand bar at the top, then show a compact title,
photo capture/library actions, and the current photo or calm empty scan state.
The photo and controls fit before the ingredient review begins; confirmed
ingredient chips and the primary Find recipes action follow in reading order.
Recipe results appear beneath the action and remain reachable by scrolling.

FORM: Seed: none (pinned). The user pinned the direction: "Modern, sleek,
calm, and distinctive. It should feel handcrafted, not like a generic AI
app." Use the existing native Expo/React Native screen as the composition
base.

FINISH: unreviewed and undocumented is unfinished; this build ends with the
finish review, the verdict, DESIGN.md, and every shipping raster carrying its
provenance
