// Guards the fairness contract the build spec sets: every set really has N differences, every one
// is clickable at its centre, two never sit closer than 40px, and each mutation really changes the
// object it names. Runs with plain `node --test`, no browser and no dependencies.

import test from 'node:test';
import assert from 'node:assert/strict';

import { SCENES } from '../game/src/scene-data.js';
import {
  buildRightScene,
  chooseDifferences,
  hitTestDifference,
  mutationChangesObject,
} from '../game/src/differences.js';
import { mulberry32 } from '../game/src/random.js';

const MIN_SEPARATION = 40;
const MIN_OBJECT_SIZE = 34;
const SEEDS = Array.from({ length: 20 }, (_, index) => index + 1);

function objectById(scene, id) {
  return scene.objects.find((object) => object.id === id);
}

for (const scene of SCENES) {
  test(`${scene.name}: ${scene.diffCount} fair differences across 20 seeds`, async (t) => {
    for (const seed of SEEDS) {
      await t.test(`seed ${seed}`, () => {
        const diffs = chooseDifferences(scene, scene.diffCount, mulberry32(seed));

        assert.equal(diffs.length, scene.diffCount, 'exactly set.diffCount differences');

        for (const diff of diffs) {
          assert.ok(Number.isFinite(diff.x) && Number.isFinite(diff.y), `diff ${diff.id} has a centre`);
          assert.ok(diff.x >= 0 && diff.x <= 600, `diff ${diff.id} centre is inside the panel`);
          assert.ok(diff.y >= 0 && diff.y <= 520, `diff ${diff.id} centre is inside the panel`);
          assert.ok(diff.radius >= 24, `diff ${diff.id} has a usable marker radius`);
          assert.ok(diff.label.length > 0, `diff ${diff.id} has a message`);

          const hit = hitTestDifference(diffs, diff.x, diff.y);
          assert.equal(hit?.id, diff.id, `diff ${diff.id} can be clicked at its centre`);

          assert.equal(mutationChangesObject(scene, diff), true, `diff ${diff.id} (${diff.kind}) changes the object`);

          for (const id of diff.objectIds) {
            if (diff.kind === 'add') {
              const added = diff.mutation.object;
              assert.equal(added.id, id);
              assert.ok(added.size >= MIN_OBJECT_SIZE, 'an added object is large enough to see');
            } else {
              const source = objectById(scene, id);
              assert.ok(source, `diff ${diff.id} names a real object`);
              assert.ok(source.size >= MIN_OBJECT_SIZE, `diff ${diff.id} target is at least 34px`);
            }
          }
        }

        for (let i = 0; i < diffs.length; i++) {
          for (let j = i + 1; j < diffs.length; j++) {
            const a = diffs[i];
            const b = diffs[j];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            assert.ok(
              distance >= MIN_SEPARATION,
              `${a.id} and ${b.id} are ${distance.toFixed(1)}px apart (needs ${MIN_SEPARATION})`,
            );
          }
        }

        const right = buildRightScene(scene, diffs);
        assert.equal(right.id, scene.id);
        assert.ok(right.objects.length > 0);

        // Same seed must paint the same pair, which is what ?seed= staging promises.
        const again = chooseDifferences(scene, scene.diffCount, mulberry32(seed));
        assert.deepEqual(
          again.map((diff) => `${diff.kind}:${diff.objectIds.join(',')}:${diff.label}`),
          diffs.map((diff) => `${diff.kind}:${diff.objectIds.join(',')}:${diff.label}`),
        );
      });
    }
  });
}
