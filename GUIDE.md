---
category: Running combat
audience: GM
---

# Region Effects

Gives the area of an ability or spell an animated look, such as a faint green miasma around a rotting monster.

## What it's for

Foundry shows the area of an ability as coloured squares. They say where the area is, not what it is. With this module you choose a look for an ability once, and every area placed from it is filled with fog, fire, webs or whatever you picked. The look fills the area exactly, moves with the creature when the area does, stops at walls (unless you tell it not to) and goes away with the area.

## When to use it

Use it for areas that stay on the map for a while: an aura around a monster, a cloud, burning ground, webs. For a blast that is over in a moment, Automated Animations is the better tool.

## How it plays at the table

### Choosing a look

1. Open the ability or spell from the creature's sheet.
2. Open the ⋮ menu at the top of its window and choose **Area Look**. It is there for everything that places an area.
3. Pick a look. If the module has a good idea of what suits the ability, there is a button for that too.

The small picture at the top shows what you will get. Everything is saved as you change it, and areas that are already on the map change along.

From then on, use the ability as you always do. When you place its area, the look comes with it, for the players too.

### The looks

| Look | Good for |
| --- | --- |
| Miasma | Stench, poison, disease |
| Fog, Smoke, Chill | Clouds, ash, cold air |
| Darkness, Dread | Magical darkness, fear and shadow |
| Ice, Lightning, Whirlwind | Frozen ground, storms, strong wind |
| Burning ground, Lava, Death and decay, Blighted ground | Ground that hurts whoever stands on it |
| Holy light, Arcane energy | Blessings, wards and magic circles |
| Whirling blades, Tentacles | Conjured blades, and things that grab |
| Webs, Vines, Oil, Slime, Blood | Ground that is hard to cross |
| Your own file | Any video or picture, including everything in JB2A |

Three looks change with the shape of the area. In a line, cone or square the wind blows in streaks instead of a whirl, and Holy light and Arcane energy sparkle instead of forming a circle.

### Making it your own

Each look can be changed for one ability:

- **Colour:** paints the look in another colour, such as a purple fog.
- **Opacity:** how solid the whole look is. Lower is fainter.
- **Intensity:** how much the pattern stands out, such as the cracks, bolts, swirls or clouds. At 0 the area is an even tint, 1 is the look's own, and 2 is bold.
- **Size of the pattern:** makes the clouds or cracks larger or smaller. The area itself stays the same size.
- **Speed:** how fast everything moves, from a tenth of the look's own speed to three times as fast. Lightning never flashes much faster than normal, because quick flashes can make people ill.
- **Border:** a line around the edge of the area. You set its width, opacity and colour, and a width of 0 means no border, which is how every look starts. Its opacity is separate from the look's.
- **Over creatures:** draws the look over the creatures in the area instead of under them, for thick fog.

**Back to the look's own settings** undoes all of these.

For an aura that hardly covers the map but still shows exactly where it ends, set the look's opacity low and give it a border of about 0.1 squares. At an opacity of 0 only the border is left.

Where a wall cuts the area off, the border follows the wall.

### Walls

Walls normally cut off every area an ability places. That is right for a cloud of gas, but not for a life-draining aura that reaches past the ramparts of a castle. Tick **Goes through walls** in the ability's **Area Look** window, and its areas keep their whole shape wherever the creature goes. You set this once for each ability, and it works without a look too.

Areas that are already on the map change along. This is about where the area reaches, so it also decides which creatures are inside it. While you are placing an area, Foundry always shows its whole shape. The walls come in once it is placed.

### One area only

To give a single area its own look, open that area's settings from the Regions tools and choose **Area Look** in its ⋮ menu. This also works for areas you drew yourself. **Goes through walls** there counts for that one area. An area that came from an ability can go back to **Same as the ability**, for its look and for walls.

### Good to know

- An ability shares its look, and whether it goes through walls, with every token of the same monster.
- A look on an area that is hidden from players is hidden too. You see it at half strength.
- A look around a creature shows to a player only while they can see the creature, so it doesn't give away one that is out of sight or invisible.
- If you also gave the ability an area animation in Automated Animations, both will play. Turn one of them off.
- After you load Foundry, the art stands still until your first click anywhere. All of Foundry's videos work that way.
- The animations come from the JB2A Patreon pack. Without it, a look is only a drifting colour.

## Settings

| Setting | Who | Default | What it does |
| --- | --- | --- | --- |
| Show area looks | Each person | On | Turn it off on a slow computer. Areas then look the way Foundry draws them. |
| Foundry's coloured squares under a look | Each person | Hidden | How much of Foundry's own colouring stays visible under a look: as Foundry draws it, faint or hidden. Choose Faint if you want to see exactly which squares the area covers. It is always at full strength while you work with the Regions tools. |
