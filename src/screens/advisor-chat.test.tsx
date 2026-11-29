import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';

test('dashboard cards flag new customer messages and open the chat', async () => {
  const user = userEvent.setup();
  renderApp('/advisor');
  expect(screen.getByRole('button', { name: 'Notifications (2 unread)' })).toBeVisible();
  const priya = within(screen.getByRole('heading', { name: 'Priya Shah' }).closest('article')!);
  await user.click(priya.getByRole('link', { name: /1 new message/ }));
  expect(screen.getByRole('heading', { name: 'Chat with Priya' })).toBeVisible();
  expect(screen.getByText(/could you send me the estimate before I decide/)).toBeVisible();
  // opening the conversation marks Priya's message as read; David's question is still waiting
  expect(screen.getByRole('button', { name: 'Notifications (1 unread)' })).toBeVisible();
});

test('the advisor replies with a prepared estimate link and a typed message, and both persist', async () => {
  const user = userEvent.setup();
  const app = renderApp('/advisor/RO-1048');
  await user.click(screen.getByRole('link', { name: 'Chat with Priya (1 new)' }));
  expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Chat with Priya')).toHaveAttribute('aria-current', 'page');

  const log = within(screen.getByRole('log'));
  await user.click(screen.getByRole('button', { name: 'Send estimate link' }));
  expect(log.getByText(/Here’s your estimate, Priya/)).toBeVisible();
  expect(log.getByText('Sent by SMS')).toBeVisible();
  expect(screen.getByText('Message sent to Priya by SMS')).toBeVisible();

  const send = screen.getByRole('button', { name: 'Send message' });
  expect(send).toBeDisabled();
  await user.type(screen.getByRole('textbox', { name: 'Message to Priya' }), 'Happy to walk you through it at pickup too.{Enter}');
  expect(log.getByText('Happy to walk you through it at pickup too.')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Message to Priya' })).toHaveValue('');

  app.unmount();
  renderApp('/advisor/RO-1048/chat');
  const reopened = within(screen.getByRole('log'));
  expect(reopened.getAllByText('Sent by SMS')).toHaveLength(2);
  await user.click(reopened.getByRole('link', { name: 'Open estimate' }));
  expect(screen.getByRole('heading', { name: 'Review repairs' })).toBeVisible();
});

test('email customers are messaged by email', async () => {
  const user = userEvent.setup();
  renderApp('/advisor/RO-1051/chat');
  expect(screen.getByText('No messages yet. Start the conversation below.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'I’ll text when it’s ready' }));
  expect(screen.getByText('Sent by email')).toBeVisible();
});
