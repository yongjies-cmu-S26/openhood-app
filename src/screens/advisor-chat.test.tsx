import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../test/renderApp';

test('dashboard cards flag new customer messages and open the chat', async () => {
  const user = userEvent.setup();
  renderApp('/advisor');
  expect(screen.getByRole('button', { name: 'Notifications (1 unread)' })).toBeVisible();
  const david = within(screen.getByRole('heading', { name: 'David Kim' }).closest('article')!);
  await user.click(david.getByRole('link', { name: /1 new message/ }));
  expect(screen.getByRole('heading', { name: 'Chat with customer' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Conversation with David' })).toBeVisible();
  expect(screen.getByText(/safe to wait until next week/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Notifications (0 unread)' })).toBeVisible();
});

test('the sent update starts Priya’s conversation, and her reply comes with a suggested answer', async () => {
  const user = userEvent.setup();
  const app = renderApp('/advisor/RO-1048');
  const context = within(screen.getByRole('region', { name: 'Customer and visit context' }));
  expect(context.getByText('Bay 02 · Preferred SMS')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Send update to Priya' }));
  expect(screen.getByRole('heading', { name: 'Customer update sent' })).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'Message summary' })).getByText('openhood.app/visit/1048/estimate')).toBeVisible();

  await user.click(context.getByRole('link', { name: 'Chat with Priya (1 new)' }));
  expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Chat with Priya')).toHaveAttribute('aria-current', 'page');
  const log = within(screen.getByRole('log'));
  expect(log.getByText('Today · Visit RO-1048')).toBeVisible();
  expect(log.getByText(/Hi Priya, your inspection is ready\. The front brake pads need attention, and the rear tire tread should be planned soon\./)).toBeVisible();
  expect(log.getByText('Thanks, Alex. Could you send me the estimate before I decide?')).toBeVisible();
  const box = screen.getByRole('textbox', { name: 'Message to Priya' });
  expect(box).toHaveValue('Of course. You can review the $495.00 estimate in your inspection link before deciding.');

  await user.click(screen.getByRole('button', { name: 'Send message' }));
  expect(log.getByText('Of course. You can review the $495.00 estimate in your inspection link before deciding.')).toBeVisible();
  expect(box).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Send estimate link' }));
  expect(log.getAllByText('Sent by SMS')).toHaveLength(3);
  expect(screen.getByText('Message sent to Priya by SMS')).toBeVisible();

  app.unmount();
  renderApp('/advisor/RO-1048/chat');
  const reopened = within(screen.getByRole('log'));
  expect(reopened.getAllByText('Sent by SMS')).toHaveLength(3);
  expect(screen.getByRole('textbox', { name: 'Message to Priya' })).toHaveValue('');
  const estimateLinks = reopened.getAllByRole('link', { name: 'Open estimate' });
  await user.click(estimateLinks[estimateLinks.length - 1]);
  expect(screen.getByRole('heading', { name: 'Review repairs' })).toBeVisible();
});

test('email customers are messaged by email', async () => {
  const user = userEvent.setup();
  renderApp('/advisor/RO-1051/chat');
  expect(screen.getByText(/No messages yet\. Marcus’s update hasn’t been sent/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'I’ll text when it’s ready' }));
  expect(screen.getByText('Sent by email')).toBeVisible();
});

test('without a microphone, the advisor sends the prepared voice reply with its written version', async () => {
  const user = userEvent.setup();
  renderApp('/advisor/RO-1048/chat');
  await user.click(screen.getByRole('button', { name: 'Record a voice message' }));
  expect(screen.getByRole('alert')).toHaveTextContent('prepared voice reply was sent');
  const log = within(screen.getByRole('log'));
  expect(log.getByRole('button', { name: 'Play voice note' })).toBeVisible();
  expect(log.getByText(/Your estimate is ready/)).toBeVisible();
  expect(log.getByText('Sent by SMS')).toBeVisible();
});

test('the advisor records a voice reply and sends the typed text as its written version', async () => {
  class FakeRecorder {
    state = 'inactive';
    mimeType = 'audio/webm';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob(['sound'], { type: 'audio/webm' }) });
      this.onstop?.();
    }
  }
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  try {
    const user = userEvent.setup();
    const app = renderApp('/advisor/RO-1048/chat');
    await user.type(screen.getByRole('textbox', { name: 'Message to Priya' }), 'The estimate is in your texts.');
    await user.click(screen.getByRole('button', { name: 'Record a voice message' }));
    expect(screen.getByText(/Recording 0:00/)).toBeVisible();
    expect(screen.getByText(/Written version sent with it: “The estimate is in your texts\.”/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Send voice message' }));
    const log = within(screen.getByRole('log'));
    expect(await log.findByText('“The estimate is in your texts.”')).toBeVisible();
    expect(log.getByRole('button', { name: 'Play voice note' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Message to Priya' })).toHaveValue('');

    app.unmount();
    renderApp('/advisor/RO-1048/chat');
    expect(screen.getByText('“The estimate is in your texts.”')).toBeVisible();
  } finally {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'mediaDevices');
  }
});
