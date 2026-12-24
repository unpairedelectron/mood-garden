# Brief: three people for Mood Garden

The forest is scanned from nature. The people are not yet as real as the trees, and this is the one part of the game that
needs a character artist and an animator. We need three people, made very well, rather than many made quickly.

**The one thing that matters most: their faces are at peace.** Not smiling for a photograph, not blank, not sad. The look
of somebody who has just sat down, has nowhere else to be, and is glad that you came. If a face is beautiful but tense, it is
not finished. We will judge every face at arm's length on a phone, by firelight, before anything else.

## Who they are

| | Elin | Arthur | Noor |
| --- | --- | --- | --- |
| Age | Mid fifties | Late sixties | Late twenties |
| In a word | Keeper of the fire | In no hurry, for the first time in years | Up before the birds |
| Story | Walked in one night eleven years ago, the week her daughter moved out, found a fire already lit, and has kept it going since | Planned trains for thirty-four years. Now he is working through a list his late wife wrote for the two of them | Her hearing is slowly going, so she is learning every bird by heart |
| At rest | Soft eyes, one corner of the mouth ready to smile | Deep lines that all come from laughing | Still and attentive, head a little to one side |
| Hands | Warm, a little rough, always holding something | Large and slow | Light, one often resting on her notebook |
| Clothes | Worn plaid shirt, jeans, boots | Wool cardigan, scarf, work trousers | White headscarf, olive tunic, walking shoes |
| Never | Glamorous | Frail or comic | A symbol of anything. She is a person who gets up early |

Clothes are for camping: washed many times, mended, comfortable. Their full stories are in `src/lives.ts`. Please read them first.

## What to deliver, for each person

- One mesh in glTF (`.glb`), metres, Y up, facing +Z, feet at the origin, with source files.
- 18,000 to 25,000 triangles in all, of which about 8,000 in the head. A second version at about 5,000 for a distance.
- At most two materials with alpha cards for hair and lashes, or three if the eyes need their own.
- Textures at 2048 (head) and 2048 (body): colour, normal, and roughness with ambient occlusion. No light painted into the colour.
- Skin that holds up lit from below by a fire and in flat morning mist. Real pores, uneven colour, some asymmetry.
- Eyes with a separate wet surface, so that they catch the fire.
- A skeleton of up to 70 bones, with fingers, jaw, eyes and eyelids. Four influences per vertex at most.
- Blend shapes: blink left and right, look down, soft smile (closed mouth), smile (eyes too), listening (brows up slightly), thinking,
  sad but calm, breathing in, and eight mouth shapes for speech.
- A 512 x 512 portrait of each, by daylight, for the menu.

## Movement

Captured from actors if possible, and kept slow. Nobody runs. Every loop starts and ends in the same pose, at 30 frames a second,
and stays in place except where noted.

1. Stand and breathe, 12 seconds or more, with a shift of weight. Two versions.
2. Walk at 1.0 metre a second, and a slower stroll at 0.6. Root movement included.
3. Sit down on a log (0.41 m), stay sitting, and stand up.
4. Sit and talk: three gestures, all small. Sit and listen: nods, a look into the fire.
5. Warm hands at the fire. Hold a mug, drink, lower it.
6. A small wave. A hand on the heart. Kneel and touch the ground, and rise.
7. One of their own: Elin puts a log on the fire, Arthur scratches a dog behind the ears, Noor closes her eyes and listens.

## Order of work

1. One head, grey clay, one expression. We agree on the peace in it before any texture.
2. The same head with skin and hair, tested in the game on a phone at the fire, at noon and in mist.
3. The body, clothes and first four movements. Then the other two people.

Rights: the work must be ours to use and change in the game and its store pages, with no faces of real people unless they have agreed in writing,
and no scans or motion from libraries whose terms forbid it.
