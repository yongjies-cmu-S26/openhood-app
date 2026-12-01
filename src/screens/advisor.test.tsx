import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';

test('the advisor dashboard groups visits by status and sorts each lane by longest wait', () => {
  renderApp('/advisor');
  const lane = screen.getByRole('region', { name: 'Waiting for approval' });
  expect(within(lane).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
    .toEqual(['Elena Rodriguez', 'David Kim', 'Sarah Miller']);
  const visit = within(lane).getByRole('heading', { name: 'Elena Rodriguez' }).closest('article')!;
  expect(within(visit).getByText('2019 Subaru Outback')).toBeVisible();
  expect(within(visit).getByText('Bay 01')).toBeVisible();
  expect(within(visit).getByText(/Long wait ·/)).toHaveClass('oh-wait--late');
  expect(within(visit).getByText('Front control arm')).toBeVisible();
  expect(within(visit).getByText('$480.00')).toBeVisible();
  expect(within(visit).getByText('Needs attention')).toBeVisible();
  const pickupLane = within(screen.getByRole('region', { name: 'Ready for pickup' }));
  expect(pickupLane.getByText('Completed')).toBeVisible();
  expect(pickupLane.getByText('Original urgency · Needs attention')).toBeVisible();
  expect(pickupLane.queryByText('Needs attention')).not.toBeInTheDocument();
});

test('sending an inspection update records delivery and moves the visit after reload', async () => {
  const user = userEvent.setup();
  const app = renderApp('/advisor');
  await user.click(screen.getByRole('link', { name: 'Review update for Marcus Chen' }));
  expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('RO-1051')).toHaveAttribute('aria-current', 'page');
  expect(screen.getByText('Alex · Service advisor')).toBeVisible();
  expect(screen.getByText('Preferred channel · Email')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Send update to Marcus' }));
  expect(screen.getByRole('heading', { name: 'Customer update sent' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Email update delivered' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Next action' })).toBeVisible();
  expect(screen.getByText(/Sent at/)).toBeVisible();
  expect(screen.getByText('Approval status · Waiting for approval')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Send update to Marcus' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Open Marcus’s estimate' }));
  expect(screen.getByRole('heading', { name: 'Repair estimate' })).toBeVisible();
  expect(screen.getByText(/Marcus Chen · 2020 Toyota RAV4/)).toBeVisible();
  expect(screen.getByText('$240.00')).toBeVisible();

  app.unmount();
  renderApp('/advisor');
  expect(within(screen.getByRole('region', { name: 'Waiting for approval' })).getByText('Marcus Chen')).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Needs update' })).queryByText('Marcus Chen')).not.toBeInTheDocument();
});

test('confirmed customer decisions move the visit and create a persistent advisor notification', async () => {
  const user = userEvent.setup();
  const app = renderApp('/advisor/RO-1048');
  await user.click(screen.getByRole('button', { name: 'Send update to Priya' }));
  expect(screen.getByRole('heading', { name: 'SMS update delivered' })).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'Open Priya’s estimate' }));
  const brakes = screen.getByRole('heading', { name: 'Front brake pads' }).closest('article')!;
  await user.click(within(brakes).getByRole('link', { name: 'Review & decide' }));
  await user.click(screen.getByRole('button', { name: 'Approve repair · $260.00' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve · $260.00' }));
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Decline (repair|anyway)$/ }));
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  expect(screen.getByText(/Confirmed ·/)).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'My car' }));
  await user.click(screen.getByRole('link', { name: 'Advisor workspace' }));
  const repairLane = within(screen.getByRole('region', { name: 'Approved – in repair' }));
  expect(repairLane.getByText('Priya Shah')).toBeVisible();
  const priyaCard = within(repairLane.getByRole('heading', { name: 'Priya Shah' }).closest('article')!);
  expect(priyaCard.getByText('Approved')).toBeVisible();
  expect(priyaCard.getByText('Declined')).toBeVisible();
  expect(priyaCard.getByText(/\$260\.00 approved · confirmed/)).toBeVisible();
  const toastText = 'Priya Shah approved front brake pads · $260.00';
  expect(screen.getByText(toastText)).toBeVisible();
  app.unmount();

  const reopened = renderApp('/advisor');
  expect(screen.queryByText(toastText)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Notifications (3 unread)' }));
  const notifications = within(screen.getByRole('region', { name: 'Advisor notifications' }));
  expect(notifications.getByText(/Approved \$260\.00/)).toBeVisible();
  expect(notifications.getByText('Approved repairs · Front brake pads')).toBeVisible();
  expect(notifications.getByText('Declined repairs · Rear tire tread')).toBeVisible();
  await user.click(notifications.getByRole('button', { name: 'Mark all as read' }));
  expect(screen.queryByRole('region', { name: 'Advisor notifications' })).not.toBeInTheDocument();
  const bell = screen.getByRole('button', { name: 'Notifications (0 unread)' });
  expect(bell).toHaveAttribute('aria-expanded', 'false');
  expect(bell).toHaveFocus();

  reopened.unmount();
  renderApp('/advisor');
  await user.click(screen.getByRole('button', { name: 'Notifications (0 unread)' }));
  expect(screen.getByText(/Approved \$260\.00/)).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'View visit for Priya Shah' }));
  const decided = within(screen.getByRole('region', { name: 'Customer decisions' }));
  expect(decided.getByText(/Priya Shah confirmed at/)).toBeVisible();
  expect(decided.getByText('Approved repairs · Front brake pads')).toBeVisible();
  expect(decided.getByText('Declined repairs · Rear tire tread')).toBeVisible();
  expect(decided.getByText('$260.00')).toBeVisible();
  const summary = within(screen.getByRole('region', { name: 'Inspection summary' }));
  expect(summary.getByText('Approved')).toBeVisible();
  expect(summary.getByText('Declined')).toBeVisible();
});

test('a waiting visit with no approved repairs returns to needs update', async () => {
  const user = userEvent.setup();
  renderApp('/advisor/RO-1048');
  await user.click(screen.getByRole('button', { name: 'Send update to Priya' }));
  await user.click(screen.getByRole('link', { name: 'Open Priya’s estimate' }));
  await user.click(screen.getAllByRole('link', { name: 'Review & decide' })[0]);
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Decline (repair|anyway)$/ }));
  await user.click(screen.getByRole('button', { name: 'Decline this repair' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Decline (repair|anyway)$/ }));
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  await user.click(screen.getByRole('link', { name: 'My car' }));
  await user.click(screen.getByRole('link', { name: 'Advisor workspace' }));

  const needsUpdate = within(screen.getByRole('region', { name: 'Needs update' }));
  expect(needsUpdate.getByText('Priya Shah')).toBeVisible();
  expect(needsUpdate.getByText(/No repairs approved · confirmed/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Notifications (3 unread)' }));
  expect(screen.getByText('Approved repairs · None')).toBeVisible();
  expect(screen.getByText(/Approved \$0\.00/)).toBeVisible();

  await user.click(screen.getByRole('link', { name: 'Review update for Priya Shah' }));
  await user.click(screen.getByRole('button', { name: 'Send update to Priya' }));
  await user.click(screen.getByRole('link', { name: 'Open Priya’s estimate' }));
  await user.click(screen.getByRole('link', { name: 'See decision summary' }));
  await user.click(screen.getByRole('button', { name: 'Confirm decisions' }));
  expect(screen.getByText('Decisions saved')).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'My car' }));
  await user.click(screen.getByRole('link', { name: 'Advisor workspace' }));
  expect(screen.getByRole('button', { name: 'Notifications (4 unread)' })).toBeVisible();
});
