// Chrome API Mock for testing

// Simple mock function factory
function createMockFn(implementation) {
  const mockFn = (...args) => {
    mockFn.calls.push(args);
    if (implementation) {
      return implementation(...args);
    }
  };
  mockFn.calls = [];
  mockFn.mockClear = () => { mockFn.calls = []; };
  return mockFn;
}

// Storage mock data
let storageData = {
  sync: {},
  local: {}
};

// Alarm mock data
let alarms = {};

// Mock token
let mockToken = 'mock-oauth-token-12345';
let shouldAuthFail = false;

// Track message listeners
let messageListeners = [];

// Track alarm listeners
let alarmListeners = [];

// Track install listeners
let installListeners = [];

// Create mock functions
const mockFunctions = {
  sendMessage: createMockFn((message, callback) => {
    if (callback) {
      setTimeout(() => callback({ success: true }), 0);
    }
    return Promise.resolve({ success: true });
  }),
  getAuthToken: createMockFn((options, callback) => {
    if (shouldAuthFail) {
      mockChromeAPI.runtime.lastError = { message: 'Auth failed' };
      callback(undefined);
      mockChromeAPI.runtime.lastError = null;
    } else {
      callback(mockToken);
    }
  }),
  removeCachedAuthToken: createMockFn((options, callback) => {
    if (callback) callback();
  }),
  syncGet: createMockFn((keys, callback) => {
    if (typeof keys === 'string') {
      callback({ [keys]: storageData.sync[keys] });
    } else if (Array.isArray(keys)) {
      const result = {};
      keys.forEach(key => {
        result[key] = storageData.sync[key];
      });
      callback(result);
    } else {
      callback(storageData.sync);
    }
  }),
  syncSet: createMockFn((items, callback) => {
    Object.assign(storageData.sync, items);
    if (callback) callback();
  }),
  syncRemove: createMockFn((keys, callback) => {
    if (typeof keys === 'string') {
      delete storageData.sync[keys];
    } else {
      keys.forEach(key => delete storageData.sync[key]);
    }
    if (callback) callback();
  }),
  localGet: createMockFn((keys, callback) => {
    if (typeof keys === 'string') {
      callback({ [keys]: storageData.local[keys] });
    } else if (Array.isArray(keys)) {
      const result = {};
      keys.forEach(key => {
        result[key] = storageData.local[key];
      });
      callback(result);
    } else {
      callback(storageData.local);
    }
  }),
  localSet: createMockFn((items, callback) => {
    Object.assign(storageData.local, items);
    if (callback) callback();
  }),
  localRemove: createMockFn((keys, callback) => {
    if (typeof keys === 'string') {
      delete storageData.local[keys];
    } else {
      keys.forEach(key => delete storageData.local[key]);
    }
    if (callback) callback();
  }),
  alarmsCreate: createMockFn((name, options) => {
    alarms[name] = { name, ...options };
  }),
  alarmsClear: createMockFn((name) => {
    delete alarms[name];
    return Promise.resolve(true);
  }),
  alarmsGet: createMockFn((name, callback) => {
    callback(alarms[name]);
  }),
  alarmsGetAll: createMockFn((callback) => {
    callback(Object.values(alarms));
  })
};

export const mockChromeAPI = {
  runtime: {
    lastError: null,
    onInstalled: {
      addListener: (callback) => {
        installListeners.push(callback);
      }
    },
    onMessage: {
      addListener: (callback) => {
        messageListeners.push(callback);
      }
    },
    sendMessage: mockFunctions.sendMessage
  },

  identity: {
    getAuthToken: mockFunctions.getAuthToken,
    removeCachedAuthToken: mockFunctions.removeCachedAuthToken
  },

  storage: {
    sync: {
      get: mockFunctions.syncGet,
      set: mockFunctions.syncSet,
      remove: mockFunctions.syncRemove
    },
    local: {
      get: mockFunctions.localGet,
      set: mockFunctions.localSet,
      remove: mockFunctions.localRemove
    }
  },

  alarms: {
    create: mockFunctions.alarmsCreate,
    clear: mockFunctions.alarmsClear,
    get: mockFunctions.alarmsGet,
    getAll: mockFunctions.alarmsGetAll,
    onAlarm: {
      addListener: (callback) => {
        alarmListeners.push(callback);
      }
    }
  }
};

// Helper functions for tests
export function setMockToken(token) {
  mockToken = token;
}

export function setAuthShouldFail(fail) {
  shouldAuthFail = fail;
}

export function setStorageData(type, data) {
  storageData[type] = { ...data };
}

export function getStorageData(type) {
  return { ...storageData[type] };
}

export function getAlarms() {
  return { ...alarms };
}

export function triggerAlarm(name) {
  const alarm = alarms[name];
  if (alarm) {
    alarmListeners.forEach(listener => listener(alarm));
  }
}

export function triggerInstall(details = { reason: 'install' }) {
  installListeners.forEach(listener => listener(details));
}

export function sendMessageToBackground(message) {
  return new Promise((resolve) => {
    messageListeners.forEach(listener => {
      listener(message, {}, resolve);
    });
  });
}

export function resetMocks() {
  storageData = { sync: {}, local: {} };
  alarms = {};
  mockToken = 'mock-oauth-token-12345';
  shouldAuthFail = false;
  messageListeners = [];
  alarmListeners = [];
  installListeners = [];
  mockChromeAPI.runtime.lastError = null;

  // Reset all mock function calls
  Object.values(mockFunctions).forEach(fn => fn.mockClear());
}

export default mockChromeAPI;
