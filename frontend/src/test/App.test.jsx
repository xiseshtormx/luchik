import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, specialists: [] }),
      }),
    );
  });

  it('opens the public home page and exposes the main navigation', async () => {
    render(<App />);

    expect(screen.getByRole('img', { name: 'Лучик' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();

    await waitFor(() => {
      expect(document.title).toContain('Лучик');
    });
  });
});
