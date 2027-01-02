import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createResourceStatusMap,
  isResourcePending,
  resolveCollectionStatus,
  type ResourceLoadStatus,
} from '../utils/loadingState';

describe('5-state loading architecture', () => {
  it('supports all five ResourceLoadStatus values', () => {
    const statuses: ResourceLoadStatus[] = ['idle', 'loading', 'success', 'empty', 'error'];
    assert.equal(statuses.length, 5);
  });

  it('resolveCollectionStatus distinguishes non-empty success from empty API results', () => {
    assert.equal(resolveCollectionStatus([{ id: '1' }]), 'success');
    assert.equal(resolveCollectionStatus([]), 'empty');
  });

  it('isResourcePending is true only for idle and loading', () => {
    assert.equal(isResourcePending('idle'), true);
    assert.equal(isResourcePending('loading'), true);
    assert.equal(isResourcePending('success'), false);
    assert.equal(isResourcePending('empty'), false);
    assert.equal(isResourcePending('error'), false);
  });

  it('createResourceStatusMap initializes every resource key to idle', () => {
    const keys = ['products', 'categories', 'collections', 'reviews', 'sizeGuides'] as const;
    const status = createResourceStatusMap(keys);
    assert.deepEqual(status, {
      products: 'idle',
      categories: 'idle',
      collections: 'idle',
      reviews: 'idle',
      sizeGuides: 'idle',
    });
  });
});
