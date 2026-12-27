import { Route, Routes, useLocation } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SecretSchema as PrivateSecretSchema } from '@osac/types/private';

import { SecretAdminDetailsPage } from './SecretAdminDetailsPage';
import type { MockApiFixtures } from '../../test-utils/createMockConnectTransport';
import { renderWithProviders } from '../../test-utils/TestProviders';

const makeSecret = (tenant = 'tenant-a') =>
  create(PrivateSecretSchema, {
    id: 'secret-a',
    metadata: {
      name: 'database-credentials',
      tenant,
      project: 'system',
      description: 'Production database credentials',
      version: 3,
    },
    data: { token: new TextEncoder().encode('sensitive-token') },
  });

const CurrentLocation = () => {
  const { pathname, search } = useLocation();
  return <output aria-label="Current location">{`${pathname}${search}`}</output>;
};

const SecretListRoute = () => {
  const { search } = useLocation();
  return <p>Secret list page at {search}</p>;
};

const AdminRoutes = () => (
  <>
    <Routes>
      <Route path="/admin/secrets/:id" element={<SecretAdminDetailsPage />} />
      <Route path="/admin/secrets/:id/edit" element={<p>Edit Secret page</p>} />
      <Route path="/admin/secrets" element={<SecretListRoute />} />
    </Routes>
    <CurrentLocation />
  </>
);

const renderDetails = (path: string, apiFixtures?: MockApiFixtures) =>
  renderWithProviders(<AdminRoutes />, {
    routerEntries: [path],
    apiFixtures: apiFixtures ?? { privateSecrets: [makeSecret()] },
  });

describe('SecretAdminDetailsPage', () => {
  it('shows private Secret metadata with values masked and keeps owner on edit', async () => {
    const { user } = renderDetails('/admin/secrets/secret-a?owner=tenant-a');

    expect(
      await screen.findByRole('heading', { name: 'database-credentials' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Production database credentials')).toBeInTheDocument();
    expect(screen.getByText('tenant-a')).toBeInTheDocument();
    expect(screen.getByText('system')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Secret value for token' })).toHaveValue('********');
    expect(screen.queryByText('sensitive-token')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(screen.getByText('Edit Secret page')).toBeInTheDocument();
    expect(screen.getByLabelText('Current location')).toHaveTextContent(
      '/admin/secrets/secret-a/edit?owner=tenant-a',
    );
  });

  it('returns to the selected tenant list after delete succeeds', async () => {
    const { user } = renderDetails('/admin/secrets/secret-a?owner=tenant-a');

    await screen.findByRole('heading', { name: 'database-credentials' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[deleteButtons.length - 1]);

    expect(await screen.findByText('Secret list page at ?owner=tenant-a')).toBeInTheDocument();
    expect(screen.getByLabelText('Current location')).toHaveTextContent(
      '/admin/secrets?owner=tenant-a',
    );
  });

  it('does not show a Secret outside the selected owner scope', async () => {
    renderDetails('/admin/secrets/secret-a?owner=tenant-a', {
      privateSecrets: [makeSecret('tenant-b')],
    });

    await screen.findByText('Secret not found');

    expect(screen.queryByRole('heading', { name: 'database-credentials' })).not.toBeInTheDocument();
    expect(screen.queryByText('sensitive-token')).not.toBeInTheDocument();
  });

  it('asks for an owner before loading a Secret', () => {
    renderDetails('/admin/secrets/secret-a');

    expect(screen.getByText('Select a tenant to view this Secret.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'database-credentials' })).not.toBeInTheDocument();
  });
});
