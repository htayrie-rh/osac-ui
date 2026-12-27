import { Route, Routes, useLocation } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SecretSchema as PrivateSecretSchema, TenantSchema } from '@osac/types/private';
import { SessionProvider } from '@osac/ui-components/hooks/use-session';
import { renderWithProviders } from '@osac/ui-components/test-utils/TestProviders';

import { SecretAdminRoutes } from './SecretAdminRoutes';

const makeTenant = () => create(TenantSchema, { id: 'tenant-a', metadata: { name: 'Tenant A' } });

const makeSecret = () =>
  create(PrivateSecretSchema, {
    id: 'secret-a',
    metadata: {
      name: 'database-credentials',
      tenant: 'tenant-a',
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

const AdminRoutes = () => (
  <SessionProvider role="admin" username="provider-admin" tenantId="tenant-a">
    <>
      <Routes>
        <Route path="/admin/secrets/*" element={<SecretAdminRoutes />} />
      </Routes>
      <CurrentLocation />
    </>
  </SessionProvider>
);

const renderRoutes = (initialEntry: string, apiFixtures = {}) =>
  renderWithProviders(<AdminRoutes />, {
    routerEntries: [initialEntry],
    apiFixtures,
  });

describe('SecretAdminRoutes', () => {
  it('renders the list page on the index route', async () => {
    renderRoutes('/admin/secrets', { tenants: [makeTenant()] });

    expect(await screen.findByText('Select a tenant', { selector: 'p' })).toBeInTheDocument();
  });

  it('renders the create page on the create route', async () => {
    renderRoutes('/admin/secrets/create?owner=tenant-a', { tenants: [makeTenant()] });

    expect(await screen.findByRole('textbox', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Project' })).toHaveValue('system');
  });

  it('renders the detail page on the id route', async () => {
    renderRoutes('/admin/secrets/secret-a?owner=tenant-a', {
      privateSecrets: [makeSecret()],
    });

    expect(
      await screen.findByRole('heading', { name: 'database-credentials' }),
    ).toBeInTheDocument();
  });

  it('renders the edit page on the id edit route', async () => {
    renderRoutes('/admin/secrets/secret-a/edit?owner=tenant-a', {
      privateSecrets: [makeSecret()],
    });

    expect(await screen.findByRole('textbox', { name: 'Description' })).toBeInTheDocument();
  });

  it('supports the owner scoped Secret lifecycle through the admin routes', async () => {
    const { user } = renderRoutes('/admin/secrets', { tenants: [makeTenant()] });

    await user.click(screen.getByRole('button', { name: 'Tenant' }));
    await user.click(screen.getByRole('option', { name: 'Tenant A' }));
    expect(
      await screen.findByText('No secrets yet. Create one to get started.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Project' })).toHaveValue('system');

    await user.click(screen.getByRole('link', { name: 'Create secret' }));
    expect(screen.getByRole('textbox', { name: 'Tenant' })).toHaveValue('tenant-a');
    expect(screen.getByRole('textbox', { name: 'Project' })).toHaveValue('system');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'database-credentials');
    await user.type(screen.getByRole('textbox', { name: 'Key' }), 'token');
    await user.type(screen.getByRole('textbox', { name: 'Value' }), 'secret-token');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(
      await screen.findByRole('heading', { name: 'database-credentials' }),
    ).toBeInTheDocument();
    expect(screen.getByText('tenant-a')).toBeInTheDocument();
    expect(screen.getByText('system')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Secret value for token' })).toHaveValue('********');
    expect(screen.queryByText('secret-token')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current location')).toHaveTextContent(
      '/admin/secrets/new-private-secret-1?owner=tenant-a',
    );

    await user.click(screen.getByRole('link', { name: 'Secrets' }));
    const search = screen.getByRole('textbox', { name: 'Search secrets' });
    await user.type(search, 'database');
    await waitFor(() => {
      expect(screen.getByLabelText('Current location')).toHaveTextContent('database');
    });
    const secretLink = await screen.findByRole('link', { name: 'database-credentials' });
    await user.click(secretLink);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const description = await screen.findByRole('textbox', { name: 'Description' });
    await user.type(description, 'Edited in provider workflow');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(
      await screen.findByRole('heading', { name: 'database-credentials' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Edited in provider workflow')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[deleteButtons.length - 1]);
    expect(
      await screen.findByText('No secrets yet. Create one to get started.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'database-credentials' })).not.toBeInTheDocument();
  });
});
