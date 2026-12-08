import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RoomCodeModal from './RoomCodeModal';

const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const copyDescriptor = Object.getOwnPropertyDescriptor(document, 'execCommand');

afterEach(() => {
  if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  else Reflect.deleteProperty(navigator, 'clipboard');
  if (copyDescriptor) Object.defineProperty(document, 'execCommand', copyDescriptor);
  else Reflect.deleteProperty(document, 'execCommand');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderRoom = () => render(<RoomCodeModal gameCode="ROOM" joinUrl="https://example.com/#/join?code=ROOM" onClose={vi.fn()} isLightModeActive={false} />);

describe('room details clipboard', () => {
  it('copies the code through the native clipboard and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderRoom();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Code' }));
    await waitFor(() => expect(screen.getByText('✓ Copied!')).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith('ROOM');
  });

  it('falls back when permission is denied and cleans up its temporary textarea', async () => {
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) } });
    const copy = vi.fn(() => true);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: copy });
    renderRoom();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Join URL' }));
    await waitFor(() => expect(screen.getByText('✓ Copied!')).toBeInTheDocument());
    expect(copy).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('does not report success if the insecure-context fallback fails', async () => {
    vi.stubGlobal('isSecureContext', false);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn(() => false) });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderRoom();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Code' }));
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(screen.queryByText('✓ Copied!')).toBeNull();
    expect(document.querySelector('textarea')).toBeNull();
  });
});
