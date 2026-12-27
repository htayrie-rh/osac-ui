import { create } from '@bufbuild/protobuf';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { type SecretLocalReference, SecretLocalReferenceSchema } from '@osac/types';

import SecretReferenceStatus from './SecretReferenceStatus';
import { renderWithProviders } from '../../test-utils/TestProviders';

const renderStatus = (reference?: SecretLocalReference) =>
  renderWithProviders(<SecretReferenceStatus reference={reference} />);

describe('SecretReferenceStatus', () => {
  it('shows Configured for a present reference with empty identifying fields', () => {
    renderStatus(create(SecretLocalReferenceSchema));

    expect(screen.getByText('Configured')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('does not show Configured when the reference is absent', () => {
    renderStatus();

    expect(screen.queryByText('Configured')).not.toBeInTheDocument();
  });

  it('does not show Configured when an identifier remains', () => {
    renderStatus(create(SecretLocalReferenceSchema, { id: 'secret-id' }));

    expect(screen.queryByText('Configured')).not.toBeInTheDocument();
  });

  it('does not show Configured when a name remains', () => {
    renderStatus(create(SecretLocalReferenceSchema, { name: 'database-secret' }));

    expect(screen.queryByText('Configured')).not.toBeInTheDocument();
  });
});
