import { describe, expect, it } from 'vitest';
import { bannerCreateSchema, bannerListSchema, bannerUpdateSchema } from '../src/validators/cms.validators.js';

describe('banner visibility validation', () => {
  it('maps visible to active on create', () => {
    const result = bannerCreateSchema.parse({
      body: { title: 'Sale', visible: false },
    });

    expect(result.body).toMatchObject({ title: 'Sale', active: false });
    expect(result.body).not.toHaveProperty('visible');
  });

  it('maps visible to active on partial updates', () => {
    const result = bannerUpdateSchema.parse({
      params: { id: '6b2a98ff49e1169e5d1ec413' },
      body: { visible: false },
    });

    expect(result.body).toEqual({ active: false });
  });

  it('accepts the admin banner list query', () => {
    const result = bannerListSchema.parse({
      query: { all: 'true' },
    });

    expect(result.query).toEqual({ all: 'true' });
  });
});
