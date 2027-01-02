import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createActorView } from '../entities/actorView.js';
import { CLIP_PACKS, MODEL_MANIFEST, modelUrl } from './modelManifest.js';

function disposeTemplate(root) {
  const geometries = new Set();
  const skeletons = new Set();
  const materials = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.skeleton) skeletons.add(object.skeleton);
    if (object.material) {
      for (const material of [object.material].flat()) materials.add(material);
    }
  });
  const textures = new Set();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value);
    }
    material.dispose();
  }
  const images = new Set();
  for (const texture of textures) {
    if (texture.source.data) images.add(texture.source.data);
    texture.dispose();
  }
  for (const image of images) image.close?.();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}

export function createModelCache(loader = new GLTFLoader()) {
  const entries = new Map();

  async function acquire(file, clipsOnly = false) {
    const url = modelUrl(file);
    let entry = entries.get(url);
    if (!entry) {
      entry = { refs: 0 };
      entries.set(url, entry);
      entry.ready = Promise.resolve().then(() => loader.loadAsync(url)).then(({ scene, animations }) => {
        if (!clipsOnly) return scene;
        disposeTemplate(scene);
        return animations;
      }).catch((error) => {
        entries.delete(url);
        throw error;
      });
    }
    entry.refs++;
    const asset = await entry.ready;
    let released = false;
    return {
      asset,
      release() {
        if (released) return;
        released = true;
        entry.refs--;
        if (entry.refs > 0) return;
        entries.delete(url);
        if (!clipsOnly) disposeTemplate(asset);
      },
    };
  }

  return { acquire };
}

const sharedCache = createModelCache();

export async function loadVanguard(cache = sharedCache) {
  const manifest = MODEL_MANIFEST.vanguard;
  const results = await Promise.allSettled([
    cache.acquire(manifest.file),
    cache.acquire(CLIP_PACKS.general, true),
    cache.acquire(CLIP_PACKS.movement, true),
  ]);
  const release = () => {
    for (const result of results) {
      if (result.status === 'fulfilled') result.value.release();
    }
  };

  try {
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
    const [model, general, movement] = results.map((result) => result.value.asset);
    return createActorView(manifest, model, { general, movement }, release);
  } catch (error) {
    release();
    throw error;
  }
}
