import React from 'react';
import { Redirect, Stack } from 'expo-router';

export default function DevDatabaseTestsRoute() {
  // Never expose the database test runner in production builds.
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  const { DatabaseTestRunner } = require('../../dev/DatabaseTestRunner') as typeof import('../../dev/DatabaseTestRunner');

  return (
    <>
      <Stack.Screen options={{ title: 'DEV: SQLite Verification' }} />
      <DatabaseTestRunner />
    </>
  );
}
