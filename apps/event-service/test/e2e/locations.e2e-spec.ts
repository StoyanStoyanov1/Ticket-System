import { INestApplication } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, bearer, createTestApp } from './test-app.js';

describe('Locations (e2e)', () => {
  let app: INestApplication;
  let admin: string;
  let organizer: string;
  let user: string;
  let countryId: string;
  const missingId = '00000000-0000-4000-8000-000000000000';

  beforeAll(async () => {
    app = await createTestApp();
    admin = await bearer('ADMIN');
    organizer = await bearer('ORGANIZER');
    user = await bearer('USER');
    const country = await api(app)
      .post('/admin/countries')
      .set('Authorization', admin)
      .send({ name: 'Bulgaria' })
      .expect(201);
    countryId = country.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const addCity = (token: string, name: string, country = countryId) =>
    api(app)
      .post('/cities')
      .set('Authorization', token)
      .send({ countryId: country, name });

  const approve = (token: string, id: string) =>
    api(app).post(`/admin/cities/${id}/approve`).set('Authorization', token);

  const update = (id: string, name: string) =>
    api(app)
      .put(`/admin/cities/${id}`)
      .set('Authorization', admin)
      .send({ countryId, name });

  const replace = (id: string, targetCityId: string) =>
    api(app)
      .post(`/admin/cities/${id}/replace`)
      .set('Authorization', admin)
      .send({ targetCityId });

  const cityNames = async () => {
    const response = await api(app)
      .get(`/countries/${countryId}/cities`)
      .expect(200);
    return response.body.map((city: { name: string }) => city.name);
  };

  it('keeps one country per name regardless of case', async () => {
    await api(app)
      .post('/admin/countries')
      .set('Authorization', admin)
      .send({ name: 'BULGARIA' })
      .expect(409);
  });

  it('lets only organizers and admins add cities', async () => {
    await api(app)
      .post('/cities')
      .send({ countryId, name: 'Varna' })
      .expect(401);
    await addCity(user, 'Varna').expect(403);
    await api(app)
      .get('/admin/cities')
      .set('Authorization', organizer)
      .expect(403);
  });

  it('sets the status according to the role', async () => {
    const byAdmin = await addCity(admin, 'Burgas').expect(201);
    const byOrganizer = await addCity(organizer, ' Ruse ').expect(201);

    expect(byAdmin.body.status).toBe('APPROVED');
    expect(byOrganizer.body).toMatchObject({
      name: 'Ruse',
      status: 'PENDING',
    });
  });

  it('validates the city', async () => {
    await addCity(organizer, '   ').expect(400);
    await addCity(organizer, 'Pleven', missingId).expect(404);
    await addCity(organizer, 'Vidin').expect(201);
    await addCity(organizer, 'VIDIN').expect(409);
  });

  it('approves a pending city only once', async () => {
    const city = await addCity(organizer, 'Sliven').expect(201);

    await approve(admin, city.body.id).expect(200);
    await approve(admin, city.body.id).expect(409);
    await approve(admin, missingId).expect(404);
  });

  it('fixes the name of a city', async () => {
    const city = await addCity(organizer, 'Plovdif').expect(201);
    await addCity(organizer, 'Yambol').expect(201);

    await update(city.body.id, 'yambol').expect(409);
    await update(city.body.id, 'Plovdiv').expect(200);

    expect(await cityNames()).toContain('Plovdiv');
  });

  it('moves the addresses to the right city and deletes the wrong one', async () => {
    const right = await addCity(admin, 'Sofia').expect(201);
    const wrong = await addCity(organizer, 'Sofiq').expect(201);
    const database = app.get<DataSource>(getDataSourceToken());
    await database.query(
      'INSERT INTO addresses (city_id, street, venue_name) VALUES ($1, $2, $3)',
      [wrong.body.id, 'Street 1', 'Hall'],
    );

    await replace(wrong.body.id, wrong.body.id).expect(400);
    await replace(right.body.id, wrong.body.id).expect(409);
    await replace(wrong.body.id, missingId).expect(404);
    await replace(wrong.body.id, right.body.id).expect(204);

    const addresses = await database.query('SELECT city_id FROM addresses');
    expect(addresses).toEqual([{ city_id: right.body.id }]);
    expect(await cityNames()).not.toContain('Sofiq');
  });
});
