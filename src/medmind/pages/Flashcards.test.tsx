import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { getUser: () => Promise.resolve({ data: { user: null } }) }, rpc: (...a: unknown[]) => rpc(...a), from: () => ({ select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [] }) }) }) }) },
}));
import Flashcards from './Flashcards';

const stats = { total: 3, due: 2, new: 2, learning: 1, mastered: 0, reviewed_today: 0, streak: 0, retention: null, reviews_30d: 0, decks: [], days: [] };
const card = (id: string, front: string) => ({ id, front, back: `Answer ${id}`, extra: 'Because.', source: 'bank', interval_days: 0, ease: 2.5, reps: 0, subject: 'Anatomy', topic: 'Nerves', subject_id: 's', topic_id: 't' });

describe('Flashcards', () => {
  beforeEach(() => { rpc.mockReset(); });

  it('studies due cards, shows intervals, re-queues Again and finishes', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'fc_stats') return Promise.resolve({ data: stats, error: null });
      if (name === 'fc_queue') return Promise.resolve({ data: [card('1', 'Q one'), card('2', 'Q two')], error: null });
      if (name === 'fc_review') return Promise.resolve({ data: { interval_days: 1 }, error: null });
      return Promise.resolve({ data: [], error: null });
    });
    render(<MemoryRouter><Flashcards /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Study 2 due cards/ }));
    expect(await screen.findByText('Q one')).toBeTruthy();
    expect(screen.queryByRole('group', { name: /How well/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Card question/ }));
    const grades = await screen.findByRole('group', { name: /How well/ });
    expect(grades.textContent).toContain('Again');
    expect(grades.textContent).toContain('10 min');
    expect(grades.textContent).toContain('1 day');
    expect(grades.textContent).toContain('4 days');
    // Again: card goes to the back, nothing is "done" yet
    fireEvent.click(screen.getByRole('button', { name: /Again/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('fc_review', { p_id: '1', p_grade: 0 }));
    expect(await screen.findByText('Q two')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Card question/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Good/ }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('fc_review', { p_id: '2', p_grade: 2 }));
    expect(await screen.findByText('Q one')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Card question/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Easy/ }));
    expect(await screen.findByText(/Session complete/)).toBeTruthy();
    expect(screen.getByText(/You reviewed 2 cards: 1 remembered first time, 1 to see again soon/)).toBeTruthy();
  });

  it('shows a clear message to guests', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Create an account to use flashcards.' } });
    render(<MemoryRouter><Flashcards /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: /Create an account to use flashcards/ })).toBeTruthy();
  });

  it('shows the empty-deck state', async () => {
    rpc.mockResolvedValue({ data: { ...stats, total: 0, due: 0, new: 0, learning: 0 }, error: null });
    render(<MemoryRouter><Flashcards /></MemoryRouter>);
    expect(await screen.findByText(/Your deck is empty/)).toBeTruthy();
  });
});
