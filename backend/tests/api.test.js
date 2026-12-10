const supertest = require('supertest');
const app = require('../app');
const { startDb, stopDb, clearDb, register, authed } = require('./helpers');

const request = supertest(app);

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

async function setup() {
  const admin = await register(request, 'Alice Admin', 'alice@example.com');
  const dev = await register(request, 'Dan Dev', 'dan@example.com');
  const outsider = await register(request, 'Olly Outsider', 'olly@example.com');
  const proj = await authed(request.post('/api/projects'), admin.token).send({ name: 'Apollo', members: [dev.user._id] });
  return { admin, dev, outsider, project: proj.body.project };
}

describe('Authentication', () => {
  test('registers, hides the password and makes the first user admin', async () => {
    const first = await request.post('/api/auth/register').send({ name: 'First', email: 'first@x.com', password: 'password123' });
    expect(first.status).toBe(201);
    expect(first.body.token).toBeDefined();
    expect(first.body.user.role).toBe('admin');
    expect(first.body.user.password).toBeUndefined();
    const second = await request.post('/api/auth/register').send({ name: 'Second', email: 'second@x.com', password: 'password123' });
    expect(second.body.user.role).toBe('developer');
  });

  test('rejects duplicate email (409) and weak input (400)', async () => {
    await register(request, 'A User', 'a@x.com');
    const dup = await request.post('/api/auth/register').send({ name: 'A User', email: 'a@x.com', password: 'password123' });
    expect(dup.status).toBe(409);
    const bad = await request.post('/api/auth/register').send({ name: 'A', email: 'nope', password: '123' });
    expect(bad.status).toBe(400);
    expect(bad.body.details.length).toBeGreaterThan(0);
  });

  test('login succeeds with the right password and fails otherwise', async () => {
    await register(request, 'A User', 'a@x.com');
    const ok = await request.post('/api/auth/login').send({ email: 'a@x.com', password: 'password123' });
    expect(ok.status).toBe(200);
    const bad = await request.post('/api/auth/login').send({ email: 'a@x.com', password: 'wrong-password' });
    expect(bad.status).toBe(401);
  });

  test('protected routes need a valid token', async () => {
    expect((await request.get('/api/projects')).status).toBe(401);
    expect((await request.get('/api/projects').set('Authorization', 'Bearer garbage')).status).toBe(401);
    const { token } = await register(request, 'A User', 'a@x.com');
    expect((await authed(request.get('/api/auth/me'), token)).status).toBe(200);
  });
});

describe('Projects and role-based access', () => {
  test('only admins can create projects; developers only see their own', async () => {
    const { admin, dev, outsider, project } = await setup();
    const denied = await authed(request.post('/api/projects'), dev.token).send({ name: 'Nope' });
    expect(denied.status).toBe(403);

    const devList = await authed(request.get('/api/projects'), dev.token);
    expect(devList.body.data).toHaveLength(1);
    const outList = await authed(request.get('/api/projects'), outsider.token);
    expect(outList.body.data).toHaveLength(0);
    expect((await authed(request.get(`/api/projects/${project._id}`), outsider.token)).status).toBe(403);
    expect((await authed(request.get('/api/projects'), admin.token)).body.total).toBe(1);
  });

  test('search, update and cascade delete', async () => {
    const { admin, dev, project } = await setup();
    const found = await authed(request.get('/api/projects?search=apol'), admin.token);
    expect(found.body.data).toHaveLength(1);
    const upd = await authed(request.put(`/api/projects/${project._id}`), admin.token).send({ deadline: '2030-01-01', manager: dev.user._id });
    expect(upd.status).toBe(200);
    expect(upd.body.project.manager._id).toBe(dev.user._id);
    await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Crash on save', description: 'App crashes' });
    expect((await authed(request.delete(`/api/projects/${project._id}`), dev.token)).status).toBe(403);
    expect((await authed(request.delete(`/api/projects/${project._id}`), admin.token)).status).toBe(200);
    expect((await authed(request.get('/api/bugs'), admin.token)).body.total).toBe(0);
  });
});

describe('Bugs', () => {
  test('create, assign, update with history, filter and search', async () => {
    const { admin, dev, project } = await setup();
    const create = await authed(request.post('/api/bugs'), dev.token).send({
      project: project._id, title: 'Login button broken', description: 'Nothing happens on click',
      priority: 'high', stepsToReproduce: '1. open', expectedResult: 'logs in', actualResult: 'nothing', assignee: dev.user._id,
    });
    expect(create.status).toBe(201);
    const id = create.body.bug._id;

    await authed(request.post('/api/bugs'), dev.token).send({ project: project._id, title: 'Typo in footer', description: 'Spelling', priority: 'low' });

    const upd = await authed(request.put(`/api/bugs/${id}`), dev.token).send({ status: 'in_progress', priority: 'critical' });
    expect(upd.status).toBe(200);
    const fields = upd.body.bug.history.map((h) => h.field).sort();
    expect(fields).toEqual(['priority', 'status']);

    expect((await authed(request.get('/api/bugs?priority=critical'), admin.token)).body.data).toHaveLength(1);
    expect((await authed(request.get('/api/bugs?status=open'), admin.token)).body.data).toHaveLength(1);
    expect((await authed(request.get('/api/bugs?search=footer'), admin.token)).body.data).toHaveLength(1);
    expect((await authed(request.get('/api/bugs?assignee=me'), dev.token)).body.data).toHaveLength(1);
    expect((await authed(request.get('/api/bugs?assignee=unassigned'), dev.token)).body.data).toHaveLength(1);
    const paged = await authed(request.get('/api/bugs?limit=1&page=2'), admin.token);
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.pages).toBe(2);
  });

  test('rejects non-member assignee, outsiders and invalid enums', async () => {
    const { admin, outsider, project } = await setup();
    const bad = await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Some bug', description: 'desc', assignee: outsider.user._id });
    expect(bad.status).toBe(400);
    const out = await authed(request.post('/api/bugs'), outsider.token).send({ project: project._id, title: 'Some bug', description: 'desc' });
    expect(out.status).toBe(403);
    const invalid = await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Some bug', description: 'desc', priority: 'urgent' });
    expect(invalid.status).toBe(400);
    expect((await authed(request.get('/api/bugs/not-an-id'), admin.token)).status).toBe(400);
  });

  test('only reporter or lead can delete', async () => {
    const { admin, dev, project } = await setup();
    const bug = (await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Admin bug', description: 'desc' })).body.bug;
    expect((await authed(request.delete(`/api/bugs/${bug._id}`), dev.token)).status).toBe(403);
    expect((await authed(request.delete(`/api/bugs/${bug._id}`), admin.token)).status).toBe(200);
  });
});

describe('Tasks, comments, notifications, dashboard', () => {
  test('task status drives completion percentage', async () => {
    const { admin, dev, project } = await setup();
    const task = (await authed(request.post('/api/tasks'), admin.token).send({ project: project._id, title: 'Build API', assignee: dev.user._id, deadline: '2030-05-01' })).body.task;
    expect(task.completion).toBe(0);
    const done = await authed(request.put(`/api/tasks/${task._id}`), dev.token).send({ status: 'done' });
    expect(done.body.task.completion).toBe(100);
    const partial = await authed(request.put(`/api/tasks/${task._id}`), dev.token).send({ status: 'in_progress', completion: 40 });
    expect(partial.body.task.completion).toBe(40);
  });

  test('comments are stored, listed and notify the assignee', async () => {
    const { admin, dev, outsider, project } = await setup();
    const bug = (await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Bug one', description: 'desc', assignee: dev.user._id })).body.bug;
    const c = await authed(request.post('/api/comments'), admin.token).send({ targetType: 'bug', target: bug._id, text: 'Please take a look' });
    expect(c.status).toBe(201);
    const list = await authed(request.get(`/api/comments?targetType=bug&target=${bug._id}`), dev.token);
    expect(list.body.data).toHaveLength(1);
    expect((await authed(request.get(`/api/comments?targetType=bug&target=${bug._id}`), outsider.token)).status).toBe(403);

    const notes = await authed(request.get('/api/notifications'), dev.token);
    expect(notes.body.unread).toBeGreaterThanOrEqual(2); // project added + bug assigned (+ comment)
    await authed(request.patch('/api/notifications/read-all'), dev.token);
    expect((await authed(request.get('/api/notifications'), dev.token)).body.unread).toBe(0);
  });

  test('dashboard aggregates come from the database', async () => {
    const { admin, dev, project } = await setup();
    await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Bug A', description: 'desc', priority: 'high', assignee: dev.user._id });
    const b = (await authed(request.post('/api/bugs'), admin.token).send({ project: project._id, title: 'Bug B', description: 'desc' })).body.bug;
    await authed(request.put(`/api/bugs/${b._id}`), admin.token).send({ status: 'resolved' });
    await authed(request.post('/api/tasks'), admin.token).send({ project: project._id, title: 'Task A', status: 'in_progress', assignee: dev.user._id });

    const res = await authed(request.get('/api/dashboard'), dev.token);
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({ totalProjects: 1, totalBugs: 2, openBugs: 1, resolvedBugs: 1, inProgressTasks: 1, assignedTasks: 1 });
    expect(res.body.bugsByPriority.high).toBe(1);
    expect(res.body.recentActivities.length).toBeGreaterThan(0);
    expect(res.body.projectProgress[0].progress).toBe(33); // 1 of 3 work items finished
  });
});

describe('Misc', () => {
  test('health check and 404 JSON', async () => {
    expect((await request.get('/api/health')).body.status).toBe('ok');
    const { token } = await register(request, 'A User', 'a@x.com');
    const nf = await authed(request.get('/api/nope'), token);
    expect(nf.status).toBe(404);
    expect(nf.body.message).toMatch(/not found/i);
  });
});
