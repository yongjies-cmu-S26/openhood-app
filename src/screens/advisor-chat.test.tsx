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
