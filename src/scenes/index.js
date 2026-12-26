// Registry in policy order. Files that do not exist yet are skipped by the build (tools/lib/build.mjs) with a warning.
import campfire from './campfire.js';
import rainforestglass from './rainforestglass.js';
import seaside from './seaside.js';
import aurora from './aurora.js';
import snow from './snow.js';
import stream from './stream.js';
import city from './city.js';
import cafe from './cafe.js';
import bay from './bay.js';
import aquarium from './aquarium.js';
import space from './space.js';
import savanna from './savanna.js';
import fjord from './fjord.js';
import sahara from './sahara.js';
import santorini from './santorini.js';
import kyoto from './kyoto.js';
import venice from './venice.js';
import alps from './alps.js';
import provence from './provence.js';
import bali from './bali.js';
import iceland from './iceland.js';
import egypt from './egypt.js';
import mongolia from './mongolia.js';
import jungle from './jungle.js';
import extra from 'calm:extra'; // tools only: unregistered scenes such as _demo

export const scenes = [campfire, rainforestglass, seaside, aurora, snow, stream, city, cafe, bay, aquarium, space, savanna,
  fjord, sahara, santorini, kyoto, venice, alps, provence, bali, iceland, egypt, mongolia, jungle, ...extra].filter(Boolean);
