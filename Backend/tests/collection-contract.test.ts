import { describe, expect, it } from 'vitest';
import { collectionCreateSchema, collectionUpdateSchema } from '../src/routes/collection.routes.js';

const productId = '507f1f77bcf86cd799439011';

describe('collection API contract', () => {
  it('accepts the admin form subtitle and product references on create', () => {
    const result = collectionCreateSchema.safeParse({
      body: {
        title: 'Summer Edit',
        slug: 'summer-edit',
        subtitle: 'Light layers',
        description: 'Seasonal pieces',
        image: '',
        productIds: [productId],
        featured: true,
        visible: true,
        displayOrder: 1,
      },
      params: {},
      query: {},
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.body.subtitle).toBe('Light layers');
      expect(result.data.body.productIds).toEqual([productId]);
    }
  });

  it('accepts product assignment updates and rejects invalid product IDs', () => {
    const valid = collectionUpdateSchema.safeParse({
      params: { id: '507f1f77bcf86cd799439012' },
      body: { subtitle: 'Updated edit', productIds: [productId] },
      query: {},
    });
    const invalid = collectionUpdateSchema.safeParse({
      params: { id: '507f1f77bcf86cd799439012' },
      body: { productIds: ['not-an-object-id'] },
      query: {},
    });

    expect(valid.success).toBe(true);
    expect(invalid.success).toBe(false);
  });

  it('continues to reject unknown collection fields', () => {
    const result = collectionCreateSchema.safeParse({
      body: { title: 'Summer Edit', arbitraryFlag: true },
      params: {},
      query: {},
    });

    expect(result.success).toBe(false);
  });
});
