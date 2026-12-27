import { create } from '@bufbuild/protobuf';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  SecretSchema as PrivateSecretSchema,
  type SecretsListRequest as PrivateSecretsListRequest,
  type SecretsListResponse as PrivateSecretsListResponse,
  SecretsListResponseSchema as PrivateSecretsListResponseSchema,
  TenantSchema,
} from '@osac/types/private';

import { SecretAdminListPage } from './SecretAdminListPage';
import type {
  MockApiFixtures,
  MockTransportOverrides,
} from '../../test-utils/createMockConnectTransport';
import { renderWithProviders } from '../../test-utils/TestProviders';

const makeTenant = (id: string, name: string) => create(TenantSchema, { id, metadata: { name } });

const makeSecret = (id: string, name: string, tenant: string) =>
  create(PrivateSecretSchema, {
    id,
    metadata: { name, tenant, project: 'system', description: `${name} description` },
    data: { token: new TextEncoder().encode('sensitive-value') },
  });

const defaultFixtures: MockApiFixtures = {
  tenants: [makeTenant('tenant-a', 'Tenant A'), makeTenant('tenant-b', 'Tenant B')],
  privateSecrets: [
    makeSecret('secret-a', 'alpha-secret', 'tenant-a'),
    makeSecret('secret-b', 'beta-secret', 'tenant-b'),
  ],
};

const renderPage = (
  options: {
    routerEntries?: string[];
    apiFixtures?: MockApiFixtures;
    transportOverrides?: MockTransportOverrides;
  } = {},
) =>
  renderWithProviders(<SecretAdminListPage />, {
    routerEntries: options.routerEntries ?? ['/admin/secrets'],
    apiFixtures: { ...defaultFixtures, ...options.apiFixtures },
    transportOverrides: options.transportOverrides,
  });

describe('SecretAdminListPage', () => {
  it('scopes the private list to the selected tenant and system project', async () => {
    let listFilter: string | undefined;
    const secret = makeSecret('secret-a', 'alpha-secret', 'tenant-a');
    renderPage({
      routerEntries: ['/admin/secrets?owner=tenant-a'],
      transportOverrides: {
        onPrivateSecretList: (req) => {
          listFilter = req.filter;
          return create(PrivateSecretsListResponseSchema, {
            items: [secret],
            size: 1,
            total: 1,
          });
        },
      },
    });

    expect(await screen.findByRole('link', { name: 'alpha-secret' })).toHaveAttribute(
      'href',
      '/admin/secrets/secret-a?owner=tenant-a',
    );
    await waitFor(() => {
      expect(listFilter).toBe(
        'this.metadata.tenant == "tenant-a" && this.metadata.project == "system"',
      );
    });
    expect(screen.getByRole('link', { name: 'Create secret' })).toHaveAttribute(
      'href',
      '/admin/secrets/create?owner=tenant-a',
    );
    expect(screen.getAllByText('system').length).toBeGreaterThan(0);
    expect(screen.queryByText('sensitive-value')).not.toBeInTheDocument();
  });

  it('keeps the owner in the URL and adds the name search to the server filter', async () => {
    let listFilter: string | undefined;
    const { user } = renderPage({
      transportOverrides: {
        onPrivateSecretList: (req) => {
          listFilter = req.filter;
          return create(PrivateSecretsListResponseSchema, { items: [], size: 0, total: 0 });
        },
      },
    });

    await waitFor(() => expect(screen.getByRole('button', { name: 'Tenant' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Tenant' }));
    await user.click(screen.getByRole('option', { name: 'Tenant B' }));

    await waitFor(() => {
      expect(listFilter).toBe(
        'this.metadata.tenant == "tenant-b" && this.metadata.project == "system"',
      );
    });
    expect(screen.getByRole('link', { name: 'Create secret' })).toHaveAttribute(
      'href',
      '/admin/secrets/create?owner=tenant-b',
    );

    await user.type(screen.getByRole('textbox', { name: 'Search secrets' }), 'prod');

    await waitFor(() => {
      expect(listFilter).toBe(
        'this.metadata.tenant == "tenant-b" && this.metadata.project == "system" && this.metadata.name.contains("prod")',
      );
    });
  });

  it('does not query or offer creation until a tenant owner is selected', () => {
    const onPrivateSecretList = vi.fn(() =>
      create(PrivateSecretsListResponseSchema, { items: [], size: 0, total: 0 }),
    );
    renderPage({ transportOverrides: { onPrivateSecretList } });

    expect(screen.getByRole('button', { name: 'Tenant' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create secret' })).not.toBeInTheDocument();
    expect(onPrivateSecretList).not.toHaveBeenCalled();
  });

  it('hides the previous tenant list while the newly selected tenant loads', async () => {
    let resolveTenantB: ((response: PrivateSecretsListResponse) => void) | undefined;
    const secret = makeSecret('secret-a', 'alpha-secret', 'tenant-a');
    const onPrivateSecretList = vi.fn((req: PrivateSecretsListRequest) => {
      if (req.filter?.includes('tenant-a')) {
        return create(PrivateSecretsListResponseSchema, {
          items: [secret],
          size: 1,
          total: 1,
        });
      }
      return new Promise<PrivateSecretsListResponse>((resolve) => {
        resolveTenantB = resolve;
      });
    });
    const { user } = renderPage({
      routerEntries: ['/admin/secrets?owner=tenant-a'],
      transportOverrides: { onPrivateSecretList },
    });

    expect(await screen.findByRole('link', { name: 'alpha-secret' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tenant' }));
    await user.click(screen.getByRole('option', { name: 'Tenant B' }));

    await waitFor(() => expect(onPrivateSecretList).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('link', { name: 'alpha-secret' })).not.toBeInTheDocument();
    resolveTenantB?.(create(PrivateSecretsListResponseSchema, { items: [], size: 0, total: 0 }));
    expect(
      await screen.findByText('No secrets yet. Create one to get started.'),
    ).toBeInTheDocument();
  });
});
