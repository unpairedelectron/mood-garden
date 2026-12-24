// What people say. Each person has a few small conversations, told in order the
// first time round; you choose how to answer, and no answer is wrong.

import type { PersonId } from './cast';

export interface Exchange { say: string; a: [string, string]; b: [string, string] }
const x = (say: string, a: string, ra: string, b: string, rb: string): Exchange => ({ say, a: [a, ra], b: [b, rb] });

export const TALKS: Record<PersonId, Exchange[]> = {
  mira: [
    x('Smell that? It rained on the far side of the pond, about an hour ago.', 'You can tell?', 'Wet stone smells different from wet leaves. You learn it.', 'I smell only smoke', 'Then you are sitting in exactly the right place.'),
    x('I used to walk with a map. Then I left it on a bench and never went back.', 'Were you lost?', 'For a week or so. Then it was just walking.', 'I like maps', 'Keep yours, then. Draw the good trees on it.'),
    x('There is one path here I save for bad days.', 'Where is it?', 'Along the water, slowly. That is the whole secret.', 'Does it work?', 'Not always. But my shoes get muddy, and that helps too.'),
    x('You walk quietly now. You did not at first.', 'Did I scare things?', 'Only the birds. They have forgiven you.', 'I had practice', 'That is what this place is for.'),
  ],
  kian: [
    x('I told a seedling a joke this morning. Nothing. Tough crowd.', 'Tell me the joke', 'Why did the oak stay home? It could not leaf. See? Nothing.', 'Maybe it was shy', 'That is kind. I will try something gentler tomorrow.'),
    x('Do you ever talk to yours? The trees, I mean.', 'Sometimes', 'I knew it. They stand up straighter near you.', 'Not out loud', 'That counts. They are very good at the quiet kind.'),
    x('My grandfather planted a walnut he knew he would never sit under.', 'That is lovely', 'I sit under it. I think that was the point.', 'Why plant it?', 'I asked him. He said, somebody will be tired one day.'),
    x('I have been counting. A tree near you grew a hand since I last came.', 'You measured?', 'With my actual hand. It is not science, but it is honest.', 'It feels slow', 'Slow is the only speed they have. Restful, is it not?'),
  ],
  elin: [
    x('Are you warm enough? I brought one more blanket than there are people.', 'I am warm, thanks', 'Good. I will keep it by, in case the night changes its mind.', 'A little cold', 'Shuffle nearer the fire. There. Better already.'),
    x('I knit when I cannot sleep. I have eleven hats and no complaints.', 'Eleven?', 'Twelve by the weekend, if the moon stays bright.', 'I count stars', 'Fewer hats that way. Sensible.'),
    x('When I was small we slept outside all of August.', 'Were you scared?', 'Only of the owl. Then we met him, and he was mostly feathers.', 'I would like that', 'You have a forest. Lie down. That is all there is to it.'),
    x('You always make room for people. I noticed.', 'It is a big log', 'It is an ordinary log. You moved over.', 'I like company', 'So does the fire. It burns better with someone watching.'),
  ],
  tobi: [
    x('There was a tune in my head all day, and just now it left.', 'Hum what is left', 'Hm, hm, hmm. There. That was the good part anyway.', 'It will come back', 'They do. Usually when my hands are full.'),
    x('Frogs keep better time than any drummer I know.', 'Really?', 'Listen past the fire. One, two, and a rest. Perfect.', 'You know drummers?', 'One. My brother. Do not tell him about the frogs.'),
    x('I walk so I have somewhere to put the humming.', 'Do you write songs?', 'I lose them. The forest has a few hundred by now.', 'I walk to think', 'Same thing, with fewer notes.'),
    x('Your fire is in a major key tonight.', 'Fires have keys?', 'This one does. Put a log on, it goes up a third.', 'I feel that', 'I thought you might. You have the ears for it.'),
  ],
  noor: [
    x('The first bird starts before the light. Every day. I went to check.', 'Which bird?', 'The robin. As though someone had asked it a question.', 'I am asleep then', 'It sings anyway. That is what I like about it.'),
    x('I used to be early because I worried. Now I am just early.', 'What changed?', 'I stopped bringing the worry. There was nowhere to set it down here.', 'I am always late', 'Then you see the evenings. Somebody should.'),
    x('Before dawn the pond is so still that it looks like a second sky.', 'I want to see it', 'Take the boat out just before six. Do not row much.', 'Two skies', 'Yes. And you, in the middle, being very quiet.'),
    x('Tell me something small that went well today.', 'I came here', 'That is not small. But I will allow it.', 'I am not sure', 'Then let us call this it. Two people, a while, no hurry.'),
  ],
  arthur: [
    x('Forty years I ate lunch in nine minutes. Do you know how long today took?', 'How long?', 'No idea. I left the watch in a drawer. Splendid.', 'An hour?', 'I hope it was two.'),
    x('My knees disapprove of this log. The rest of me is delighted.', 'Take the bench', 'And miss the sparks? Never.', 'Mine agree', 'Then we shall get up together, with sound effects.'),
    x('I am learning the names of clouds. Freya says I may invent some.', 'Name one now', 'That one. The Unmade Bed. Look, it has pillows.', 'Is that allowed?', 'At my age nearly everything is. It is a well-kept secret.'),
    x('It takes a while to notice how tired you were.', 'It does', 'And then one morning you hear a leaf land.', 'Are you rested?', 'Getting there. I am in no hurry about it, you see.'),
  ],
  lani: [
    x('I sat so still at the pond that a frog used my shoe.', 'What did you do?', 'Nothing. That was the whole trick, and the best part.', 'Used it for what?', 'Sitting. We had a lot in common.'),
    x('Everyone walks to the water. Hardly anyone waits for it.', 'What happens?', 'After ten minutes it forgets you are there. Then it starts.', 'I get restless', 'So does the water. Go together.'),
    x('My aunt could tell the weather from the dragonflies.', 'Can you?', 'Low means rain. High means take the washing out. That is all I kept.', 'Smart aunt', 'She said the same about the dragonflies.'),
    x('You have been patient with the animals. They talk, you know.', 'What do they say?', 'That one of us is all right. I am fairly sure they mean you.', 'I just sat there', 'Exactly.'),
  ],
  rowan: [
    x('First hut I built, I was nine. It leaned so far we called it resting.', 'Did it fall?', 'Outlasted the fence and the dog. Never trust a straight wall.', 'Teach me', 'Heavy logs low, light logs high, and stop when you are hungry.'),
    x('Good wood tells you where it wants to split.', 'How?', 'Look at the end of the log. It has drawn you a map.', 'I just swing', 'Works too. Louder map.'),
    x('I mended a chair last week. Took me three days. Could have bought one.', 'Why mend it?', 'Because now when I sit in it, I am glad twice.', 'Three days!', 'Best three days of the month. Do not tell my wife.'),
    x('Whoever set these stones round the fire did it right.', 'That was me', 'Thought so. Nobody leaves a gap for the wind by accident.', 'Lucky, I think', 'Luck does not wash its hands after. I saw you.'),
  ],
  amara: [
    x('I press one leaf from every autumn. This year I cannot choose.', 'Keep them all', 'Then the book will not shut. Although, what is a book for?', 'The plainest one', 'Oh, I like that. The one nobody else would pick up.'),
    x('I wore a suit to a forest. I did not plan the day very well.', 'It suits you', 'The bench did not agree. But I stayed, and look.', 'Did you change?', 'Eventually. Not the clothes.'),
    x('There is a leaf in my book from the day my daughter learned to whistle.', 'Which leaf?', 'Beech. A bit torn. It was a windy sort of day.', 'Does she still?', 'Constantly. I have regretted nothing so happily.'),
    x('What would you keep from today, if it had to be flat?', 'A bit of birch bark', 'Good. It will still smell of this, you know.', 'Nothing is flat', 'Then we will have to just remember it. I will if you will.'),
  ],
  luca: [
    x('I made tea. It is strong enough to stand on.', 'Yes please', 'Brave. Hold it with both hands and think kind thoughts.', 'Perhaps later', 'Wise. It will still be here. It may be here for years.'),
    x('I burn everything I toast. I have decided that I like it.', 'Try the embers', 'The embers! All these years I went straight for the flames.', 'Me too', 'To charcoal, then. And to friends who eat it.'),
    x('My mother says that nobody is a stranger once you have fed them.', 'I agree', 'Then it is settled. You have had my tea. No escape.', 'What did she cook?', 'Soup. Always too much. That was the recipe.'),
    x('It is easier to say things when everyone is looking at the fire.', 'It is', 'So. I am glad you built this. There. Said it.', 'What things?', 'Oh, small true ones. They come out when it is warm.'),
  ],
  freya: [
    x('That cloud earlier was called Gerald. He was going to the coast.', 'Did he say why?', 'Work, I think. He looked very grey about it.', 'I saw a rabbit', 'Then you met Gerald on a better day.'),
    x('Lie on the grass and the sky comes down about a metre. Try it.', 'I will', 'Shoes off, if it is dry. That is worth another half metre.', 'Is that true?', 'I measured with my eyes shut.'),
    x('Some days I name only one cloud, and we just get to know each other.', 'That sounds nice', 'It is. They are good at leaving. You learn not to mind.', 'What was today?', 'Today was Harriet. Tall. Kind. Slightly late.'),
    x('At night I have to name the gaps between the stars instead.', 'What is that one?', 'The Doorstep. You can sit on it, if you go to sleep facing it.', 'So many gaps', 'I know. I will never be finished. Is that not wonderful?'),
  ],
  ren: [
    x('I came for a weekend. My bag is still packed, you know. By the door.', 'Will you go?', 'Probably. Not today. I have been saying that since spring.', 'Unpack it', 'You think? Maybe one jumper. To see how it feels.'),
    x('In the city I heard my own fridge at night. Here I hear an owl.', 'Which is better?', 'The owl has more to say. The fridge had cheese, though.', 'I miss nothing', 'I miss the cheese.'),
    x('I ran every morning for ten years. Now I walk and see twice as much.', 'Like what?', 'Snail. Same snail, three days running. We nod.', 'Do you miss it?', 'My legs do, for a minute. Then a deer looks up, and they stop asking.'),
    x('I wrote home today. Two pages about moss.', 'What about it?', 'That it is soft and takes its time. They will think I have joined something.', 'Did they answer?', 'My sister wants to see it. So I suppose I am staying a bit.'),
  ],
  ingrid: [
    x('From up there the whole forest breathes. In at dawn, out at dusk. You cannot see it from down here.', 'I will climb up', 'Do. Hold the rail with one hand and your hat with the other.', 'I can feel it', 'Then you have better ears than I have eyes.'),
    x('I am here to watch for smoke. In six years I have reported two fires and four thousand mists.', 'You report mist?', 'Somebody ought to know about it. It is very well done.', 'A quiet job', 'The quietest. I would not swap it for a loud one.'),
    x('At night I count the lights. Yours is the one that goes on last.', 'You can see my fire?', 'Every evening. I say goodnight to it. I hope that is all right.', 'I sleep late', 'Good. Then there are two of us awake.'),
    x('I used to climb mountains. Everyone asked how high. Nobody asked what it was like.', 'What was it like?', 'Cold. And at the top you are glad of your friends. This is the same, with a chair.', 'How high?', 'Ha. Fourteen metres, these days. Best summit I have had.'),
  ],
  soraya: [
    x('I came with a tape measure. Seven stones, eleven instruments, one week. That was in March.', 'What did you find?', 'That they are out of tune with my instruments. I sent the instruments home.', 'And now?', 'Now I bring a cushion.'),
    x('Put your palm flat on one. Not the fingertips. It is a conversation, not a doorbell.', 'What does it say?', 'One note. It has been practising that note for four thousand years. It is very good at it.', 'It is warm', 'They keep the sun. By midnight they still have some left.'),
    x('My professor would like results. I sent her a recording of the wind going round the ring.', 'Did she like it?', 'She plays it in the office. She says that nobody has resigned since.', 'Is that science?', 'It has a date and a place on it. I have seen worse.'),
    x('There is something white that walks here at night. I have not written it down.', 'Why not?', 'Because then people would come with lights. You came quietly. So I tell you.', 'I would like to see it', 'Play the stones their tune after dark. Then forget that you are waiting.'),
  ],
  mei: [
    x('People tie their wishes to her. I only make sure the knots hold.', 'Do you read them?', 'All of them. Then I forget them, on purpose. It takes practice.', 'Do they come true?', 'The small ones, mostly. She is patient, but she is only a tree.'),
    x('My grandmother was brought here by her grandmother. We do not know who brought the first one.', 'Perhaps the tree', 'You know, I have thought so too. Do not tell the others that I am sentimental.', 'That is a lot of grandmothers', 'And every one of them told me to stand up straight. She does not say it. She just does it.'),
    x('Someone wished for a quieter mind and drew a small fish next to it. I think about that fish.', 'Why a fish?', 'I believe it was just a nice fish. Not everything needs a reason.', 'I wish that too', 'Then sit on the swing. It is the quickest way that I have found.'),
    x('There is somebody living in the roots. Do not laugh. They take in the milk.', 'I believe you', 'Good. Then I can tell you: knock, wait, and look away. They are shy.', 'A squirrel?', 'A squirrel with a door. Yes. Perhaps.'),
  ],
  talia: [
    x('We were on our way to the coast. We stopped for one night, and the fire was so good.', 'How long ago?', 'Jonah has written thirty songs since. So a summer. Or three.', 'Will you go on?', 'The coast is not going anywhere. Neither are we, it turns out.'),
    x('I sleep under the open sky unless it rains. When it rains I move my head in.', 'Only the head?', 'Feet are waterproof. Ask anyone who has some.', 'Are you never cold?', 'Once. In a hotel.'),
    x('He plays, I sing, and the owl complains. It is a trio, really.', 'Sing something', 'Tonight. By day my voice is only for talking and calling the dog.', 'I like the owl', 'So do we. It keeps us honest.'),
    x('You can tell a lot about people by how they come up to a fire.', 'And me?', 'You stopped at the edge and waited. Then you sat down as if you had always been there.', 'What do most do?', 'They tell it about their day. You would be amazed how well fires listen.'),
  ],
  maud: [
    x('Boots off. That is the only rule here. The water has heard every other one and ignored it.', 'Is it hot?', 'It is exactly right. I have checked daily, for eleven years.', 'What if I like boots?', 'Then sit by me and I shall describe it to you. You will not last.'),
    x('I ran a hotel. Forty rooms. Every guest wanted something. Here nobody wants anything, including me.', 'Do you miss it?', 'The breakfasts. I still wake at five and think: eggs.', 'That sounds restful', 'It is. I lie here and do not make forty beds. It takes me all morning.'),
    x('That duck was here when I came. I have never asked. It has never explained.', 'Is it yours?', 'My dear, I think that it may be the other way about.', 'It looks happy', 'It is the best run establishment in the valley. I should know.'),
    x('Steam is only water that has changed its mind.', 'I like that', 'You may have it. I say it to everyone, but I mean it more some days.', 'And rain?', 'Rain is steam that missed us.'),
  ],
  walt: [
    x('Mind the white hen. She is not dangerous. She is just very disappointed in people.', 'What did we do?', 'Nothing, that is the trouble. No corn. There is some by the barn door, if you want to be forgiven.', 'I like her', 'She will not show it, but that has made her week.'),
    x('My father left me this place and one piece of advice. He said, shut the gate.', 'Good advice', 'Covers nearly everything. Weather, worries. You just shut the gate and have your tea.', 'Is it shut now?', 'Never once in my life remembered. The sheep are very decent about it.'),
    x('I had a dog. Have a dog. He went after a smell on Tuesday and he is still thinking about it.', 'I will look for him', 'Would you? Past the springs, that way. Biscuit. He answers to it if he feels like it.', 'He will come back', 'That is what I tell the horse. She stands at the fence all evening.'),
    x('Hay is just summer that you have put by. Lie down in it in winter and it is July.', 'May I?', 'Why do you think I leave the door open? Best bed in the valley.', 'That is lovely', 'I heard it from my wife. I am only passing it on.'),
  ],
  idris: [
    x('A flat stone, a low hand, and no hurry. The lake does the rest.', 'How many skips?', 'Eleven, once. Nobody saw. It was better that way.', 'Mine sink', 'Then the lake has kept them. It is fussy. Take it as a compliment.'),
    x('I was a ferryman. Same crossing, forty years. I never saw the same water twice.', 'Where did you cross to?', 'The other side. People were always so pleased to be there. It looked just like this one.', 'Forty years!', 'Twenty there and twenty back. So I ended where I began.'),
    x('My father taught me the names of nine winds. Seven of them come here.', 'And the other two?', 'They are for the sea. I hear about them from the gulls.', 'What is this one?', 'This is the Aunt. She means well, and she moves your things about.'),
    x('People sit on the end of that pier with something heavy, and they get up without it.', 'Where does it go?', 'Down. It is very deep there. There is room for yours as well.', 'I feel lighter', 'Yes. I saw it go in. It hardly made a splash.'),
  ],
  jonah: [
    x('I am writing a song about this fire. It keeps changing, so I have to start again.', 'Play what you have', 'That is it. You are hearing it. It is mostly crackle at the moment.', 'Write about ash', 'Oh, that would keep still. But who would dance to it?'),
    x('I know three chords. The rest is confidence and where I put the pauses.', 'It sounds like more', 'That is the pauses. Best notes I have.', 'Teach me', 'First chord: relax the hand. Second chord: the same again. You are nearly there.'),
    x('In the city we played to four hundred people who were talking. Here it is Talia and an owl.', 'Do you miss it?', 'Four hundred people? One of them listened. She is over there, making tea.', 'And now me', 'And now you. We have grown by half. I should print a poster.'),
    x('If you find the ukulele that I lost up in the hollow, keep it. It likes you better.', 'How do you know?', 'It never let me find it.', 'I will play it here', 'Then we shall be a band. I have been waiting to say that all summer.'),
  ],
  anton: [
    x('Shh. There. Did you hear it? It skipped. The water dropped a beat.', 'I heard it', 'Then you have the ear. Most people hear only a noise. It is a very large clock.', 'Is that bad?', 'No, no. It is alive. Only dead clocks are exact.'),
    x('I mended clocks for the railway. Everything had to be the same time, everywhere. It was quite mad.', 'And here?', 'Here it is about now. Now is enough for me.', 'I like trains', 'So do I. I only wish they had been later. The people were always in such a state.'),
    x('I had a tall clock, my mother’s. The house came down round it and it never stopped.', 'Where is it?', 'Still standing in the woods, east of here. Wind it, if you pass. It likes to be asked.', 'I am sorry', 'Do not be. It has a better view now, and so have I.'),
    x('Behind the water there is a dry room, and in the room there is... no. You go and look.', 'I will', 'Walk close along the rock. You will get a little wet. It is worth the socks.', 'Tell me!', 'If I told you, it would be a thing I told you. This way it will be yours.'),
  ],
};
/** Said when you have heard everything, or just by the way. */
export const AFTER = ['Good to sit with you again.', 'No news. Best kind of evening.', 'Listen. Even the wind has sat down.', 'I was hoping you would be here.', 'We do not have to talk, you know. This is nice as well.', 'Stay a while. Nothing is waiting.'];
/** Said to one another across the fire. */
export const MURMURS: [string, string][] = [
  ['Did you hear that owl?', 'Every night. I think it is the same one.'], ['More wood, or is that enough?', 'Enough. Let it settle.'], ['I could stay here till morning.', 'I believe that is the idea.'],
  ['The stars are close tonight.', 'Or we are high up. I never know.'], ['Something moved by the trees.', 'A deer. It is only curious.'], ['Your turn to tell a story.', 'I told one. You fell asleep.'],
];
export const HELLO = ['Oh, hello. Lovely place you have.', 'Hello! I hoped I might meet you.', 'Good to see you. I was just wandering.', 'Hello there. Mind if I look around?'];
/** How they greet you out there, the first time and after. */
export const HAIL: Partial<Record<PersonId, [string, string]>> = {
  ingrid: ['Ah, the one with the campfire! I have been waving at you for weeks.', 'I saw you coming ten minutes ago. Good walk?'],
  soraya: ['Oh! A visitor. Walk on the grass between them, they prefer it.', 'You are back. They have been quiet without you.'],
  mei: ['Come under. Mind the roots, they were here first.', 'She was just thinking about you. I can tell by the leaves.'],
  talia: ['There you are! Sit, sit. There is always one log free.', 'We kept your place warm.'],
  jonah: ['An audience! Talia, it has legs and everything.', 'Any requests? I will play something else, but I like to be asked.'],
  maud: ['Good day. You look as though you have shoulders. Sit down and lose them.', 'Back again. Sensible.'],
  walt: ['Hello there. If you see a beagle, he is mine. If you do not, that is usual.', 'Morning. Or whatever it is. The hens have the time.'],
  idris: ['Peace on you, neighbour. You came all this way round the water?', 'The lake said that somebody was coming. It did not say who. I hoped.'],
  anton: ['One moment. Listening. ... Yes. Hello. You came on the beat.', 'You are exactly on time. For what, I could not say.'],
};
export const THANKS: Record<'golden' | 'pale' | 'dark', string[]> = {
  golden: ['Perfectly golden. You have a gift.', 'Oh, that is very good.'], pale: ['Soft in the middle. I like it that way.', 'Warm bread. What more is there?'], dark: ['Crunchy! With... character.', 'A little smoky. So am I.'],
};

export type ErrandKind = 'posy' | 'wood' | 'hat';
export const ERRANDS: Record<ErrandKind, { ask: string; go: string; one: (n: number, of: number) => string; back: string; thanks: string; of: number }> = {
  posy: { ask: 'Would you help me? I want to take a few wild flowers home.', go: 'Pick three flowers', one: (n, of) => (n < of ? `A flower. ${of - n} to go.` : 'That is a fine little bunch.'), back: 'Give the flowers', thanks: 'They smell of the whole meadow. Thank you.', of: 3 },
  wood: { ask: 'The evenings are cool. Would you gather some dry sticks with me?', go: 'Gather three dry sticks', one: (n, of) => (n < of ? `Good and dry. ${of - n} to go.` : 'That will keep a fire going.'), back: 'Hand over the sticks', thanks: 'That is tonight taken care of. You are kind.', of: 3 },
  hat: { ask: 'I have lost my hat. The wind took it, somewhere over that way.', go: 'Look for the hat', one: () => 'Here it is, caught in the grass.', back: 'Give back the hat', thanks: 'My hat! It has been further today than I have.', of: 1 },
};
/** What Walt says instead, once Biscuit is home. */
const HOME_AGAIN = x('That dog has not left the doorway since you brought him back. I trip over him nine times a day.', 'And you do not mind', 'I count them. Nine is a good day.', 'He looks sorry', 'He has never been sorry in his life. It is what I like about him.');
export const talkFor = (id: PersonId, heard: number, dog = 0): Exchange | null => (id === 'walt' && heard === 2 && dog === 2 ? HOME_AGAIN : (TALKS[id][heard] ?? null));
