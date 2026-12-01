import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';
import { STORAGE_KEY } from '../state/storage';

// Decides on the repair on screen; the app then moves to the next undecided repair, then to the summary.
async function decide(user: ReturnType<typeof userEvent.setup>, choice: 'approve' | 'decline') {
  if (choice === 'approve') {
    await user.click(screen.getByRole('button', { name: /^Approve repair/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Approve · / }));
  } else {
    await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Decline (repair|anyway)$/ }));
  }
}

test('declining a Needs attention repair warns about the risk of waiting', async () => {
  const user = userEvent.setup();
  renderApp('/review/brake-pads');
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.getByText('This repair needs attention')).toBeVisible();
  expect(sheet.getByText(/rotor may need replacing/)).toBeVisible();
  expect(sheet.getByRole('button', { name: 'Decline anyway' })).toBeVisible();
  expect(sheet.getByRole('button', { name: 'Go back' })).toBeVisible();
});

test('declining a Plan soon repair keeps the plain confirmation', async () => {
  const user = userEvent.setup();
  renderApp('/review/tire-tread');
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.queryByText('This repair needs attention')).not.toBeInTheDocument();
  expect(sheet.getByRole('button', { name: 'Decline repair' })).toBeVisible();
});

test('My car reminds the customer to confirm once every repair has a choice, and confirms from there', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ decisions: { 'brake-pads': 'approved', 'tire-tread': 'declined' }, messages: [], seen: [] }));
  const user = userEvent.setup();
  renderApp('/');
  const reminder = within(screen.getByRole('region', { name: 'Choices not sent' }));
  expect(reminder.getByText('You haven’t sent your choices yet')).toBeVisible();
  expect(reminder.getByText(/1 approved, 1 declined · \$260\.00/)).toBeVisible();
  expect(screen.getByText('Ready to confirm your choices')).toBeVisible();
  await user.click(reminder.getByRole('button', { name: 'Confirm decisions' }));
  expect(screen.getByRole('heading', { name: 'Repair approved' })).toBeVisible();
});

test('no reminder while a repair still needs a choice', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ decisions: { 'brake-pads': 'approved' }, messages: [], seen: [] }));
  renderApp('/');
  expect(screen.queryByRole('region', { name: 'Choices not sent' })).not.toBeInTheDocument();
  expect(screen.getByText('Waiting for your review')).toBeVisible();
});

test('confirmed decisions can be changed: they reopen, the advisor gets a message, and confirming again records the new choice', async () => {
  const user = userEvent.setup();
  renderApp('/review/brake-pads');
  await decide(user, 'approve');
  await decide(user, 'approve');
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  expect(screen.getByRole('heading', { name: 'Repair approved' })).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Change decisions' }));
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.getByText(/holds the approved work until you confirm again/)).toBeVisible();
  await user.click(sheet.getByRole('button', { name: 'Change decisions' }));

  // back on the review list, choices editable again
  expect(screen.getByRole('heading', { name: 'Review repairs' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Change decision for Rear tire tread' }));
  const tire = screen.getByRole('heading', { name: 'Rear tire tread' }).closest('article')!;
  await user.click(within(tire as HTMLElement).getByRole('link', { name: 'Review & decide' }));
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Decline repair' }));
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  expect(screen.getByRole('heading', { name: 'Repair approved' })).toBeVisible();
  expect(screen.getByTestId('approved-total')).toHaveTextContent('$260.00');
});

test('the advisor sees the change request in Priya’s chat', async () => {
  const user = userEvent.setup();
  renderApp('/review/brake-pads');
  await decide(user, 'approve');
  await decide(user, 'decline');
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  await user.click(screen.getByRole('button', { name: 'Change decisions' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Change decisions' }));
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
  const chat = saved.chats['RO-1048'];
  expect(chat.at(-1)).toMatchObject({ from: 'customer', read: false, text: expect.stringMatching(/hold the approved work/) });
  expect(saved.workflow.visits['RO-1048'].status).toBe('waiting');
});
