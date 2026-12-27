import { create } from '@bufbuild/protobuf';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SecretSchema as PublicSecretSchema } from '@osac/types';
import { SecretSchema as PrivateSecretSchema } from '@osac/types/private';

import SecretListPage from './SecretListPage';
import { SessionProvider } from '../../hooks/use-session';
import { renderWithProviders } from '../../test-utils/TestProviders';

const publicSecret = create(PublicSecretSchema, {
  id: 'public-secret-id',
  metadata: { name: 'tenant-secret', project: 'tenant-project' },
  data: { username: new TextEncoder().encode('public-value') },
});

const protectedSecret = create(PrivateSecretSchema, {
  id: 'protected-secret-id',
  metadata: { name: 'protected-system-secret', tenant: 'tenant-a', project: 'system' },
  data: { token: new TextEncoder().encode('protected-value') },
});

describe('SecretListPage', () => {
  it('lists public Secrets without exposing protected Secrets', async () => {
    renderWithProviders(
      <SessionProvider role="tenant-admin" username="tenant-user" tenantId="tenant-a">
        <SecretListPage />
      </SessionProvider>,
      {
        routerEntries: ['/secrets'],
        apiFixtures: { secrets: [publicSecret], privateSecrets: [protectedSecret] },
      },
    );

    expect(await screen.findByRole('link', { name: 'tenant-secret' })).toHaveAttribute(
      'href',
      '/secrets/public-secret-id',
    );
    expect(screen.queryByText('protected-system-secret')).not.toBeInTheDocument();
    expect(screen.queryByText('protected-secret-id')).not.toBeInTheDocument();
    expect(screen.queryByText('system')).not.toBeInTheDocument();
    expect(screen.queryByText('protected-value')).not.toBeInTheDocument();
  });
});
