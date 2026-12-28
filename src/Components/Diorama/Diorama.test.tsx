import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const scene = {
  setTheme: vi.fn(),
  moveCamera: vi.fn(),
  resetCamera: vi.fn(),
  activate: vi.fn(),
  highlight: vi.fn(),
  leaveChess: vi.fn(),
  restartChess: vi.fn(),
  pressChessKey: vi.fn(() => true),
  prepare: vi.fn(),
  resize: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  dispose: vi.fn(),
};
const createDiorama = vi.fn();
vi.mock('./scene/createDiorama', () => ({ createDiorama }));

class FakeObserver {
  observe() {}
  disconnect() {}
}

describe('Diorama', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    createDiorama.mockResolvedValue(scene);
    localStorage.clear();
    document.documentElement.dataset.theme = 'light';
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeObserver);
  });

  afterEach(() => vi.unstubAllGlobals());

  async function renderDiorama() {
    const { Diorama } = await import('./Diorama');
    return render(<Diorama />);
  }

  it('should wait for the remote to be pressed before changing the page', async () => {
    await renderDiorama();
    await screen.findByRole('group', { name: 'Camera' });

    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(screen.getByRole('switch')).toBeChecked();
    expect(scene.setTheme).toHaveBeenCalledWith('dark');
    expect(document.documentElement.dataset.theme).toBe('light');

    createDiorama.mock.calls[0][1].onThemeShown('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('should move and reset the camera from the buttons', async () => {
    await renderDiorama();
    await userEvent.click(await screen.findByRole('button', { name: 'Turn camera left' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reset camera' }));

    expect(scene.moveCamera.mock.calls).toEqual([['left'], ['in']]);
    expect(scene.resetCamera).toHaveBeenCalledTimes(1);
  });

  it('should show that the room is loading until its first frame is ready', async () => {
    let finishPreparing = () => {};
    scene.prepare.mockReturnValueOnce(new Promise<void>((resolve) => (finishPreparing = resolve)));
    await renderDiorama();
    await waitFor(() => expect(scene.prepare).toHaveBeenCalled());

    expect(screen.getByRole('status')).toHaveTextContent('Setting up the room');
    expect(screen.queryByRole('group', { name: 'Camera' })).not.toBeInTheDocument();
    expect(scene.start).not.toHaveBeenCalled();

    finishPreparing();
    expect(await screen.findByRole('group', { name: 'Camera' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('should change theme each time the light is clicked in the room', async () => {
    await renderDiorama();
    await screen.findByRole('group', { name: 'Camera' });
    const { onThemeToggled } = createDiorama.mock.calls[0][1];
    scene.setTheme.mockClear();

    act(onThemeToggled);
    expect(screen.getByRole('switch')).toBeChecked();
    act(onThemeToggled);
    expect(screen.getByRole('switch')).not.toBeChecked();
    expect(scene.setTheme.mock.calls).toEqual([['dark'], ['light']]);
  });

  it.each([
    ['Stroke Trixie', 'trixie'],
    ['Spin the chair', 'chair'],
    ['Play chess against me', 'chess'],
  ])('should offer "%s" without a mouse', async (name, target) => {
    await renderDiorama();
    (await screen.findByRole('button', { name })).focus();
    await userEvent.keyboard('{Enter}');

    expect(scene.highlight).toHaveBeenLastCalledWith(target);
    expect(scene.activate.mock.calls).toEqual([[target]]);
  });

  it('should show how a game of chess is going and give a way out of it', async () => {
    await renderDiorama();
    await screen.findByRole('group', { name: 'Camera' });
    const { onChessChanged } = createDiorama.mock.calls[0][1];

    act(() => onChessChanged({ message: 'John played e5. Your move.', isOver: false, cursor: '' }));
    expect(screen.getByRole('status')).toHaveTextContent('John played e5. Your move.');
    expect(screen.queryByRole('button', { name: 'Play chess against me' })).not.toBeInTheDocument();
    // The board has the focus from the start, so the arrow keys work straight away.
    await userEvent.keyboard('{ArrowUp}');
    expect(scene.pressChessKey).toHaveBeenCalledWith('ArrowUp');

    act(() => onChessChanged({ message: 'Checkmate. You win!', isOver: true, cursor: '' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(scene.restartChess).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Leave game' }));
    await userEvent.keyboard('{Escape}');
    expect(scene.leaveChess).toHaveBeenCalledTimes(2);

    act(() => onChessChanged(null));
    expect(screen.queryByRole('region', { name: 'Chess game' })).not.toBeInTheDocument();
  });

  it('should still change theme when 3D graphics are unavailable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    createDiorama.mockRejectedValue(new Error('Error creating WebGL context'));
    await renderDiorama();
    await waitFor(() => expect(warn).toHaveBeenCalled());

    expect(screen.queryByRole('group', { name: 'Camera' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByTestId('diorama-skeleton')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    warn.mockRestore();
  });

  it('should clear away a room that is finished after leaving the page', async () => {
    let finishBuilding = () => {};
    createDiorama.mockReturnValueOnce(new Promise((resolve) => (finishBuilding = () => resolve(scene))));
    const { unmount } = await renderDiorama();
    await waitFor(() => expect(createDiorama).toHaveBeenCalled());
    unmount();
    expect(scene.dispose).not.toHaveBeenCalled();

    finishBuilding();

    await waitFor(() => expect(scene.dispose).toHaveBeenCalledTimes(1));
    expect(scene.prepare).not.toHaveBeenCalled();
  });

  it('should finish an interrupted change of theme and clean up when leaving the page', async () => {
    const { unmount } = await renderDiorama();
    await screen.findByRole('group', { name: 'Camera' });
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    unmount();

    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
