import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { accountData, addUser, doctorData, login, PASSWORD, pool, startApp, stopApp, visitor } from './helpers.js';

let admin;
let regular;
let adminId;
let regularId;

before(async () => {
  await startApp();
  adminId = await addUser('admin@example.com', 'System Admin');
  regularId = await addUser('regular@example.com');
  admin = await login('admin@example.com');
  regular = await login('regular@example.com');
});
after(stopApp);

test('visitors must log in', async () => {
  for (const path of ['/home', '/users', '/doctors', '/accounts', '/appointments', '/auth/me']) {
    assert.equal((await visitor().get(path)).status, 401, path);
  }
});

test('a wrong password is refused, and too many tries are blocked', async () => {
  const person = visitor();
  for (let i = 0; i < 10; i += 1) {
    assert.equal((await person.post('/auth/login', { email: 'x@example.com', password: 'wrong' })).status, 401);
  }
  assert.equal((await person.post('/auth/login', { email: 'x@example.com', password: 'wrong' })).status, 429);
});

test('requests from other websites are blocked', async () => {
  assert.equal((await admin.post('/accounts', accountData(), {})).status, 403);
});

test('a regular user can only read users and doctors', async () => {
  const doctor = (await admin.post('/doctors', doctorData())).body;
  assert.equal((await regular.get('/doctors')).status, 200);
  assert.equal((await regular.get(`/doctors/${doctor.id}`)).status, 200);
  assert.equal((await regular.post('/doctors', doctorData())).status, 403);
  assert.equal((await regular.patch(`/doctors/${doctor.id}`, { room: '9' })).status, 403);
  assert.equal((await regular.delete(`/doctors/${doctor.id}`)).status, 403);

  assert.equal((await regular.get('/users')).status, 200);
  assert.equal((await regular.post('/users', {})).status, 403);
  assert.equal((await regular.patch(`/users/${regularId}`, { role: 'System Admin' })).status, 403);
  assert.equal((await regular.delete(`/users/${adminId}`)).status, 403);
});

test('a regular user can create, read, edit and delete accounts', async () => {
  const created = await regular.post('/accounts', accountData());
  assert.equal(created.status, 201);
  assert.equal(created.body.owner_id, regularId);
  assert.match(created.body.account_number, /^ACC-\d{6}$/);
  const path = `/accounts/${created.body.id}`;
  assert.equal((await regular.patch(path, { city: 'Beirut' })).body.city, 'Beirut');
  const history = (await regular.get(`${path}/history`)).body;
  assert.deepEqual(history[0].changes, { city: [null, 'Beirut'] });
  assert.deepEqual((await regular.delete(path)).body, { deleted: true });
  assert.equal((await regular.get(path)).status, 404);
});

test('an admin can create, edit and delete doctors and users', async () => {
  const doctor = (await admin.post('/doctors', doctorData())).body;
  assert.equal((await admin.patch(`/doctors/${doctor.id}`, { room: '5' })).body.room, '5');
  assert.deepEqual((await admin.delete(`/doctors/${doctor.id}`)).body, { deleted: true });

  const user = await admin.post('/users', { first_name: 'New', last_name: 'Person', email: 'New@Example.com', password: PASSWORD });
  assert.equal(user.status, 201);
  assert.equal(user.body.email, 'new@example.com');
  assert.equal(user.body.role, 'Regular User');
  assert.deepEqual((await admin.delete(`/users/${user.body.id}`)).body, { deleted: true });
});

test('passwords are never sent out', async () => {
  const text = JSON.stringify([(await admin.get('/users')).body, (await admin.get(`/users/${adminId}`)).body]);
  assert.ok(!text.includes('password_hash'));
});

test('bad data gives a message for each field', async () => {
  const { status, body } = await regular.post('/accounts', { email: 'nope', phone: 'abc', date_of_birth: '2020-02-31' });
  assert.equal(status, 400);
  assert.deepEqual(Object.keys(body.fields).sort(), ['date_of_birth', 'email', 'first_name', 'last_name', 'phone']);
});

test('two doctors cannot share an email', async () => {
  const data = doctorData();
  await admin.post('/doctors', data);
  const again = await admin.post('/doctors', doctorData({ email: data.email }));
  assert.equal(again.status, 409);
  assert.ok(again.body.fields.email);
});

test('search, filter, sort and pages work', async () => {
  await admin.post('/doctors', doctorData({ first_name: 'Zed', last_name: 'Aaa', specialty: 'ENT' }));
  assert.equal((await regular.get('/doctors?search=zed%20aaa')).body.total, 1);
  assert.equal((await regular.get('/doctors?specialty=ENT')).body.total, 1);
  assert.equal((await regular.get('/doctors?sort=name:asc&pageSize=1')).body.rows[0].last_name, 'Aaa');
  assert.equal((await regular.get('/doctors?sort=password:asc')).status, 400);
  assert.equal((await regular.get('/accounts?search=%25')).body.total, 0);
});

test('the last active admin cannot be removed', async () => {
  assert.equal((await admin.patch(`/users/${adminId}`, { role: 'Regular User' })).status, 409);
  assert.equal((await admin.patch(`/users/${adminId}`, { is_active: false })).status, 409);
  assert.equal((await admin.delete(`/users/${adminId}`)).status, 409);
});

test('a deactivated user is logged out right away', async () => {
  const id = await addUser('leaving@example.com');
  const person = await login('leaving@example.com');
  assert.equal((await person.get('/home')).status, 200);
  await admin.patch(`/users/${id}`, { is_active: false });
  assert.equal((await person.get('/home')).status, 401);
  const right = await visitor().post('/auth/login', { email: 'leaving@example.com', password: PASSWORD });
  assert.deepEqual([right.status, right.body.message], [403, 'User is inactive.']);
  const wrong = await visitor().post('/auth/login', { email: 'leaving@example.com', password: 'not the password' });
  assert.deepEqual([wrong.status, wrong.body.message], [401, 'Wrong email or password.']);
});

test('an admin sets and changes the password of a user', async () => {
  const data = { first_name: 'Pass', last_name: 'Word', email: 'pass@example.com' };
  assert.ok((await admin.post('/users', data)).body.fields.password);
  assert.ok((await admin.post('/users', { ...data, password: 'short' })).body.fields.password);
  const { id } = (await admin.post('/users', { ...data, password: PASSWORD })).body;
  const person = await login('pass@example.com');

  await admin.patch(`/users/${id}`, { phone: '+961 3 111 222', password: '' });
  assert.equal((await person.get('/home')).status, 200, 'an empty password changes nothing');

  await admin.patch(`/users/${id}`, { password: 'a brand new password' });
  assert.equal((await person.get('/home')).status, 401, 'the user must log in again');
  assert.equal((await person.post('/auth/login', { email: data.email, password: PASSWORD })).status, 401);
  assert.equal((await person.post('/auth/login', { email: data.email, password: 'a brand new password' })).status, 200);

  const history = JSON.stringify((await admin.get(`/users/${id}/history`)).body);
  assert.ok(history.includes('"password":[null,null]') && !history.includes('brand new') && !history.includes('hash'));
});

test('admins stay logged in when they change their own password', async () => {
  assert.equal((await admin.patch(`/users/${adminId}`, { password: PASSWORD })).status, 200);
  assert.equal((await admin.get('/home')).status, 200);
});

test('a password link works once', async () => {
  const { hashToken } = await import('../src/lib/password.js');
  const id = await addUser('forgot@example.com');
  await pool.query(`INSERT INTO password_tokens VALUES ($1, $2, now() + interval '1 hour')`, [hashToken('abc'), id]);
  const person = visitor();
  assert.equal((await person.post('/auth/set-password', { token: 'abc', password: 'short' })).status, 400);
  assert.equal((await person.post('/auth/set-password', { token: 'abc', password: 'another long one' })).status, 200);
  assert.equal((await person.post('/auth/set-password', { token: 'abc', password: 'another long one' })).status, 400);
  assert.equal((await person.post('/auth/login', { email: 'forgot@example.com', password: 'another long one' })).status, 200);
});
