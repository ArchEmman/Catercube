/**
 * LIVE interactive preview entry (Arena preview on :8080).
 *
 * Renders the REAL App (demo branch) with react-native-web — the same components that ship in the
 * APK — inside a phone-sized frame. All navigation is the app's own state: welcome → workspace →
 * tabs → "Switch role" → personas → vendor/supervisor actions. No network: the sandbox gate
 * (demo mode via __DEV__, no provider env) keeps every call local, exactly as on the device.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../apps/mobile/App';

function LivePreview() {
  return (
    <div
      id="phone"
      style={{ height: '100%', overflow: 'hidden', position: 'relative' }}
    >
      <App />
    </div>
  );
}

createRoot(document.getElementById('root')).render(<LivePreview />);
