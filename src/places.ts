export type Site = {
  id: string;
  name: string;
  light: string;
  art: string;
  color: string;
  prompt: string;
  restored: string;
  note: string;
  source: string;
  hints: [string, string, string];
  objects: {name: string; detail: string; x: number; y: number}[];
};
export const sites: Site[] = [
  {
    id:'market', name:'Rynek Główny', light:'Gathering', art:'market', color:'#ffce82',
    prompt:'The stallkeepers have left their lanterns out. One still has a flame. Carry it along the garland.',
    restored:'One by one the stalls remember their glow. On the snow, seven small pools of gold become a single square.',
    note:'Kraków’s main square was laid out in 1257. Its central trading hall and the surrounding streets still make this medieval plan easy to read.',
    source:'https://www.krakow.pl/start/11175%2Cartykul%2Cstare_miasto.html',
    hints:['Turn the brass fittings so their arms meet. The top-left fitting carries the only flame.','Follow a lit arm to the next tile and match the opposite edge. The flame branches at junctions.','The top-left arm points right. The fitting next to it joins left, right and down.'],
    objects:[
      {name:'Evergreen garland',x:56,y:29,detail:'A branch in the garland carries the flame in every connected direction.'},
      {name:'Ember lantern',x:30,y:49,detail:'Its wick is still warm. Start from the first lantern at the upper-left of the fittings.'},
      {name:'Carriage bells',x:69,y:72,detail:'The little bells chime as the last shoppers cross the square.'},
    ],
  },
  {
    id:'cloth', name:'Sukiennice', light:'Craft', art:'cloth', color:'#f7b76b',
    prompt:'An amber rosette has come apart on the cloth merchant’s counter. The pattern is still impressed in the lining.',
    restored:'The last piece drops into place. A little sun, made by hand, rises inside the hall.',
    note:'A stone market hall stood here in the medieval city. Its distinctive Renaissance form comes from rebuilding after a sixteenth-century fire.',
    source:'https://www.krakow.pl/instcbi/11195%2Cinst%2C4847%2C306%2Cinstcbi.html',
    hints:['Match the gold outline on each piece to one of the six impressions.','The dot sits on the rim of each shard. Turn the shard until its dot meets the little notch in the lining.','The bird belongs at the top left with its dot pointing left. Select a piece and a slot to place it without dragging.'],
    objects:[
      {name:'Amber pendant',x:38,y:61,detail:'The carved bird has an inlaid dot. The edge of the frame tells you where the dot belongs.'},
      {name:'Woven lining',x:58,y:79,detail:'Each of the six impressions has a different motif and a small notch. Use both clues.'},
      {name:'Tallow candle',x:77,y:48,detail:'When the candle passes behind a shard, amber turns the color of honey.'},
    ],
  },
  {
    id:'tower', name:'Bazylika Mariacka', light:'Music', art:'tower', color:'#ffe0a6',
    prompt:'The tower keeper’s trumpet rests beside a winter call. Play the notes in order and leave the last one hanging in the air.',
    restored:'The call crosses the rooftops and stops in midair. Listening windows answer in gold.',
    note:'The hejnał mariacki is played from the taller of the basilica’s unequal towers, each hour in four directions. The game uses an original phrase with a sudden ending.',
    source:'https://www.krakow.pl/instcbi/72182/inst/16423/1803/Hejnal.html',
    hints:['The markings on the score name the notes. You can play the whole puzzle muted.','Read the score left to right. When one phrase is complete, check it.','The phrase is C, E, G, E, D, G, A. Release the last note quickly.'],
    objects:[
      {name:'Trumpet',x:46,y:73,detail:'Its mouthpiece is cold. Five notes are enough for the keeper’s winter call.'},
      {name:'Open shutter',x:62,y:42,detail:'The winter call breaks off on a high note. The pause is part of the music.'},
      {name:'Music stand',x:34,y:62,detail:'The letters over the notes tell you which keys to play when sound is off.'},
    ],
  },
  {
    id:'gate', name:'Brama Floriańska', light:'Memory', art:'gate', color:'#f9c384',
    prompt:'Beneath the arch, the winter keeper left a manuscript. Its verses point to five marks you can find around the gate.',
    restored:'The marks take on the color of candlelight. Beyond the arch, a familiar street awakens.',
    note:'Brama Floriańska survives from Kraków’s fortified walls. Floriańska Street leads from the gate to the Main Square along the old Royal Route.',
    source:'https://muzeumkrakowa.pl/en/our-publishing-house/the-defensive-walls-and-the-barbican-1',
    hints:['Open each object in the scene. The manuscript describes places, and the objects name the symbols.','Read the manuscript left to right, following its path from the lintel to the window.','The order is Star, Sprig, Lantern, Bell, Moon.'],
    objects:[
      {name:'Lintel',x:52,y:20,detail:'A five-pointed Star is carved over the arch.'},
      {name:'Stone bench',x:23,y:74,detail:'An evergreen Sprig has been incised along the seat.'},
      {name:'Iron hook',x:70,y:41,detail:'A small Lantern mark sits underneath the ironwork.'},
      {name:'Cobblestone',x:50,y:80,detail:'A worn bronze Bell is inlaid in the paving.'},
      {name:'Watch window',x:77,y:24,detail:'A crescent Moon watches from the corner of the stone.'},
    ],
  },
  {
    id:'barbican', name:'Barbakan', light:'Time', art:'barbican', color:'#eeb66d',
    prompt:'The watch has stopped. Three wheels are missing between the winding key and the final dial.',
    restored:'The wheels catch and the dial turns. A measure of time returns to the round brick tower.',
    note:'The Barbican is the round brick outwork beyond St. Florian’s Gate. It formed part of the city’s northern fortifications. The winter clock is a game invention.',
    source:'https://muzeumkrakowa.pl/en/branches/barbican',
    hints:['Fit the wheels so neighboring edges meet. The two fixed ends give you the first and last size clues.','The first axle is far from the starting wheel. The middle axle can take a smaller gear.','From the winding key to the dial, fit Large, Small, Medium.'],
    objects:[
      {name:'Winding key',x:33,y:70,detail:'The key drives the leftmost wheel. Anything it cannot reach remains still.'},
      {name:'Axle marks',x:55,y:59,detail:'The first empty axle is 55 units from the key’s centre. The key’s pitch radius is 20 units.'},
      {name:'Final dial',x:68,y:36,detail:'Two wheels that touch turn in opposite directions. A small wheel turns faster than a large neighbor.'},
    ],
  },
  {
    id:'castle', name:'Wawel Royal Castle', light:'The Crown', art:'castle', color:'#ffcb7c',
    prompt:'The royal window has forgotten its pattern. The tapestries and painted ornaments still hold the design.',
    restored:'Color spills across the stone floor. In the courtyard below, the castle’s windows turn to honey.',
    note:'Wawel’s state rooms include Renaissance tapestries commissioned by Sigismund II Augustus. The window and the puzzle’s motifs are original game designs.',
    source:'https://wawel.krakow.pl/en/exhibition-constant/state-rooms',
    hints:['Both sides of the window are reflections. Find the three decorative clues in the chamber.','The corners all carry the same symbol. The two moons sit above and below the central star.','Top and bottom rows are Drop, Moon, Drop. The middle row is Sprig, Star, Sprig.'],
    objects:[
      {name:'Royal tapestry',x:32,y:43,detail:'Its gold Star sits at the center, with an evergreen Sprig on each side.'},
      {name:'Painted arch',x:51,y:23,detail:'Twin silver Moons face one another above and below the central star.'},
      {name:'Cabinet inlay',x:24,y:70,detail:'The carpenter set a water Drop at each of the frame’s four corners.'},
    ],
  },
  {
    id:'den', name:'Smocza Jama', light:'The Vistula', art:'den', color:'#f6c889',
    prompt:'A sleeping dragon shelters beside the river. Send a reflected beam past the stone shelves to the little lantern at the water’s edge.',
    restored:'The dragon opens one amber eye. Gold drifts over the dark water, and something ancient breathes in the snow.',
    note:'The Dragon’s Den is a limestone cave beneath Wawel Hill that opens near the Vistula. The Wawel dragon belongs to Polish legend. This particular gentle dragon is original to the game.',
    source:'https://wawel.krakow.pl/en/route/looking-for-the-dragon',
    hints:['A mirror turns the beam by the same angle on both sides of its surface. Look for mirrors that can send light toward their neighbors.','The first mirror sends the beam down. The second catches it and sends it right.','From left to right along the beam’s route use descending, descending, rising, rising diagonals.'],
    objects:[
      {name:'First crystal',x:25,y:61,detail:'The crystal sends one horizontal ray across the chamber.'},
      {name:'River lantern',x:78,y:61,detail:'Its glass is clear. It needs a horizontal ray from the left to take a flame.'},
      {name:'Sleeping dragon',x:55,y:66,detail:'The old keeper has tucked his nose beneath one wing. His breath barely stirs the frost.'},
    ],
  },
];

export const cityReference = 'https://whc.unesco.org/en/list/29/';
export const routeReference = 'https://media.krakow.travel/get/45054#page=3';
export const landmarkPositions: [number, number][] = [
  [0.26,0.59],[0.46,0.49],[0.725,0.447],[0.846,0.17],[0.911,0.084],[0.425,0.758],[0.126,0.928],
];
