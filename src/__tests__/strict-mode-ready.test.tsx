import { describe, it, expect, vi, afterEach } from 'vitest';
import { StrictMode } from 'react';
import { render, act } from '@testing-library/react';
import { FeatureflipClient } from '@featureflip/browser';
import { FeatureflipProvider } from '../provider';
import { useFeatureFlag } from '../hooks';

function Probe() {
  return <span data-testid="v">{useFeatureFlag('banner', 'default')}</span>;
}

describe('StrictMode', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    FeatureflipClient.resetForTesting();
    globalThis.fetch = originalFetch;
  });

  it('renders the live client\'s flags when the discarded client\'s response lands first', async () => {
    const respond: Array<() => void> = [];
    globalThis.fetch = vi.fn((url: string) =>
      new Promise((resolve) => {
        const body = { ok: true, status: 200, json: async () => ({ flags: { banner: { value: 'served', variation: 'v', reason: 'fallthrough' } } }) };
        if (url.endsWith('/evaluate')) respond.push(() => resolve(body));
        else resolve({ ok: true, status: 202, json: async () => ({}) });
      }),
    ) as unknown as typeof fetch;

    const { getByTestId } = render(
      <StrictMode>
        <FeatureflipProvider clientKey="strict-ready" baseUrl="http://x" streaming={false}><Probe /></FeatureflipProvider>
      </StrictMode>,
    );
    expect(respond).toHaveLength(2); // StrictMode's first client was closed, a second one is live
    for (const settle of respond) {
      await act(async () => {
        settle();
        await new Promise((r) => setTimeout(r, 0));
      });
    }
    expect(getByTestId('v').textContent).toBe('served');
  });
});
