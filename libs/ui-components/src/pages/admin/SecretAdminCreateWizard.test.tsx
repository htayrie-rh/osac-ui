import { useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { create } from '@bufbuild/protobuf';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  SecretSchema as PrivateSecretSchema,
  Secrets as PrivateSecrets,
} from '@osac/types/private';
import { useApiFetch } from '@osac/ui-components/api/api-context';

import { SecretAdminCreateWizard } from './SecretAdminCreateWizard';
import { SecretAdminDetailsPage } from './SecretAdminDetailsPage';
import { renderWithProviders } from '../../test-utils/TestProviders';

const makeSecret = () =>
  create(PrivateSecretSchema, {
    id: 'secret-a',
    metadata: {
      name: 'database-credentials',
      tenant: 'tenant-a',
      project: 'system',
      description: 'Original description',
      version: 7,
    },
    data: { token: new TextEncoder().encode('original-token') },
  });

const CurrentLocation = () => {
  const { pathname, search } = useLocation();
  return <output aria-label="Current location">{`${pathname}${search}`}</output>;
};

const VersionBump = () => {
  const client = useApiFetch(PrivateSecrets);
  const [isBumped, setIsBumped] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          await client.update({
            object: { id: 'secret-a', metadata: { description: 'Concurrent description' } },
            updateMask: { paths: ['metadata.description'] },
          });
          setIsBumped(true);
        }}
      >
        Bump latest Secret version
      </button>
      {isBumped && <span>Concurrent version saved</span>}
    </>
  );
};

const AdminRoutes = ({ includeVersionBump = false }: { includeVersionBump?: boolean }) => (
  <>
    {includeVersionBump && <VersionBump />}
    <Routes>
      <Route path="/admin/secrets/create" element={<SecretAdminCreateWizard />} />
      <Route path="/admin/secrets/:id/edit" element={<SecretAdminCreateWizard />} />
      <Route path="/admin/secrets/:id" element={<SecretAdminDetailsPage />} />
      <Route path="/admin/secrets" element={<p>Secret list</p>} />
    </Routes>
    <CurrentLocation />
  </>
);

describe('SecretAdminCreateWizard', () => {
  it('creates a Secret in the selected tenant system project', async () => {
    const { user } = renderWithProviders(<AdminRoutes />, {
      routerEntries: ['/admin/secrets/create?owner=tenant-a'],
    });

    expect(screen.getByRole('textbox', { name: 'Tenant' })).toHaveValue('tenant-a');
    expect(screen.getByRole('textbox', { name: 'Project' })).toHaveValue('system');
    expect(screen.getByRole('textbox', { name: 'Project' })).toBeDisabled();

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
    expect(screen.queryByText('secret-token')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current location')).toHaveTextContent(
      '/admin/secrets/new-private-secret-1?owner=tenant-a',
    );
  });

  it('requires an owner before showing the create form', () => {
    renderWithProviders(<SecretAdminCreateWizard />, {
      routerEntries: ['/admin/secrets/create'],
    });

    expect(screen.getByText('Select a tenant before creating a Secret.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument();
  });

  it('preserves the edit draft through a version conflict until an explicit refresh', async () => {
    const { user } = renderWithProviders(<AdminRoutes includeVersionBump />, {
      routerEntries: ['/admin/secrets/secret-a/edit?owner=tenant-a'],
      apiFixtures: { privateSecrets: [makeSecret()] },
    });

    const description = await screen.findByRole('textbox', { name: 'Description' });
    await user.clear(description);
    await user.type(description, 'Unsaved admin draft');
    await user.click(screen.getByRole('button', { name: 'Bump latest Secret version' }));
    expect(await screen.findByText('Concurrent version saved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(
      await screen.findByRole('button', { name: 'Refresh latest version' }),
    ).toBeInTheDocument();
    expect(screen.getByText('This Secret changed since you opened it.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    const draftDescription = await screen.findByRole('textbox', { name: 'Description' });
    expect(draftDescription).toHaveValue('Unsaved admin draft');
    expect(screen.getByRole('button', { name: 'Refresh latest version' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Refresh latest version' }));
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Refresh latest version' }),
      ).not.toBeInTheDocument();
    });
    expect(draftDescription).toHaveValue('Unsaved admin draft');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(await screen.findByText('Unsaved admin draft')).toBeInTheDocument();
    expect(screen.getByLabelText('Current location')).toHaveTextContent(
      '/admin/secrets/secret-a?owner=tenant-a',
    );
  });
});
