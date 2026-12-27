import { Route, Routes } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SecretSchema as PrivateSecretSchema } from '@osac/types/private';

import SecretDetailsPage from './SecretDetailsPage';
import { renderWithProviders } from '../../../test-utils/TestProviders';

const PublicSecretRoutes = () => (
  <Routes>
    <Route path="/secrets/:id" element={<SecretDetailsPage />} />
  </Routes>
);

describe('SecretDetailsPage', () => {
  it('shows the unavailable state for a protected Secret ID on the public route', async () => {
    renderWithProviders(<PublicSecretRoutes />, {
      routerEntries: ['/secrets/protected-secret-id'],
      apiFixtures: {
        privateSecrets: [
          create(PrivateSecretSchema, {
            id: 'protected-secret-id',
            metadata: { name: 'protected-system-secret', tenant: 'tenant-a', project: 'system' },
            data: { token: new TextEncoder().encode('protected-value') },
          }),
        ],
      },
    });

    expect(await screen.findByRole('heading', { name: 'Resource not found' })).toBeInTheDocument();
    expect(screen.queryByText('protected-system-secret')).not.toBeInTheDocument();
    expect(screen.queryByText('protected-secret-id')).not.toBeInTheDocument();
    expect(screen.queryByText('system')).not.toBeInTheDocument();
    expect(screen.queryByText('protected-value')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /protected/i })).not.toBeInTheDocument();
  });
});
