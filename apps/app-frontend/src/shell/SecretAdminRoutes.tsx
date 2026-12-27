import { Route, Routes } from 'react-router-dom';

import SecretAdminCreateWizard from '@osac/ui-components/pages/admin/SecretAdminCreateWizard';
import SecretAdminDetailsPage from '@osac/ui-components/pages/admin/SecretAdminDetailsPage';
import SecretAdminListPage from '@osac/ui-components/pages/admin/SecretAdminListPage';

export const SecretAdminRoutes = () => (
  <Routes>
    <Route index element={<SecretAdminListPage />} />
    <Route path="create" element={<SecretAdminCreateWizard />} />
    <Route path=":id" element={<SecretAdminDetailsPage />} />
    <Route path=":id/edit" element={<SecretAdminCreateWizard />} />
  </Routes>
);
