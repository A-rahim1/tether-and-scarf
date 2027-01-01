import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { PropertyBinding, Scene, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLIP_PACKS, MODEL_MANIFEST, modelUrl } from '../src/assets/modelManifest.js';
import { createModelCache, loadVanguard } from '../src/assets/modelCache.js';
import { createPlayer } from '../src/entities/player.js';
import { createInitialState } from '../src/core/state.js';

const modelDir = new URL('../public/models/', import.meta.url);
const loader = new GLTFLoader();

// The Node tests inspect geometry and binding. Chromium tests decode and render the texture.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });

async function parse(file) {
  const bytes = await readFile(new URL(file, modelDir));
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

test('real asset files have exact names, compatible skinned bones and both animation packs', async () => {
  const files = await readdir(modelDir);
  const { vanguard, shieldBearer } = MODEL_MANIFEST;
  for (const file of ['vanguard.glb', 'enemy_shield.glb', 'Rig_Medium_General.glb', 'Rig_Medium_MovementBasic.glb']) {
    assert.ok(files.includes(file), file);
  }
  assert.equal(vanguard.file, 'vanguard.glb');
  assert.equal(shieldBearer.file, 'enemy_shield.glb');
  assert.equal(modelUrl(vanguard.file, '/test/'), '/test/models/vanguard.glb');
  const [model, general, movement] = await Promise.all([
    parse(vanguard.file), parse(CLIP_PACKS.general), parse(CLIP_PACKS.movement),
  ]);
  const meshes = [];
  model.scene.traverse((object) => { if (object.isSkinnedMesh) meshes.push(object); });
  assert.equal(meshes.length, 7);
  assert.ok(meshes.every((mesh) => mesh.skeleton.bones.length === 23));
  assert.equal(meshes[0].skeleton.getBoneByName('handslotl').isBone, true);
  assert.equal(model.scene.getObjectByName('head').parent.name, 'chest');
  assert.equal(general.animations.length, 15);
  assert.equal(movement.animations.length, 11);
  assert.deepEqual(Object.values(vanguard.clips), [
    ['general', 'Idle_A'], ['movement', 'Walking_A'], ['movement', 'Running_A'],
    ['movement', 'Jump_Start'], ['movement', 'Jump_Idle'], ['movement', 'Jump_Land'], ['general', 'Hit_A'],
  ]);
  for (const clip of [...general.animations, ...movement.animations]) {
    assert.ok(clip.tracks.length > 0, clip.name);
    for (const track of clip.tracks) {
      const { nodeName } = PropertyBinding.parseTrackName(track.name);
      assert.equal(model.scene.getObjectByName(nodeName)?.isBone, true, track.name);
    }
  }
});

test('concurrent actors share templates and keep independent animation and skeleton ownership', async () => {
  const loads = [];
  const cache = createModelCache({
    loadAsync(url) {
      loads.push(url);
      return parse(url.split('/').at(-1));
    },
  });
  const [actor, other] = await Promise.all([loadVanguard(cache), loadVanguard(cache)]);
  assert.equal(loads.length, 3);
  const mesh = actor.root.getObjectByName('Rogue_Body');
  const otherMesh = other.root.getObjectByName('Rogue_Body');
  assert.notEqual(mesh.skeleton, otherMesh.skeleton);
  assert.notEqual(mesh.skeleton.getBoneByName('chest'), otherMesh.skeleton.getBoneByName('chest'));
  assert.equal(mesh.geometry, otherMesh.geometry);
  let disposals = 0;
  const image = mesh.material.map.source.data;
  let closedImages = 0;
  image.close = () => { closedImages++; };
  mesh.geometry.addEventListener('dispose', () => disposals++);
  const initial = other.collar.getWorldPosition(new Vector3());
  for (let i = 0; i < 30; i++) actor.pose(i / 60, 1 / 60, 8, {});
  assert.ok(actor.collar.getWorldPosition(new Vector3()).distanceTo(initial) > 0.01);
  assert.deepEqual(other.collar.getWorldPosition(new Vector3()), initial);
  assert.equal(actor.root.getObjectByName('Rogue_Cape').visible, false);
  assert.equal(actor.root.getObjectByName('Mannequin_Head'), undefined);
  actor.dispose();
  actor.dispose();
  assert.equal(disposals, 0);
  assert.equal(closedImages, 0);
  other.dispose();
  assert.equal(disposals, 1);
  assert.equal(closedImages, 1);
});

test('the collar and the first scarf segment stay joined through movement, landing, hit and reset', async () => {
  const cache = createModelCache({ loadAsync: (url) => parse(url.split('/').at(-1)) });
  const actor = await loadVanguard(cache);
  const scene = new Scene();
  const level = {
    playerSpawn: new Vector3(2, 0, 3),
    bounds: { minX: -30, maxX: 30, minZ: -30, maxZ: 30 },
    anchors: [], obstacles: [],
  };
  const player = createPlayer(scene, level, actor);
  const state = createInitialState();
  const ribbon = scene.getObjectByName('vanguard_scarf').geometry.attributes.position;
  const socket = new Vector3();
  const midpoint = new Vector3();
  const secondEdge = new Vector3();
  function assertAttached() {
    actor.collar.getWorldPosition(socket);
    midpoint.fromBufferAttribute(ribbon, 0);
    secondEdge.fromBufferAttribute(ribbon, 1);
    midpoint.add(secondEdge).multiplyScalar(0.5);
    assert.ok(midpoint.distanceTo(socket) < 0.00001);
  }
  assert.equal(actor.collar.parent.name, 'chest');
  assertAttached();
  const spawn = socket.clone();
  let previousHead = actor.root.getObjectByName('head').quaternion.clone();
  let changes = 0;
  let landed = false;
  let wasAirborne = false;
  for (let i = 0; i < 210; i++) {
    if (i === 60) player.velocity.y = 6;
    if (i === 120) state.run.playerHp -= 12;
    const speed = i < 40 ? 0.35 : i < 60 ? 1 : 0;
    player.update({ moveX: speed, moveZ: 0 }, state, i / 60, 1 / 60);
    assertAttached();
    const airborne = player.getPosition().y > 0.02;
    if (wasAirborne && !airborne) landed = true;
    wasAirborne = airborne;
    const head = actor.root.getObjectByName('head').quaternion;
    if (previousHead.angleTo(head) > 0.01) changes++;
    previousHead.copy(head);
  }
  assert.ok(landed);
  assert.ok(changes > 30);
  assert.ok(socket.distanceTo(spawn) > 1);
  player.reset();
  assertAttached();
  assert.ok(socket.distanceTo(spawn) < 0.00001);
  player.dispose();
  assert.equal(scene.children.length, 0);
});

test('a failed clip load releases every fulfilled asset and the next attempt succeeds', async () => {
  let failOnce = true;
  let firstTemplateDisposals = 0;
  const requests = [];
  const cache = createModelCache({
    async loadAsync(url) {
      const file = url.split('/').at(-1);
      requests.push(file);
      if (file === CLIP_PACKS.movement && failOnce) {
        failOnce = false;
        throw new Error('404');
      }
      const asset = await parse(file);
      if (file === 'vanguard.glb' && requests.filter((name) => name === file).length === 1) {
        asset.scene.getObjectByName('Rogue_Body').geometry.addEventListener('dispose', () => firstTemplateDisposals++);
      }
      return asset;
    },
  });
  await assert.rejects(loadVanguard(cache), /404/);
  assert.equal(firstTemplateDisposals, 1);
  const actor = await loadVanguard(cache);
  assert.equal(requests.length, 6);
  actor.dispose();
});

test('the chase frames the rendered Vanguard rig at about one third of landscape height', async () => {
  const cache = createModelCache({ loadAsync: (url) => parse(url.split('/').at(-1)) });
  const actor = await loadVanguard(cache);
  const { createChaseCamera } = await import('../src/core/chaseCamera.js');
  const { PerspectiveCamera } = await import('three');
  actor.root.updateMatrixWorld(true);
  const vertices = [];
  actor.root.traverseVisible((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      vertices.push(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
    }
  });
  for (const aspect of [16 / 9, 740 / 320, 915 / 412]) {
    const camera = new PerspectiveCamera(46, aspect, 0.13, 225);
    createChaseCamera(camera).reset(new Vector3(), new Vector3(), []);
    let min = Infinity;
    let max = -Infinity;
    for (const point of vertices) {
      const { y } = point.clone().project(camera);
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
    const fraction = (max - min) / 2;
    assert.ok(fraction >= 0.28 && fraction <= 0.36, `height fraction ${fraction} at ${aspect}`);
  }
  actor.dispose();
});
