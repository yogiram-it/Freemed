import { Share } from 'react-native';
import {
  EMERGENCY_DIAL_URL,
  EMERGENCY_NUMBER,
  getEmergencyAssistanceStatus,
  openEmergencyDialer,
} from './emergency';
import {
  LocationAdapter,
  RawPositionLike,
  buildMapLink,
  getLocationWarning,
  isLocationStale,
  retrieveLocation,
} from './location';
import { buildSosMessage, shareSosMessage } from './sos';
import { validateEmergencyContactInput } from './contacts';
import { describeNetworkStatus } from './network';

export interface Phase2TestResult {
  name: string;
  status: 'PASS' | 'FAIL';
  error?: string;
}

export interface Phase2TestReport {
  results: Phase2TestResult[];
  passed: number;
  failed: number;
  completedAt: string;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function makePosition(
  latitude: number,
  longitude: number,
  accuracy: number | null,
  timestamp: number
): RawPositionLike {
  return {
    coords: { latitude, longitude, accuracy },
    timestamp,
  };
}

function makeAdapter(overrides: Partial<LocationAdapter> = {}): LocationAdapter {
  return {
    hasServicesEnabledAsync: async () => true,
    requestForegroundPermissionsAsync: async () => ({ status: 'granted', canAskAgain: true }),
    getCurrentPositionAsync: async () => makePosition(28.6139, 77.209, 8, Date.now()),
    getLastKnownPositionAsync: async () => null,
    ...overrides,
  };
}

/**
 * Development-only Phase 2 verification suite for emergency assistance logic.
 * Uses injected adapters to test native-API behaviour without making real calls or sharing.
 */
export async function runPhase2VerificationTests(): Promise<Phase2TestReport> {
  const results: Phase2TestResult[] = [];

  const run = async (name: string, test: () => Promise<void> | void) => {
    try {
      await test();
      results.push({ name, status: 'PASS' });
    } catch (error) {
      results.push({ name, status: 'FAIL', error: errorMessage(error) });
    }
  };

  await run('CALL 112 uses the correct Indian emergency number and never 911', async () => {
    let openedUrl = '';
    const result = await openEmergencyDialer(async (url) => {
      openedUrl = url;
    });
    assert(EMERGENCY_NUMBER === '112', `Expected emergency number 112, got ${EMERGENCY_NUMBER}`);
    assert(EMERGENCY_DIAL_URL === 'tel:112', `Expected tel:112 URL, got ${EMERGENCY_DIAL_URL}`);
    assert(openedUrl === 'tel:112', `Dialler received unexpected URL: ${openedUrl}`);
    assert(!openedUrl.includes('911'), 'Dialler URL must never use 911');
    assert(result.ok && result.diallerOpened, 'Expected dialler open result to succeed');
    assert(result.callCompleted === false, 'Opening the dialler must not claim a completed call');
  });

  await run('Calling errors are handled honestly without claiming a call was placed', async () => {
    const result = await openEmergencyDialer(async () => {
      throw new Error('No dialler available');
    });
    assert(!result.ok, 'Dialler failure should not succeed');
    assert(!result.diallerOpened, 'Dialler should be reported as not opened');
    assert(result.callCompleted === false, 'Failed call must not claim completion');
    assert(result.message.includes('could not be opened'), `Unexpected error message: ${result.message}`);
    assert(result.message.includes('manually'), 'Error message should guide the user to call manually');
    assert(result.error?.includes('No dialler available'), 'Original dialler error detail was not preserved');
  });

  await run('GPS permission granted retrieves current coordinates and accuracy', async () => {
    const timestamp = 1700000000000;
    const adapter = makeAdapter({
      getCurrentPositionAsync: async () => makePosition(28.61394, 77.20902, 6.4, timestamp),
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'available', `Expected available location, got ${result.status}`);
    assert(result.location.source === 'current', 'Expected current location source');
    assert(result.location.latitude === 28.61394, 'Latitude did not match');
    assert(result.location.longitude === 77.20902, 'Longitude did not match');
    assert(result.location.accuracy === 6.4, 'Accuracy did not match');
    assert(result.location.timestamp === timestamp, 'Timestamp did not match');
  });

  await run('GPS permission denied returns denied state without retrieving coordinates', async () => {
    let currentCalled = false;
    const adapter = makeAdapter({
      requestForegroundPermissionsAsync: async () => ({ status: 'denied', canAskAgain: false }),
      getCurrentPositionAsync: async () => {
        currentCalled = true;
        return makePosition(0, 0, 0, Date.now());
      },
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'permission-denied', `Expected permission-denied, got ${result.status}`);
    assert(!currentCalled, 'Location position should not be requested after permission denial');
    assert(result.canAskAgain === false, 'canAskAgain flag was not preserved');
  });

  await run('GPS unavailable when services are disabled without requesting permission', async () => {
    let permissionCalled = false;
    const adapter = makeAdapter({
      hasServicesEnabledAsync: async () => false,
      requestForegroundPermissionsAsync: async () => {
        permissionCalled = true;
        return { status: 'granted', canAskAgain: true };
      },
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'services-disabled', `Expected services-disabled, got ${result.status}`);
    assert(!permissionCalled, 'Permission should not be requested when location services are disabled');
    assert(result.message.includes('turned off'), `Unexpected message: ${result.message}`);
  });

  await run('GPS unavailable provider error returns unavailable state', async () => {
    const adapter = makeAdapter({
      getCurrentPositionAsync: async () => {
        throw new Error('Location provider unavailable');
      },
      getLastKnownPositionAsync: async () => null,
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'unavailable', `Expected unavailable, got ${result.status}`);
    assert(result.message.includes('unavailable'), `Unexpected message: ${result.message}`);
  });

  await run('GPS retrieval failure returns an error state', async () => {
    const adapter = makeAdapter({
      getCurrentPositionAsync: async () => {
        throw new Error('Timed out waiting for GPS fix');
      },
      getLastKnownPositionAsync: async () => null,
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'error', `Expected error, got ${result.status}`);
    assert(
      result.message.includes('Unable to retrieve current location'),
      `Unexpected failure message: ${result.message}`
    );
    assert(result.message.includes('Timed out'), 'Original failure detail was not included');
  });

  await run('Last-known location keeps its timestamp and stale location warning is shown', async () => {
    const now = 1700003600000;
    const oldTimestamp = now - 15 * 60 * 1000;
    const adapter = makeAdapter({
      getCurrentPositionAsync: async () => {
        throw new Error('Failed to get current fix');
      },
      getLastKnownPositionAsync: async () => makePosition(19.076, 72.8777, 40, oldTimestamp),
    });
    const result = await retrieveLocation(adapter);
    assert(result.status === 'available', `Expected last-known fallback, got ${result.status}`);
    assert(result.location.source === 'last-known', 'Expected last-known source');
    assert(result.location.timestamp === oldTimestamp, 'Last-known timestamp was not preserved');
    assert(isLocationStale(oldTimestamp, now), 'Old last-known location should be stale');
    const warning = getLocationWarning(result.location, now);
    assert(warning !== null && warning.includes('old'), `Expected old-location warning, got: ${warning}`);

    const newTimestamp = now - 30 * 1000;
    assert(!isLocationStale(newTimestamp, now), 'Recent location should not be stale');
    const freshWarning = getLocationWarning({ ...result.location, timestamp: newTimestamp }, now);
    assert(freshWarning !== null && freshWarning.includes('last known'), 'Fresh last-known label missing');
    assert(!freshWarning.includes('old'), 'Fresh last-known location should not be marked old');
  });

  await run('SOS message generation includes coordinates, map link, accuracy, and honest wording', async () => {
    const timestamp = 1700000000000;
    const message = buildSosMessage({
      note: 'Need help near the park gate.',
      now: timestamp,
      location: {
        latitude: 28.6139,
        longitude: 77.209,
        accuracy: 5.7,
        timestamp,
        source: 'current',
      },
    });
    const mapLink = buildMapLink(28.6139, 77.209);
    assert(message.includes('EMERGENCY SOS'), 'SOS title missing');
    assert(message.includes('Need help near the park gate.'), 'Custom note missing');
    assert(message.includes('28.613900'), 'Latitude missing from SOS message');
    assert(message.includes('77.209000'), 'Longitude missing from SOS message');
    assert(message.includes('±6 m'), 'Accuracy missing from SOS message');
    assert(message.includes(mapLink), 'Map link missing from SOS message');
    assert(
      message.includes('does not contact emergency services'),
      'SOS message must not claim emergency services were contacted'
    );

    const noLocationMessage = buildSosMessage({ location: null });
    assert(noLocationMessage.includes('Location: not available'), 'Missing no-location notice');
    assert(noLocationMessage.includes('no GPS coordinates included'), 'Missing no-coordinates wording');
  });

  await run('Map link generation builds a valid map URL and rejects invalid coordinates', async () => {
    const url = buildMapLink(28.6139, 77.209);
    assert(
      url === 'https://www.google.com/maps/search/?api=1&query=28.613900,77.209000',
      `Unexpected map link: ${url}`
    );

    const invalidCases: Array<[number, number]> = [
      [91, 0],
      [0, 181],
      [Number.NaN, 0],
      [0, Number.POSITIVE_INFINITY],
    ];
    for (const [lat, lng] of invalidCases) {
      let rejected = false;
      try {
        buildMapLink(lat, lng);
      } catch {
        rejected = true;
      }
      assert(rejected, `Invalid coordinates were accepted: ${lat}, ${lng}`);
    }
  });

  await run('Share sheet success returns honest non-delivery wording', async () => {
    let sharedMessage = '';
    const outcome = await shareSosMessage('Test SOS message', async (content) => {
      sharedMessage = content.message;
      return { action: Share.sharedAction };
    });
    assert(sharedMessage === 'Test SOS message', 'Prepared message was not passed to the share sheet');
    assert(outcome.status === 'shared', `Expected shared outcome, got ${outcome.status}`);
    assert(outcome.message.includes('cannot confirm'), 'Share success must not claim confirmed delivery');
    assert(outcome.message.includes('sent or delivered'), 'Share outcome should explain delivery uncertainty');
  });

  await run('Share sheet cancellation is handled without claiming a send', async () => {
    const outcome = await shareSosMessage('Test SOS message', async () => ({
      action: Share.dismissedAction,
    }));
    assert(outcome.status === 'cancelled', `Expected cancelled outcome, got ${outcome.status}`);
    assert(outcome.message.includes('cancelled'), 'Cancellation message missing');
    assert(outcome.message.includes('No message was sent'), 'Cancellation must not claim a send');
  });

  await run('Share sheet error is handled gracefully with manual fallback guidance', async () => {
    const outcome = await shareSosMessage('Test SOS message', async () => {
      throw new Error('Share is not supported in this browser');
    });
    assert(outcome.status === 'error', `Expected error outcome, got ${outcome.status}`);
    assert(outcome.message.includes('Could not open the share sheet'), 'Share error message missing');
    assert(outcome.message.includes('No message was sent'), 'Share error must not claim a send');
    assert(outcome.error?.includes('not supported'), 'Original share error detail was not preserved');
  });

  await run('Emergency contact validation rejects invalid entries and accepts valid input', async () => {
    const emptyName = validateEmergencyContactInput({ name: '   ', phone: '9876543210', relationship: '' });
    assert(!emptyName.valid && Boolean(emptyName.errors.name), 'Empty name should be rejected');

    const invalidChars = validateEmergencyContactInput({ name: 'Priya', phone: 'call-me', relationship: '' });
    assert(!invalidChars.valid && Boolean(invalidChars.errors.phone), 'Invalid phone characters should be rejected');

    const tooShort = validateEmergencyContactInput({ name: 'Priya', phone: '12345', relationship: '' });
    assert(!tooShort.valid && Boolean(tooShort.errors.phone), 'Short phone number should be rejected');

    const tooLong = validateEmergencyContactInput({
      name: 'Priya',
      phone: '+1234567890123456',
      relationship: '',
    });
    assert(!tooLong.valid && Boolean(tooLong.errors.phone), 'Overlong phone number should be rejected');

    const longRelationship = validateEmergencyContactInput({
      name: 'Priya',
      phone: '+91 98765 43210',
      relationship: 'x'.repeat(61),
    });
    assert(
      !longRelationship.valid && Boolean(longRelationship.errors.relationship),
      'Overlong relationship should be rejected'
    );

    const valid = validateEmergencyContactInput({
      name: '  Priya Sharma  ',
      phone: ' +91 98765 43210 ',
      relationship: '   ',
    });
    assert(valid.valid, `Expected valid contact, got errors: ${JSON.stringify(valid.errors)}`);
    assert(valid.normalized.name === 'Priya Sharma', 'Name was not trimmed');
    assert(valid.normalized.phone === '+91 98765 43210', 'Phone was not trimmed');
    assert(valid.normalized.relationship === 'Emergency contact', 'Default relationship was not applied');
  });

  await run('Offline emergency assistance remains ready without network or Supabase', async () => {
    const network = describeNetworkStatus({ isConnected: false, isInternetReachable: false });
    assert(network.state === 'offline', `Expected offline state, got ${network.state}`);
    assert(network.label.includes('Offline'), 'Offline label missing');

    const status = getEmergencyAssistanceStatus({ isOnline: false, supabaseConfigured: false });
    assert(status.offlineReady, 'Emergency assistance should be offline-ready');
    assert(status.headline.includes('ready'), 'Emergency assistance headline missing ready state');
    assert(status.details.includes('Offline'), 'Offline status missing from assistance details');
    assert(status.details.includes('does not need internet'), 'Details should explain calling works offline');
    assert(status.details.includes('local-only'), 'Details should show Supabase is optional and not configured');
  });

  const passed = results.filter((result) => result.status === 'PASS').length;
  const failed = results.filter((result) => result.status === 'FAIL').length;
  return {
    results,
    passed,
    failed,
    completedAt: new Date().toISOString(),
  };
}
