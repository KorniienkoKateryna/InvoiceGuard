/**
 * Скрипт заповнення бази даних тестовими даними.
 * Запуск: node seed.js
 *
 * Генерує реалістичний набір даних за останні 6 місяців:
 *   - 1 тестового користувача (demo@invoiceguard.ua / demo123)
 *   - 8 контрагентів (постачальників)
 *   - ~120 рахунків: регулярні щомісячні нарахування від кожного
 *     контрагента (з сезонними коливаннями комунальних), а також
 *     періодичні підозрілі (шахрайські) рахунки з високим ризиком.
 *
 * Дати (receivedAt) рівномірно розподілені по 6 місяцях, тому
 * місячний графік, теплова карта та порівняння місяців на дашборді
 * відображають повноцінну динаміку.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Vendor = require('./models/Vendor');
const Invoice = require('./models/Invoice');

const MONTHS_BACK = 6;
const now = new Date();

// ─── Допоміжні функції ───
const rnd = (min, max) => Math.random() * (max - min) + min;
const rndInt = (min, max) => Math.floor(rnd(min, max + 1));
const pick = (arr) => arr[rndInt(0, arr.length - 1)];
const round2 = (n) => Math.round(n * 100) / 100;
const DAY = 24 * 60 * 60 * 1000;

const monthsUA = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень',
                  'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];

// Дата у місяці зі зсувом offset назад від поточного
function monthDate(offset, day, hour, min) {
  const base = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  return new Date(base.getFullYear(), base.getMonth(), day, hour, min, 0);
}

// Профіль верифікації + рівень ризику за типом контрагента
function verif(type) {
  if (type === 'trusted') {
    const risk = Math.random() < 0.9 ? 'low' : 'medium';
    return { riskLevel: risk, v: { spf: 'pass', dkim: 'pass', dmarc: 'pass', trustScore: rndInt(85, 98), whitelistMatch: true } };
  }
  if (type === 'rent') {
    return { riskLevel: 'medium', v: { spf: 'pass', dkim: 'none', dmarc: 'none', trustScore: rndInt(40, 60), whitelistMatch: false } };
  }
  if (type === 'ads') {
    const risk = Math.random() < 0.7 ? 'low' : 'medium';
    return { riskLevel: risk, v: { spf: 'pass', dkim: 'pass', dmarc: 'pass', trustScore: rndInt(72, 88), whitelistMatch: false } };
  }
  // suspicious
  return { riskLevel: 'high', v: { spf: 'fail', dkim: pick(['fail', 'none']), dmarc: 'fail', trustScore: rndInt(0, 20), whitelistMatch: false } };
}

// Визначення статусу та терміновості за датами
function statusUrgency(received, due, suspicious) {
  const ageDays = (now - received) / DAY;
  if (suspicious) {
    const status = pick(['new', 'rejected', 'rejected']);
    return { status, urgency: status === 'rejected' ? 'urgent' : 'urgent' };
  }
  if (ageDays > 45) return { status: 'paid', urgency: 'paid' };
  const r = Math.random();
  const status = r < 0.35 ? 'new' : r < 0.60 ? 'reviewed' : r < 0.80 ? 'approved' : r < 0.93 ? 'paid' : 'rejected';
  let urgency;
  if (status === 'paid') urgency = 'paid';
  else if (due < now) urgency = 'overdue';
  else if ((due - now) / DAY <= 3) urgency = 'urgent';
  else urgency = 'planned';
  return { status, urgency };
}

// Формування історії змін та полів погодження/оплати для seed-даних
function buildAudit(status, received, approver, payer) {
  const plus = (d, n) => new Date(d.getTime() + n * DAY);
  const hist = [{
    at: received, action: 'created', byName: 'Система', byRole: 'system',
    toStatus: 'new', note: 'Рахунок додано (джерело: seed)',
  }];
  let approvedBy = null, approvedAt = null, rejectedBy = null, rejectedAt = null, paidBy = null, paidAt = null;
  if (['reviewed', 'approved', 'paid'].includes(status)) {
    const rAt = plus(received, rndInt(1, 2));
    hist.push({ at: rAt, action: 'status_changed', byId: approver._id, byName: approver.name, byRole: approver.role, fromStatus: 'new', toStatus: 'reviewed', note: '' });
  }
  if (['approved', 'paid'].includes(status)) {
    approvedAt = plus(received, rndInt(2, 4));
    approvedBy = { id: approver._id, name: approver.name };
    hist.push({ at: approvedAt, action: 'approved', byId: approver._id, byName: approver.name, byRole: approver.role, fromStatus: 'reviewed', toStatus: 'approved', note: '' });
  }
  if (status === 'paid') {
    paidAt = plus(approvedAt || received, rndInt(1, 6));
    paidBy = { id: payer._id, name: payer.name };
    hist.push({ at: paidAt, action: 'paid', byId: payer._id, byName: payer.name, byRole: payer.role, fromStatus: 'approved', toStatus: 'paid', note: 'Оплачено бухгалтером' });
  }
  if (status === 'rejected') {
    rejectedAt = plus(received, rndInt(1, 3));
    rejectedBy = { id: approver._id, name: approver.name };
    hist.push({ at: rejectedAt, action: 'rejected', byId: approver._id, byName: approver.name, byRole: approver.role, fromStatus: 'new', toStatus: 'rejected', note: 'Рахунок відхилено' });
  }
  return { approvedBy, approvedAt, rejectedBy, rejectedAt, paidBy, paidAt, history: hist };
}

const seqCounters = {};
function nextSeq(prefix) {
  seqCounters[prefix] = (seqCounters[prefix] || 1000) + 1;
  return seqCounters[prefix];
}

// ─── Шаблони контрагентів (регулярні рахунки) ───
const defs = [
  { name: 'ТОВ "Альфа Сервіс"', edrpou: '12345678', iban: 'UA213223130000026007233566001',
    from: 'billing@alfa-service.com.ua', domain: 'alfa-service.com.ua', category: 'Послуги',
    type: 'trusted', base: 14000, vary: 2500, prefix: 'INV',
    subj: (m, y) => `Рахунок за IT-послуги за ${m} ${y}`,
    desc: (m) => `IT-підтримка та обслуговування серверів за ${m}` },

  { name: 'ТОВ "ЕнергоПостач"', edrpou: '87654321', iban: 'UA213223130000026007233566002',
    from: 'invoice@energo.ua', domain: 'energo.ua', category: 'Комунальні послуги',
    type: 'trusted', base: 8000, vary: 1500, prefix: 'ЕП', seasonal: true,
    subj: (m, y) => `Рахунок за електроенергію за ${m} ${y}`,
    desc: (m) => `Спожита електроенергія за ${m} (офісне приміщення)` },

  { name: 'ТОВ "Водоканал Сервіс"', edrpou: '99887766', iban: 'UA213223130000026007233566005',
    from: 'bill@vodokanal.ua', domain: 'vodokanal.ua', category: 'Комунальні послуги',
    type: 'trusted', base: 1800, vary: 400, prefix: 'ВД',
    subj: (m, y) => `Рахунок за водопостачання за ${m} ${y}`,
    desc: (m) => `Водопостачання та водовідведення за ${m}` },

  { name: 'ТОВ "УкрТелеком Бізнес"', edrpou: '55667788', iban: 'UA213223130000026007233566004',
    from: 'billing@ukrtelecom-biz.ua', domain: 'ukrtelecom-biz.ua', category: "Зв'язок та Інтернет",
    type: 'trusted', base: 1500, vary: 0, prefix: 'УТ',
    subj: (m, y) => `Рахунок за Інтернет за ${m} ${y}`,
    desc: (m) => `Корпоративний Інтернет (тариф Бізнес 100 Мбіт/с) за ${m}` },

  { name: 'ТОВ "Бізнес-Центр Фортуна"', edrpou: '33445566', iban: 'UA213223130000026007233566010',
    from: 'rent@fortuna-bc.com.ua', domain: 'fortuna-bc.com.ua', category: 'Оренда',
    type: 'rent', base: 42500, vary: 0, prefix: 'ОР',
    subj: (m, y) => `Рахунок за оренду офісу за ${m} ${y}`,
    desc: (m) => `Оренда офісного приміщення (85 м²) за ${m}` },

  { name: 'ПП "ОфісМаркет"', edrpou: '11223344', iban: 'UA213223130000026007233566003',
    from: 'orders@ofismarket.com.ua', domain: 'ofismarket.com.ua', category: 'Закупівля товарів',
    type: 'trusted', base: 3000, vary: 1800, prefix: 'ОМ', perMonth: 2, skipProb: 0.3,
    subj: (m, y) => `Рахунок на канцтовари за ${m} ${y}`,
    desc: (m) => `Канцелярські товари: папір A4, тонер, витратні матеріали (${m})` },

  { name: 'Google LLC', edrpou: '', iban: '',
    from: 'noreply@ads.google.com', domain: 'ads.google.com', category: 'Реклама',
    type: 'ads', base: 380, vary: 120, prefix: 'GADS', usd: true,
    subj: (m, y) => `Google Ads invoice — ${m} ${y}`,
    desc: (m) => `Google Ads — рекламна кампанія за ${m}` },

  { name: 'ТОВ "Нова Пошта"', edrpou: '22113355', iban: 'UA213223130000026007233566006',
    from: 'invoice@novaposhta.ua', domain: 'novaposhta.ua', category: 'Транспорт',
    type: 'trusted', base: 1200, vary: 900, prefix: 'НП', perMonth: 4,
    subj: (m, y) => `Рахунок за послуги доставки за ${m} ${y}`,
    desc: (m) => `Логістика та доставка відправлень за ${m}` },

  { name: 'ТОВ "Клінінг Плюс"', edrpou: '44556677', iban: 'UA213223130000026007233566007',
    from: 'invoice@cleaning-plus.com.ua', domain: 'cleaning-plus.com.ua', category: 'Послуги',
    type: 'trusted', base: 4500, vary: 800, prefix: 'КЛ',
    subj: (m, y) => `Рахунок за клінінгові послуги за ${m} ${y}`,
    desc: (m) => `Прибирання офісних приміщень за ${m}` },

  { name: 'ТОВ "ПаливоТрейд"', edrpou: '66778899', iban: 'UA213223130000026007233566008',
    from: 'billing@palivo-trade.ua', domain: 'palivo-trade.ua', category: 'Транспорт',
    type: 'trusted', base: 6000, vary: 2500, prefix: 'ПТ', perMonth: 2,
    subj: (m, y) => `Рахунок за пальне за ${m} ${y}`,
    desc: (m) => `Паливо для службового автотранспорту за ${m}` },

  { name: 'SoftServe Cloud', edrpou: '', iban: '',
    from: 'billing@softserve-cloud.com', domain: 'softserve-cloud.com', category: "Зв'язок та Інтернет",
    type: 'ads', base: 250, vary: 80, prefix: 'SC', usd: true,
    subj: (m, y) => `Cloud subscription invoice — ${m} ${y}`,
    desc: (m) => `Хмарна підписка (SaaS), сервери та сховище за ${m}` },

  { name: 'ТОВ "ПравоКонсалт"', edrpou: '77889900', iban: 'UA213223130000026007233566009',
    from: 'office@pravokonsalt.com.ua', domain: 'pravokonsalt.com.ua', category: 'Послуги',
    type: 'trusted', base: 9000, vary: 3000, prefix: 'ЮР', perMonth: 2, skipProb: 0.3,
    subj: (m, y) => `Рахунок за юридичні послуги за ${m} ${y}`,
    desc: (m) => `Юридичний супровід та консультації за ${m}` },
];

// ─── Шаблони підозрілих (шахрайських) рахунків ───
const suspiciousDefs = [
  { name: 'Unknown Company LLC', from: 'invoice@suspicious-domain.xyz', category: 'Інше',
    usd: true, base: 45000, prefix: 'SUS',
    subj: () => 'URGENT: Invoice — Immediate Payment Required',
    desc: () => 'Підозрілий лист: вимога негайної оплати на новий рахунок (можлива BEC-атака)',
    raw: 'Dear Partner, please transfer the funds immediately to our updated bank account.' },
  { name: 'Нова Пошта (підроблений)', from: 'dispatch@novaposhta-fake.com', category: 'Транспорт',
    usd: false, base: 125000, prefix: 'SUS',
    subj: () => 'Рахунок за доставку — НОВІ банківські реквізити',
    desc: () => 'Підозрілий рахунок: зміна реквізитів, нетипово велика сума',
    raw: 'УВАГА: змінились банківські реквізити! Терміново оплатіть рахунок на новий рахунок.' },
  { name: 'ТОВ "Альфа Сервіс" (фейк)', from: 'finance@alfa-service.support', category: 'Послуги',
    usd: false, base: 38000, prefix: 'SUS',
    subj: () => 'Рахунок-фактура (оновлені реквізити)',
    desc: () => 'Імітація відомого контрагента з іншого домену (spoofing)',
    raw: 'Звертаємо увагу: у нас змінились реквізити. Просимо оплатити на новий рахунок.' },
  { name: 'Billing Department', from: 'billing@account-update.top', category: 'Інше',
    usd: true, base: 9800, prefix: 'SUS',
    subj: () => 'Final Notice: Overdue Payment',
    desc: () => 'Фішинговий лист із погрозою блокування акаунта',
    raw: 'Your account is overdue. Pay now to avoid suspension of services.' },
];

async function seed() {
  await connectDB();
  console.log('Підключено до MongoDB');

  await User.deleteMany({});
  await Vendor.deleteMany({});
  await Invoice.deleteMany({});
  console.log('Існуючі дані видалено');

  // ─── Користувач ───
  const user = await User.create({
    email: 'demo@invoiceguard.ua', passwordHash: 'demo123', name: 'Адміністратор Демо', role: 'admin',
    mailSettings: { host: 'imap.gmail.com', port: 993, user: 'demo@invoiceguard.ua', password: '', tls: true },
  });
  const chief = await User.create({
    email: 'chief@invoiceguard.ua', passwordHash: 'chief123', name: 'Коваленко Ірина (гол. бухгалтер)', role: 'chief_accountant',
  });
  const accountants = await User.create([
    { email: 'buh@invoiceguard.ua', passwordHash: 'buh123', name: 'Шевченко Олег (бухгалтер)', role: 'accountant' },
    { email: 'buh2@invoiceguard.ua', passwordHash: 'buh123', name: 'Бондаренко Марія (бухгалтер)', role: 'accountant' },
  ]);
  const approver = chief;
  const pickPayer = () => pick(accountants);
  console.log('Створено 4 користувачів: admin (demo) / chief / 2 accountants');

  // ─── Контрагенти ───
  const vendors = await Vendor.create(defs.map((d) => ({
    name: d.name, edrpou: d.edrpou, iban: d.iban,
    emailDomains: d.domain ? [d.domain] : [],
    trusted: d.type === 'trusted' || d.type === 'rent',
    category: d.category, userId: user._id,
  })));
  console.log(`Створено ${vendors.length} контрагентів`);

  // ─── Генерація рахунків за 6 місяців ───
  const invoices = [];

  for (let off = MONTHS_BACK - 1; off >= 0; off--) {
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const vend = vendors[i];
      const times = def.perMonth || 1;
      for (let t = 0; t < times; t++) {
        if (def.skipProb && Math.random() < def.skipProb) continue;

        const maxDay = (off === 0) ? Math.max(1, Math.min(now.getDate(), 28)) : 28;
        const received = monthDate(off, rndInt(1, maxDay), rndInt(8, 19), rndInt(0, 59));
        const due = new Date(received.getTime() + rndInt(7, 21) * DAY);

        let amount = def.base + (def.vary ? rnd(-def.vary, def.vary) : 0);
        if (def.seasonal) {
          const mo = received.getMonth();
          if ([11, 0, 1].includes(mo)) amount *= 1.4;        // зима — більше
          else if ([5, 6, 7].includes(mo)) amount *= 0.8;    // літо — менше
        }
        amount = def.usd ? round2(amount) : Math.round(amount);

        const mName = monthsUA[received.getMonth()];
        const yr = received.getFullYear();
        const { status, urgency } = statusUrgency(received, due, false);
        const ver = verif(def.type);
        const aud = buildAudit(status, received, approver, pickPayer());

        invoices.push({
          userId: user._id, vendorId: vend._id,
          emailSubject: def.subj(mName, yr), emailFrom: def.from,
          emailDate: received, receivedAt: received,
          rawEmail: `${def.desc(mName)}. Сума до сплати: ${amount} ${def.usd ? 'USD' : 'грн'}.`,
          amount, currency: def.usd ? 'USD' : 'UAH',
          dueDate: due, description: def.desc(mName),
          invoiceNumber: `${def.prefix}-${nextSeq(def.prefix)}`,
          vendorName: def.name, vendorEdrpou: def.edrpou, vendorIban: def.iban,
          category: def.category, urgency, riskLevel: ver.riskLevel, status,
          createdVia: 'seed', approvedBy: aud.approvedBy, approvedAt: aud.approvedAt, rejectedBy: aud.rejectedBy, rejectedAt: aud.rejectedAt, paidBy: aud.paidBy, paidAt: aud.paidAt, history: aud.history,
          verification: ver.v,
          detection: { confidence: rndInt(80, 100), score: rndInt(8, 20), matchedKeywords: ['рахунок', 'до сплати'], matchedPatterns: ['Amount'] },
        });
      }
    }

    // Підозрілі рахунки — 1-2 майже щомісяця
    const susCount = (Math.random() < 0.55 ? 2 : 1);
    for (let sc = 0; sc < susCount; sc++) {
      const s = pick(suspiciousDefs);
      const maxDay = (off === 0) ? Math.max(1, Math.min(now.getDate(), 28)) : 28;
      const received = monthDate(off, rndInt(1, maxDay), rndInt(8, 22), rndInt(0, 59));
      const due = new Date(received.getTime() + rndInt(1, 4) * DAY);
      const amount = s.usd ? round2(s.base * rnd(0.7, 1.3)) : Math.round(s.base * rnd(0.7, 1.3));
      const mName = monthsUA[received.getMonth()];
      const { status, urgency } = statusUrgency(received, due, true);
      const ver = verif('suspicious');
      const aud = buildAudit(status, received, approver, pickPayer());
      invoices.push({
        userId: user._id, vendorId: null,
        emailSubject: s.subj(), emailFrom: s.from,
        emailDate: received, receivedAt: received,
        rawEmail: s.raw,
        amount, currency: s.usd ? 'USD' : 'UAH',
        dueDate: due, description: s.desc(),
        invoiceNumber: `${s.prefix}-${nextSeq(s.prefix)}`,
        vendorName: s.name, vendorEdrpou: '', vendorIban: '',
        category: s.category, urgency, riskLevel: ver.riskLevel, status,
        verification: ver.v,
        detection: { confidence: rndInt(60, 95), score: rndInt(5, 14), matchedKeywords: ['invoice', 'payment'], matchedPatterns: ['Amount'] },
      });
    }
  }

  const created = await Invoice.create(invoices);
  console.log(`Створено ${created.length} рахунків`);

  // ─── Підсумкова статистика ───
  const byStatus = {}, byRisk = {};
  created.forEach((inv) => {
    byStatus[inv.status] = (byStatus[inv.status] || 0) + 1;
    byRisk[inv.riskLevel] = (byRisk[inv.riskLevel] || 0) + 1;
  });
  const dates = created.map((i) => i.receivedAt).sort((a, b) => a - b);

  console.log('\n✅ Seed завершено успішно!');
  console.log('─────────────────────────────────');
  console.log(`Період даних: ${dates[0].toISOString().slice(0, 10)} … ${dates[dates.length - 1].toISOString().slice(0, 10)}`);
  console.log(`За статусом:  ${JSON.stringify(byStatus)}`);
  console.log(`За ризиком:   ${JSON.stringify(byRisk)}`);
  console.log('Кожен рахунок містить історію змін (history): створення → погодження/відхилення → оплата.');
  console.log('─────────────────────────────────');
  console.log('Акаунти для входу:');
  console.log('  Адміністратор:   demo@invoiceguard.ua  / demo123');
  console.log('  Гол. бухгалтер:  chief@invoiceguard.ua / chief123');
  console.log('  Бухгалтер:       buh@invoiceguard.ua   / buh123');
  console.log('  Бухгалтер:       buh2@invoiceguard.ua  / buh123');
  console.log('─────────────────────────────────\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Помилка seed:', err);
  process.exit(1);
});
