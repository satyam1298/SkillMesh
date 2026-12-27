import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-infrapulse-secret';

let mongod;
let app;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

async function registerSre(email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Engineer', email, password: 'Password123' });
  assert.equal(res.status, 201);
  return res.body;
}

describe('InfraPulse end-to-end control plane API', () => {
  it('models topology, blocks cycles, correlates deploys with incidents, computes MTTR, and generates postmortems', async () => {
    const { token } = await registerSre('sre@test.com');
    const auth = `Bearer ${token}`;

    const dbRes = await request(app)
      .post('/api/topology/services')
      .set('Authorization', auth)
      .send({ name: 'orders-db', provider: 'aws', runtime: 'rds', tier: 'critical', monthlyCostUsd: 900 });
    assert.equal(dbRes.status, 201);
    const dbId = dbRes.body.serviceId;

    const apiRes = await request(app)
      .post('/api/topology/services')
      .set('Authorization', auth)
      .send({ name: 'orders-api', provider: 'aws', runtime: 'kubernetes', tier: 'critical', monthlyCostUsd: 500 });
    const apiId = apiRes.body.serviceId;

    // orders-api DEPENDS ON orders-db
    const edgeOk = await request(app)
      .post('/api/topology/edges')
      .set('Authorization', auth)
      .send({ fromService: apiId, toService: dbId, protocol: 'database' });
    assert.equal(edgeOk.status, 201);

    // Reverse edge creates cycle -> blocked
    const cycle = await request(app)
      .post('/api/topology/edges')
      .set('Authorization', auth)
      .send({ fromService: dbId, toService: apiId });
    assert.equal(cycle.status, 400);

    // Deploy on upstream db
    const dep = await request(app)
      .post('/api/deployments')
      .set('Authorization', auth)
      .send({ serviceId: dbId, version: 'pg-16.5', environment: 'prod', changeSize: 'large', hasRollbackPlan: false });
    assert.equal(dep.status, 201);
    assert.ok(dep.body.riskScore >= 60);

    // Open incident on orders-api -> auto-correlates upstream orders-db deploy!
    const inc = await request(app)
      .post('/api/incidents')
      .set('Authorization', auth)
      .send({ serviceId: apiId, title: 'Checkout timeouts observed', severity: 'sev1' });
    assert.equal(inc.status, 201);
    const incObj = inc.body.incidents[0];
    assert.ok(incObj.suspectedDeployment);
    assert.equal(incObj.suspectedDeployment.version, 'pg-16.5');

    // Resolve incident -> calculates MTTR & restores health
    const resolve = await request(app)
      .patch(`/api/incidents/${incObj.id}`)
      .set('Authorization', auth)
      .send({ status: 'resolved', rootCause: 'Upstream DB schema migration lock' });
    assert.equal(resolve.status, 200);
    assert.ok(resolve.body.incidents[0].mttrMinutes >= 1);

    // Postmortem markdown generation
    const pm = await request(app)
      .get(`/api/incidents/${incObj.id}/postmortem`)
      .set('Authorization', auth);
    assert.equal(pm.status, 200);
    assert.ok(pm.body.markdown.includes('# Postmortem:'));
    assert.ok(pm.body.markdown.includes('pg-16.5'));

    // SRE cannot delete service (admin only)
    const forbidden = await request(app)
      .delete(`/api/topology/services/${apiId}`)
      .set('Authorization', auth);
    assert.equal(forbidden.status, 403);
  });
});
