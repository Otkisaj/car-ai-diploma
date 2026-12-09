import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { Pool } from 'pg'
import { AppModule } from '../src/app.module'
import { AllExceptionsFilter } from '../src/common/all-exceptions.filter'
import { MailService } from '../src/mail/mail.service'
import { PG_POOL } from '../src/database/database.constants'

// Smoke-тест эмулирует фронт против реальной (docker) БД: создаёт одноразового юзера и удаляет
// его в afterAll. verify/reset токены берём из MailService.sent (NODE_ENV=test, без сети).
describe('API smoke (e2e)', () => {
  let app: INestApplication
  let mail: MailService
  let pool: Pool
  let token: string
  let chatId: number

  const email = `smoke+${Date.now()}@test.local`
  const password = 'pass123456'

  const tokenFor = (type: 'verify' | 'reset') => {
    const rec = [...mail.sent].reverse().find((s) => s.to === email && s.type === type)
    if (!rec) throw new Error(`no ${type} token recorded for ${email}`)
    return rec.token
  }

  const http = () => request(app.getHttpServer())

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = moduleRef.createNestApplication()
    app.useGlobalFilters(new AllExceptionsFilter())
    await app.init()
    mail = app.get(MailService)
    pool = app.get<Pool>(PG_POOL)
  })

  afterAll(async () => {
    if (pool) await pool.query('DELETE FROM users WHERE email = $1', [email])
    if (app) await app.close()
  })

  it('register → auto-login, email unverified', async () => {
    const res = await http().post('/auth/register').send({ email, password }).expect(201)
    expect(res.body.user.email).toBe(email)
    expect(res.body.user.emailVerified).toBe(false)
    expect(typeof res.body.token).toBe('string')
    token = res.body.token
  })

  it('duplicate register → 409', async () => {
    await http().post('/auth/register').send({ email, password }).expect(409)
  })

  it('register validation: bad email → 400', async () => {
    await http().post('/auth/register').send({ email: 'nope', password }).expect(400)
  })

  it('verify email via emailed token → me.emailVerified becomes true', async () => {
    await http().post('/auth/verify-email').send({ token: tokenFor('verify') }).expect(201)
    const me = await http().get('/auth/me').set('Authorization', `Bearer ${token}`).expect(200)
    expect(me.body.emailVerified).toBe(true)
  })

  it('verify bad token → 400', async () => {
    await http().post('/auth/verify-email').send({ token: 'garbage' }).expect(400)
  })

  it('login ok; wrong password → 401 generic', async () => {
    const res = await http().post('/auth/login').send({ email, password }).expect(201)
    token = res.body.token
    await http().post('/auth/login').send({ email, password: 'wrong' }).expect(401)
  })

  it('cars search: paginated shape, defaults, empty result', async () => {
    const all = await http().post('/cars/search').send({}).expect(201)
    expect(all.body.limit).toBe(10)
    expect(all.body.page).toBe(1)
    expect(Array.isArray(all.body.docs)).toBe(true)
    expect(typeof all.body.totalDocs).toBe('number')

    const none = await http()
      .post('/cars/search')
      .send({ where: { price_zl: { greater_than: 100_000_000 } } })
      .expect(201)
    expect(none.body.totalDocs).toBe(0)
    expect(none.body.docs).toEqual([])
  })

  it('chats require auth (401 without bearer)', async () => {
    await http().get('/chats').expect(401)
  })

  it('create chat + message upsert + readback (parts round-trip)', async () => {
    const created = await http()
      .post('/chats')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'smoke' })
      .expect(201)
    chatId = created.body.id
    expect(typeof chatId).toBe('number')

    await http()
      .put(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({ messages: [{ id: 'm1', role: 'user', parts: [{ type: 'text', text: 'hi' }] }] })
      .expect(200)

    // повторный PUT: m1 обновляется (parts), m2 добавляется
    await http()
      .put(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        messages: [
          { id: 'm1', role: 'user', parts: [{ type: 'text', text: 'hi there' }] },
          { id: 'm2', role: 'assistant', parts: [{ type: 'text', text: 'reply' }] },
        ],
      })
      .expect(200)

    const msgs = await http()
      .get(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
    expect(msgs.body).toHaveLength(2)
    expect(msgs.body.map((m: { id: string }) => m.id)).toEqual(['m1', 'm2'])
    expect(msgs.body[0].parts).toEqual([{ type: 'text', text: 'hi there' }])
    expect(msgs.body[1].parts).toEqual([{ type: 'text', text: 'reply' }])

    const chats = await http().get('/chats').set('Authorization', `Bearer ${token}`).expect(200)
    expect(chats.body.some((c: { id: number }) => c.id === chatId)).toBe(true)
  })

  it('another user cannot read the chat (403)', async () => {
    const otherEmail = `smoke-other+${Date.now()}@test.local`
    const reg = await http().post('/auth/register').send({ email: otherEmail, password }).expect(201)
    await http()
      .get(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${reg.body.token}`)
      .expect(403)
    await pool.query('DELETE FROM users WHERE email = $1', [otherEmail])
  })

  it('forgot (anti-enum) → reset → login with new password', async () => {
    await http().post('/auth/forgot-password').send({ email }).expect(201)
    await http().post('/auth/forgot-password').send({ email: 'unknown@test.local' }).expect(201)

    const newPassword = 'newpass789'
    await http()
      .post('/auth/reset-password')
      .send({ token: tokenFor('reset'), password: newPassword })
      .expect(201)
    const res = await http().post('/auth/login').send({ email, password: newPassword }).expect(201)
    expect(typeof res.body.token).toBe('string')
    token = res.body.token
  })

  it('delete chat → messages gone (404)', async () => {
    await http().delete(`/chats/${chatId}`).set('Authorization', `Bearer ${token}`).expect(200)
    await http().get(`/chats/${chatId}/messages`).set('Authorization', `Bearer ${token}`).expect(404)
  })
})
