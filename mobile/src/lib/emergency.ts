import { Linking } from 'react-native';

export const EMERGENCY_NUMBER = '112';
export const EMERGENCY_DIAL_URL = `tel:${EMERGENCY_NUMBER}`;

export type OpenUrl = (url: string) => Promise<unknown>;

export interface DialResult {
  ok: boolean;
  diallerOpened: boolean;
  callCompleted: false;
  message: string;
  error?: string;
}

/**
 * Opens the native phone dialler with India's emergency number (112).
 * Never claims that a call was completed just because the dialler opened.
 */
export async function openEmergencyDialer(
  openURL: OpenUrl = (url) => Linking.openURL(url)
): Promise<DialResult> {
  try {
    await openURL(EMERGENCY_DIAL_URL);
    return {
      ok: true,
      diallerOpened: true,
      callCompleted: false,
      message: 'Phone dialler opened for 112. Complete the call in your phone app. This app cannot confirm whether a call was placed.',
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      diallerOpened: false,
      callCompleted: false,
      message: 'The phone dialler could not be opened. Call 112 manually on your phone if you can.',
      error: detail ? `Dialler error: ${detail}` : undefined,
    };
  }
}

export async function openPhoneNumber(
  phone: string,
  openURL: OpenUrl = (url) => Linking.openURL(url)
): Promise<DialResult> {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) {
    return {
      ok: false,
      diallerOpened: false,
      callCompleted: false,
      message: 'This contact does not have a valid phone number.',
    };
  }

  try {
    await openURL(`tel:${cleaned}`);
    return {
      ok: true,
      diallerOpened: true,
      callCompleted: false,
      message: 'Phone dialler opened. Complete the call in your phone app. This app cannot confirm whether a call was placed.',
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      diallerOpened: false,
      callCompleted: false,
      message: 'The phone dialler could not be opened. Dial this number manually on your phone.',
      error: detail ? `Dialler error: ${detail}` : undefined,
    };
  }
}

export interface EmergencyAssistanceStatus {
  headline: string;
  details: string;
  offlineReady: boolean;
}

export function getEmergencyAssistanceStatus(options: {
  isOnline: boolean | null;
  supabaseConfigured: boolean;
}): EmergencyAssistanceStatus {
  const networkText =
    options.isOnline === false ? 'Offline' : options.isOnline === true ? 'Online' : 'Connection unknown';
  const syncText = options.supabaseConfigured
    ? 'Cloud sync: configured, optional.'
    : 'Cloud sync: not configured — local-only mode.';

  return {
    headline: 'Emergency assistance ready (offline-first)',
    details: `${networkText}. 112 dialler does not need internet, login, or GPS. Silent SOS shares only when you choose. ${syncText}`,
    offlineReady: true,
  };
}
