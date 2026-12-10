const http = require('http');
const supertest = require('supertest');
const { io: Client } = require('socket.io-client');
const app = require('../app');
const initSockets = require('../sockets');
const { startDb, stopDb, clearDb, register, authed } = require('./helpers');

let server;
let url;
const request = supertest(app);

beforeAll(async () => {
  await startDb();
  server = http.createServer(app);
  initSockets(server);
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});
afterAll(async () => { server.close(); await stopDb(); });
beforeEach(clearDb);

const connect = (token) =>
  new Promise((resolve, reject) => {
    const s = Client(url, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => setTimeout(() => resolve(s), 150)); // give the server time to join rooms
    s.on('connect_error', reject);
  });
const waitFor = (socket, event) => new Promise((resolve) => socket.once(event, resolve));

test('rejects sockets without a valid token', async () => {
  await expect(connect('bad-token')).rejects.toThrow();
});

test('members get live bug, comment, notification and activity events; outsiders do not', async () => {
  const admin = await register(request, 'Alice', 'alice@x.com');
  const dev = await register(request, 'Dan', 'dan@x.com');
  const outsider = await register(request, 'Olly', 'olly@x.com');
  const project = (await authed(request.post('/api/projects'), admin.token).send({ name: 'Live', members: [dev.user._id] })).body.project;

  const devSocket = await connect(dev.token);
  const outSocket = await connect(outsider.token);
  const leaked = jest.fn();
  outSocket.on('bug:created', leaked);

  const bugEvent = waitFor(devSocket, 'bug:created');
  const noteEvent = waitFor(devSocket, 'notification:new');
  const activityEvent = waitFor(devSocket, 'activity:new');
  const bug = (await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Realtime bug', description: 'desc', assignee: dev.user._id })).body.bug;

  expect((await bugEvent).title).toBe('Realtime bug');
  expect((await noteEvent).message).toMatch(/assigned you/);
  expect((await activityEvent).message).toMatch(/Realtime bug/);

  const commentEvent = waitFor(devSocket, 'comment:created');
  await authed(request.post('/api/comments'), admin.token).send({ targetType: 'bug', target: bug._id, text: 'hello' });
  expect((await commentEvent).text).toBe('hello');

  await new Promise((r) => setTimeout(r, 200));
  expect(leaked).not.toHaveBeenCalled();
  devSocket.close();
  outSocket.close();
});
