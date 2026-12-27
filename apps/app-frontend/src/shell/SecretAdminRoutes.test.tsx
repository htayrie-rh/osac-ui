import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@osac/ui-components/pages/admin/SecretAdminListPage', () => ({
  default: () => <h1>Admin Secret list</h1>,
}));

vi.mock('@osac/ui-components/pages/admin/SecretAdminCreateWizard', () => ({
  default: () => <h1>Admin Secret form</h1>,
}));

vi.mock('@osac/ui-components/pages/admin/SecretAdminDetailsPage', () => ({
  default: () => <h1>Admin Secret details</h1>,
}));

import { SecretAdminRoutes } from './SecretAdminRoutes';

const renderRoutes = (initialEntry: string) => (
  <MemoryRouter initialEntries={[initialEntry]}>
    <Routes>
      <Route path="/admin/secrets/*" element={<SecretAdminRoutes />} />
    </Routes>
  </MemoryRouter>
);

describe('SecretAdminRoutes', () => {
  it('renders the list page on the index route', () => {
    render(renderRoutes('/admin/secrets'));

    expect(screen.getByRole('heading', { name: 'Admin Secret list' })).toBeInTheDocument();
  });

  it('renders the create page on the create route', () => {
    render(renderRoutes('/admin/secrets/create?owner=tenant-a'));

    expect(screen.getByRole('heading', { name: 'Admin Secret form' })).toBeInTheDocument();
  });

  it('renders the detail page on the id route', () => {
    render(renderRoutes('/admin/secrets/secret-a?owner=tenant-a'));

    expect(screen.getByRole('heading', { name: 'Admin Secret details' })).toBeInTheDocument();
  });

  it('renders the edit page on the id edit route', () => {
    render(renderRoutes('/admin/secrets/secret-a/edit?owner=tenant-a'));

    expect(screen.getByRole('heading', { name: 'Admin Secret form' })).toBeInTheDocument();
  });
});
