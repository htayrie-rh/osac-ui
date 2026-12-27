import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import SecretDataDisplay from './SecretDataDisplay';
import { renderWithProviders } from '../../../test-utils/TestProviders';

describe('SecretDataDisplay', () => {
  it('masks text and file values until the admin reveals them', async () => {
    const { user } = renderWithProviders(
      <SecretDataDisplay
        entries={[
          { key: 'username', valueType: 'text', value: 'sensitive-user' },
          {
            key: 'certificate',
            valueType: 'file',
            value: new TextEncoder().encode('sensitive-file-content'),
          },
        ]}
      />,
    );

    expect(screen.getByRole('textbox', { name: 'Secret value for username' })).toHaveValue(
      '********',
    );
    expect(screen.getByRole('textbox', { name: 'Secret value for certificate' })).toHaveValue(
      '********',
    );
    expect(screen.queryByDisplayValue('sensitive-user')).not.toBeInTheDocument();
    expect(screen.queryByText('sensitive-file-content')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reveal values' }));

    expect(screen.getByRole('textbox', { name: 'Secret value for username' })).toHaveValue(
      'sensitive-user',
    );
    expect(screen.getByRole('button', { name: 'Download value' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide values' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide values' }));

    expect(screen.getByRole('textbox', { name: 'Secret value for username' })).toHaveValue(
      '********',
    );
    expect(screen.getByRole('textbox', { name: 'Secret value for certificate' })).toHaveValue(
      '********',
    );
  });
});
