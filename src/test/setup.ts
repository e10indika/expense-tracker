import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount React trees after each test to keep the DOM isolated.
afterEach(() => {
  cleanup();
});
