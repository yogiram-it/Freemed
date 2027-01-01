import React from 'react';
import { Redirect, Stack } from 'expo-router';

export default function DevPhase2TestsRoute() {
  // Never expose the Phase 2 test runner in production builds.
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  const { Phase2TestRunner } = require('../../dev/Phase2TestRunner') as typeof import('../../dev/Phase2TestRunner');

  return (
    <>
      <Stack.Screen options={{ title: 'DEV: Phase 2 Verification' }} />
      <Phase2TestRunner />
    </>
  );
}
