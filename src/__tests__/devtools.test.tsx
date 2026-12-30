import { describe, it, expect, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { FeatureflipClient } from '@featureflip/browser';
import { FeatureflipContext } from '../context';
import { useFeatureFlag } from '../hooks';

let renders = 0;
function Probe({ id }: { id: string }) {
  renders++;
  const on = useFeatureFlag('new-checkout', false);
  const theme = useFeatureFlag('theme', { color: 'none' });
  return <span data-testid={id}>{`${on}/${theme?.color}`}</span>;
}

const provide = (client: FeatureflipClient, id: string) => (
  <FeatureflipContext.Provider value={{ client, isReady: true, isError: false, error: null }}>
    <Probe id={id} />
  </FeatureflipContext.Provider>
);

describe('devtools overrides through React', () => {
  afterEach(() => {
    FeatureflipClient.resetForTesting();
    renders = 0;
  });

  it('re-renders a component on override and on clear, and leaves another client alone', () => {
    const flags = { 'new-checkout': false, theme: { color: 'red' } };
    const mine = FeatureflipClient.forTesting(flags);
    const theirs = FeatureflipClient.forTesting(flags);
    const { getByTestId } = render(<>{provide(mine, 'mine')}{provide(theirs, 'theirs')}</>);

    act(() => mine.devtools().setOverrides({ 'new-checkout': true, theme: { color: 'blue' } }));
    expect(getByTestId('mine').textContent).toBe('true/blue');
    expect(getByTestId('theirs').textContent).toBe('false/red');
    expect(renders).toBeLessThan(10); // an object override must not loop useSyncExternalStore

    act(() => mine.devtools().setOverrides({}));
    expect(getByTestId('mine').textContent).toBe('false/red');
  });
});
