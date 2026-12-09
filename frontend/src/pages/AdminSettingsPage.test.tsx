import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CurrencyContext } from '../prefs/CurrencyContext';
import { ApiError } from '../sdk';
import { settings } from '../test/fixtures';
import { fakeSdk, renderWithProviders, users } from '../test/utils';
import { AdminSettingsPage } from './AdminSettingsPage';

function setup() {
  const sdk = fakeSdk();
  vi.mocked(sdk.settings.get).mockResolvedValue(settings);
  const reloadSettings = vi.fn();
  // The page tells the header's currency picker to reload after a save.
  const ui = (
    <CurrencyContext.Provider value={{ currency: 'USD', setCurrency: vi.fn(), settings: null, reloadSettings }}>
      <AdminSettingsPage />
    </CurrencyContext.Provider>
  );
  return { ...renderWithProviders(ui, { user: users.admin, sdk }), reloadSettings };
}

/**
 * The form is filled from the loaded settings in a useEffect, one render AFTER the data arrives.
 * Wait for that render, not just for the data, or a slow CI runner sees empty checkboxes.
 */
async function formReady() {
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'USD' })).toBeChecked());
}

describe('/admin/settings', () => {
  it('shows what the pricing chain can quote and what is offered now', async () => {
    setup();
    expect(await screen.findByText('Last change by admin, Dec 1, 2029')).toBeInTheDocument();
    await formReady();
    expect(screen.getByRole('checkbox', { name: 'USD' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'ILS' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'EUR' })).not.toBeChecked();
    expect(screen.getByLabelText('Default currency')).toHaveValue('USD');
    expect(screen.getByLabelText('Region (e.g. IL)')).toHaveValue('IL');
  });

  it('saves the edited settings, confirms, and reloads the currency picker', async () => {
    const { sdk, reloadSettings } = setup();
    vi.mocked(sdk.settings.update).mockImplementation(async (body) => ({ ...settings, ...body }));

    await formReady();
    await userEvent.click(screen.getByRole('checkbox', { name: 'EUR' }));
    await userEvent.selectOptions(screen.getByLabelText('Default currency'), 'EUR');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Settings saved.')).toBeInTheDocument();
    expect(sdk.settings.update).toHaveBeenCalledWith({
      defaultCurrency: 'EUR',
      supportedCurrencies: ['USD', 'ILS', 'EUR'],
      regionCurrencies: { IL: 'ILS' },
    });
    expect(reloadSettings).toHaveBeenCalled();
  });

  it('blocks saving while a region code is not 2 letters', async () => {
    const { sdk } = setup();
    await formReady();
    await userEvent.click(screen.getByRole('button', { name: 'Add region' }));

    expect(screen.getByText('Use a 2-letter region code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    const inputs = screen.getAllByLabelText('Region (e.g. IL)');
    await userEvent.type(inputs[1], 'us');
    expect(inputs[1]).toHaveValue('US');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(sdk.settings.update).toHaveBeenCalledWith(expect.objectContaining({ regionCurrencies: { IL: 'ILS', US: 'USD' } })),
    );
  });

  it('removes a region mapping', async () => {
    const { sdk } = setup();
    await formReady();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(sdk.settings.update).toHaveBeenCalledWith(expect.objectContaining({ regionCurrencies: {} })));
  });

  it('cannot save with no currency offered', async () => {
    setup();
    await formReady();
    await userEvent.click(screen.getByRole('checkbox', { name: 'USD' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'ILS' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it("shows the backend's validation message (400)", async () => {
    const { sdk } = setup();
    vi.mocked(sdk.settings.update).mockRejectedValue(
      new ApiError(400, 'Validation failed', ['defaultCurrency must be one of the supported currencies'], 'SETTINGS-1'),
    );
    await formReady();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('defaultCurrency must be one of the supported currencies')).toBeInTheDocument();
    expect(screen.queryByText('Settings saved.')).not.toBeInTheDocument();
  });
});
