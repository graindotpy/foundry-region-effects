/** Finds and plays the animations. One video serves every area that shows the same one at the same speed. */

const playing = new Map();

/** The file behind a path in Sequencer's database, or the path itself if it is a file. Null if there is none. */
export function findFile(art) {
  if ( !art ) return null;
  if ( art.includes("/") ) return art;
  const db = globalThis.Sequencer?.Database;
  // Sequencer accepts a beginning of a path ("jb2a.fog"), but only whole steps of one are meant here.
  if ( !db?.entryExists(art) ) return null;
  const files = db.getAllFileEntries(art);
  return (Array.isArray(files) ? files[0] : null) ?? null;
}

async function load(file, speed) {
  const texture = await foundry.canvas.loadTexture(file);
  if ( !texture?.valid ) return null;
  const source = game.video.getVideoSource(texture);
  if ( !source ) return { texture, video: null };
  const own = await game.video.cloneTexture(source);
  const video = game.video.getVideoSource(own);
  video.muted = true;
  video.defaultPlaybackRate = video.playbackRate = speed;
  return { texture: own, video };
}

/** Take a texture that plays a file. Every call needs one `give` when done. Null if the file can't be loaded. */
export async function take(file, speed = 1) {
  const key = `${file}|${speed}`;
  let entry = playing.get(key);
  if ( !entry ) {
    entry = { users: 0, loaded: load(file, speed).catch(() => null) };
    playing.set(key, entry);
    entry.loaded.then(art => {
      if ( art?.video && entry.users ) Promise.resolve(game.video.play(art.video, { loop: true, volume: 0 })).catch(() => {});
    });
  }
  entry.users++;
  return (await entry.loaded)?.texture ?? null;
}

/** Stop using a texture. The last one out stops the video. */
export function give(file, speed = 1) {
  const key = `${file}|${speed}`;
  const entry = playing.get(key);
  if ( !entry || --entry.users > 0 ) return;
  playing.delete(key);
  entry.loaded.then(art => {
    if ( !art?.video ) return;
    // A video that is still waiting for the first click would start then, with nobody watching.
    for ( const waiting of [...game.video.pending] ) if ( waiting[0] === art.video ) game.video.pending.delete(waiting);
    art.video.pause();
    art.texture.destroy(true);
  });
}

/** How many videos are playing. For the live test. */
export const videoCount = () => playing.size;
