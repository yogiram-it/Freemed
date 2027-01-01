import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: '#B91C1C', // Emergency Red
          },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen 
          name="index" 
          options={{ 
            title: 'EMERGENCY FIRST AID',
            headerShown: true,
          }} 
        />
        <Stack.Screen 
          name="protocol/[id]" 
          options={{ 
            title: 'Emergency Protocol',
          }} 
        />
        <Stack.Screen 
          name="kit/index" 
          options={{ 
            title: 'First Aid Kit Inventory',
          }} 
        />
        <Stack.Screen 
          name="report/index" 
          options={{ 
            title: 'Incident Report',
          }} 
        />
        <Stack.Screen 
          name="sos/index" 
          options={{ 
            title: 'Silent SOS Assistance',
          }} 
        />
        <Stack.Screen 
          name="contacts/index" 
          options={{ 
            title: 'Emergency Contacts',
          }} 
        />
      </Stack>
    </>
  );
}
