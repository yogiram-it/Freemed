import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

export interface NetworkStatus {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

export type NetworkState = 'online' | 'offline' | 'unknown';

export interface NetworkStatusDescription {
  state: NetworkState;
  label: string;
}

export function describeNetworkStatus(status: NetworkStatus): NetworkStatusDescription {
  if (status.isConnected === false || status.isInternetReachable === false) {
    return {
      state: 'offline',
      label: 'Offline — emergency features still work',
    };
  }

  if (status.isConnected === true) {
    return {
      state: 'online',
      label: 'Online — emergency features work offline too',
    };
  }

  return {
    state: 'unknown',
    label: 'Checking connection — emergency features work offline',
  };
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>({
    isConnected: null,
    isInternetReachable: null,
  });

  useEffect(() => {
    let active = true;

    const apply = (state: { isConnected: boolean | null; isInternetReachable: boolean | null | undefined }) => {
      if (!active) return;
      setStatus({
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable ?? null,
      });
    };

    NetInfo.fetch()
      .then(apply)
      .catch(() => {});

    const unsubscribe = NetInfo.addEventListener(apply);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return status;
}
