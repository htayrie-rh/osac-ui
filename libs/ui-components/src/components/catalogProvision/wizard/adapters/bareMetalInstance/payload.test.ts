import { describe, expect, it } from 'vitest';

import { BareMetalInstanceRunStrategy } from '@osac/types';
import type { BareMetalInstanceCatalogItem } from '@osac/types';

import { createEmptyBareMetalInstanceValues } from './fields';
import { buildBareMetalInstanceCreatePayload } from './payload';

const buildValues = (project: string) => ({
  ...createEmptyBareMetalInstanceValues(),
  catalogItemId: 'catalog-bm-1',
  metadata: { name: 'my-bmi', project },
});

const catalogItem = {
  id: 'catalog-bm-1',
  metadata: { tenant: 'tenant-1' },
} as BareMetalInstanceCatalogItem;

describe('buildBareMetalInstanceCreatePayload', () => {
  it('builds a catalog-item create payload', () => {
    expect(buildBareMetalInstanceCreatePayload(buildValues(''), catalogItem)).toEqual({
      metadata: { name: 'my-bmi', project: '' },
      spec: {
        catalogItem: { id: 'catalog-bm-1', tenant: 'tenant-1' },
        runStrategy: BareMetalInstanceRunStrategy.ALWAYS,
        instanceType: {
          name: '',
          tenant: 'shared',
        },
      },
    });
  });

  it.each([
    ['default (no project)', ''],
    ['top-level project', 'my-project'],
    ['nested project path', 'parent.child'],
  ])('passes the selected %s through to metadata.project', (_label, project) => {
    expect(buildBareMetalInstanceCreatePayload(buildValues(project), catalogItem).metadata).toEqual({
      name: 'my-bmi',
      project,
    });
  });
});
