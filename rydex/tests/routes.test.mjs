import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const requireFromTest = createRequire(import.meta.url);

// Execute real route handlers with local stand-ins for sessions and providers.
function loadSource(file, imports = {}) {
  const filename = new URL(`../src/${file}`, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const compiled = { exports: {} };
  const resolve = name => {
    if (Object.hasOwn(imports, name)) return imports[name];
    if (name.startsWith('@/')) throw new Error(`Missing local fixture for ${name}`);
    return requireFromTest(name);
  };
  new Function('require', 'module', 'exports', outputText)(resolve, compiled, compiled.exports);
  return compiled.exports;
}

const riderId = '000000000000000000000001';
const driverId = '000000000000000000000002';
const vehicleId = '000000000000000000000003';
const bookingId = '000000000000000000000004';
const connect = async () => {};
const select = value => ({ select: async () => value });
const json = (url, value) => new Request(`http://localhost/${url}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
});

const ride = {
  driverId, vehicleId, mobileNumber: '9000000001',
  pickUpAddress: 'Example pickup', dropAddress: 'Example destination',
  pickUpLocation: { type: 'Point', coordinates: [80.27, 13.08] },
  dropLocation: { type: 'Point', coordinates: [80.29, 13.1] },
};

function bookingRoute(create) {
  return loadSource('app/api/booking/create/route.ts', {
    '@/auth': { auth: async () => ({ user: { id: riderId } }) },
    '@/lib/db': connect,
    '@/models/user.model': { findById: () => select({ _id: riderId }), findOne: () => select({ _id: driverId, mobileNumber: '9000000002' }) },
    '@/models/vehicle.model': { findOne: () => select({ baseFare: 30, pricePerKM: 12 }) },
    '@/models/booking.model': { findOne: async () => null, create },
    '@/lib/geoapify': loadSource('lib/geoapify.ts'),
    '@/lib/nearbyPartners': loadSource('lib/nearbyPartners.ts'),
    '@/lib/drivingRoute': { getDrivingRoute: async () => ({ distanceKm: 5.5 }) },
  }).POST;
}

test('booking uses the server route distance and vehicle pricing', async () => {
  const create = bookingRoute(async value => ({ ...value, _id: bookingId }));
  const response = await create(json('api/booking/create', { ...ride, fare: 1 }));
  assert.equal(response.status, 200);
  const booking = await response.json();
  assert.equal(booking.fare, 96);
  assert.equal(booking.bookingStatus, 'requested');
  assert.deepEqual(booking.pickUpLocation, ride.pickUpLocation);
});

test('booking rejects invalid coordinates before creating a record', async () => {
  let wroteBooking = false;
  const create = bookingRoute(async () => { wroteBooking = true; });
  const response = await create(json('api/booking/create', { ...ride, pickUpLocation: { coordinates: [80.27, 100] } }));
  assert.equal(response.status, 400);
  assert.equal(wroteBooking, false);
});

test('partner acceptance scopes the transition to the assigned driver', async () => {
  const { respondToRideRequest } = loadSource('lib/bookingDecision.ts', {
    '@/auth': { auth: async () => ({ user: { id: driverId, role: 'partner' } }) },
    '@/lib/db': connect,
    '@/models/user.model': { exists: async () => true },
    '@/models/booking.model': { updateOne: async (filter, update) => {
      assert.deepEqual(filter, { _id: bookingId, driver: driverId, bookingStatus: 'requested' });
      assert.equal(update.$set.bookingStatus, 'awaiting_payment');
      assert.ok(update.$set.paymentDeadline > new Date());
      return { matchedCount: 1 };
    } },
  });
  assert.equal((await respondToRideRequest(bookingId, 'accept')).status, 200);
});

test('ride chat refuses reads from accounts outside the booking', async () => {
  const access = loadSource('lib/rideChatAccess.ts', {
    '@/auth': { auth: async () => ({ user: { id: riderId } }) },
    '@/lib/db': connect,
    '@/models/booking.model': { findOne: query => {
      assert.deepEqual(query, { _id: bookingId, $or: [{ user: riderId }, { driver: riderId }] });
      return select(null);
    } },
  });
  const chat = loadSource('app/api/chat/get-all/route.ts', {
    '@/lib/rideChatAccess': access,
    '@/models/chatMessage.model': { find: () => assert.fail('Unauthorized reads should stop before querying messages') },
  });
  assert.equal((await chat.POST(json('api/chat/get-all', { bookingId }))).status, 404);
});

test('Gemini reply draft contract uses a server header and disables redirects', async t => {
  const env = { GEMINI_API_URL: process.env.GEMINI_API_URL, GEMINI_API_KEY: process.env.GEMINI_API_KEY };
  t.after(() => {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent?key=old-placeholder';
  process.env.GEMINI_API_KEY = 'example-provider-placeholder';
  const draft = JSON.stringify({ suggestions: ['I will wait here.', 'Thanks for the update.', 'I am at the entrance.'] });
  const ai = loadSource('app/api/chat/ai-suggestions/route.ts', {
    axios: { post: async (url, body, options) => {
      assert.equal(new URL(url).searchParams.has('key'), false);
      assert.equal(options.headers['x-goog-api-key'], process.env.GEMINI_API_KEY);
      assert.equal(options.maxRedirects, 0);
      assert.match(body.contents[0].parts[0].text, /At the main gate/);
      return { data: { candidates: [{ content: { parts: [{ text: draft }] } }] } };
    }, isAxiosError: () => false },
  });
  const response = await ai.POST(json('api/chat/ai-suggestions', { role: 'driver', lastMessage: 'At the main gate' }));
  assert.equal(response.status, 200);
  assert.equal(await response.json(), draft);
  process.env.GEMINI_API_URL = 'https://example.invalid/generateContent';
  assert.equal((await ai.POST(json('api/chat/ai-suggestions', {}))).status, 503);
});
