import { Share } from 'react-native';
import { DeviceLocation, buildMapLink, formatAccuracy, isLocationStale } from './location';

export interface SosMessageOptions {
  location: DeviceLocation | null;
  note?: string;
  now?: number;
}

export function buildSosMessage({ location, note, now = Date.now() }: SosMessageOptions): string {
  const lines: string[] = ['EMERGENCY SOS', 'I need urgent help.'];

  const trimmedNote = note?.trim();
  if (trimmedNote) {
    lines.push('', trimmedNote);
  }

  lines.push('');

  if (location) {
    const mapLink = buildMapLink(location.latitude, location.longitude);
    const recordedAt = new Date(location.timestamp).toISOString();

    if (location.source === 'last-known') {
      lines.push('Location (LAST KNOWN, not a live GPS fix):');
    } else {
      lines.push('Current location:');
    }

    lines.push(`Latitude: ${location.latitude.toFixed(6)}`);
    lines.push(`Longitude: ${location.longitude.toFixed(6)}`);
    lines.push(`Accuracy: ${formatAccuracy(location.accuracy)}`);
    lines.push(`Location recorded: ${recordedAt}`);

    if (isLocationStale(location.timestamp, now)) {
      lines.push('WARNING: This location is old and may not reflect my current position.');
    }

    lines.push(`Map: ${mapLink}`);
  } else {
    lines.push('Location: not available (no GPS coordinates included).');
  }

  lines.push(
    '',
    'Please contact me or local emergency services (112 in India).',
    'Prepared with First Aid Companion. This app does not contact emergency services or send messages automatically.'
  );

  return lines.join('\n');
}

export type ShareOutcomeStatus = 'shared' | 'cancelled' | 'error';

export interface ShareOutcome {
  status: ShareOutcomeStatus;
  message: string;
  error?: string;
}

export type ShareFn = (
  content: { message: string; title?: string },
  options?: { dialogTitle?: string; subject?: string }
) => Promise<{ action: string; activityType?: string }>;

export async function shareSosMessage(
  message: string,
  share: ShareFn = (content, options) => Share.share(content, options)
): Promise<ShareOutcome> {
  try {
    const result = await share(
      { message, title: 'Emergency SOS' },
      { dialogTitle: 'Share emergency message', subject: 'Emergency SOS' }
    );

    if (result.action === Share.dismissedAction) {
      return {
        status: 'cancelled',
        message: 'Sharing cancelled. No message was sent by this app.',
      };
    }

    return {
      status: 'shared',
      message: 'Share sheet closed. This app cannot confirm whether the message was sent or delivered.',
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      status: 'error',
      message: 'Could not open the share sheet. No message was sent. You can copy the message text and send it manually.',
      error: detail || undefined,
    };
  }
}
