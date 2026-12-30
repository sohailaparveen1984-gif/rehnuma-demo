import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminAppointmentReplyUrl,
  buildAppointmentWhatsAppUrl,
  buildContactWhatsAppUrl,
  buildCsvContent,
  escapeCsvCell,
  normalizeWhatsAppDigits,
} from './whatsapp.ts';

test('normalizeWhatsAppDigits normalizes Indian 10-digit and country-prefixed numbers', () => {
  assert.equal(normalizeWhatsAppDigits('9457605483'), '919457605483');
  assert.equal(normalizeWhatsAppDigits('+91 94576 05483'), '919457605483');
  assert.equal(normalizeWhatsAppDigits('09457605483'), '919457605483');
  assert.equal(normalizeWhatsAppDigits('12345'), '');
});

test('buildAppointmentWhatsAppUrl creates safe wa.me link with encoded reference and patient details', () => {
  const url = buildAppointmentWhatsAppUrl(
    {
      id: 'RCH-123456',
      name: 'Ayesha Khan',
      phone: '+91 9876543210',
      department: 'Maternity & Gynaecology',
      preferredDate: '2027-01-15',
      notes: 'Morning slot preferred',
    },
    '919457605483'
  );
  assert.ok(url.startsWith('https://wa.me/919457605483?text='));
  assert.ok(url.includes('RCH-123456'));
  assert.ok(url.includes('Ayesha%20Khan'));
});

test('buildContactWhatsAppUrl and buildAdminAppointmentReplyUrl target right recipient numbers', () => {
  const contactUrl = buildContactWhatsAppUrl(
    {
      id: 'MSG-200',
      name: 'Rahul',
      phone: '9876543210',
      subject: 'Billing Estimate',
      message: 'Need ECG fee details please.',
    },
    '919068979904'
  );
  assert.ok(contactUrl.startsWith('https://wa.me/919068979904?text='));

  const replyUrl = buildAdminAppointmentReplyUrl({
    id: 'RCH-123',
    name: 'Imran',
    phone: '9876543210',
    department: 'General Medicine',
    preferredDate: '2027-01-20',
    status: 'Confirmed',
  });
  assert.ok(replyUrl.startsWith('https://wa.me/919876543210?text='));
  assert.ok(replyUrl.includes('ACCEPTED'));

  const rejectedReplyUrl = buildAdminAppointmentReplyUrl({
    id: 'RCH-124',
    name: 'Imran',
    phone: '9876543210',
    department: 'General Medicine',
    preferredDate: '2027-01-20',
    status: 'Rejected',
  });
  assert.ok(rejectedReplyUrl.startsWith('https://wa.me/919876543210?text='));
  assert.ok(rejectedReplyUrl.includes('REJECTED'));
});

test('buildAppointmentWhatsAppUrl includes verified Accept and Reject owner action links', () => {
  const url = buildAppointmentWhatsAppUrl(
    {
      id: 'RCH-555555',
      name: 'Zara Begum',
      phone: '+91 9876543210',
      department: 'Maternity & Gynaecology',
      preferredDate: '2027-02-01',
      notes: '',
    },
    '919457605483',
    {
      acceptUrl: 'https://example.com/api/appointments/decision?ref=RCH-555555&action=accept',
      rejectUrl: 'https://example.com/api/appointments/decision?ref=RCH-555555&action=reject',
    }
  );
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('ACCEPT registration: https://example.com/api/appointments/decision?ref=RCH-555555&action=accept'));
  assert.ok(decoded.includes('REJECT registration: https://example.com/api/appointments/decision?ref=RCH-555555&action=reject'));
});

test('escapeCsvCell and buildCsvContent neutralize spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(escapeCsvCell('+919457605483'), '"\'+919457605483"');
  assert.equal(escapeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(escapeCsvCell('Safe Value'), '"Safe Value"');
  const csv = buildCsvContent(['Ref', 'Name'], [['RCH-1', 'Alice']]);
  assert.equal(csv, '"Ref","Name"\r\n"RCH-1","Alice"');
});
