import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdminMetrics,
  formatRouteHash,
  generateReferenceId,
  parseHashRoute,
  validateAppointment,
  validateContactForm,
} from './hospital';
import { AppointmentRecord, ContactMessageRecord } from '../data/hospital';

test('parseHashRoute handles valid routes and falls back to home', () => {
  assert.equal(parseHashRoute('#doctors'), 'doctors');
  assert.equal(parseHashRoute('#/departments'), 'departments');
  assert.equal(parseHashRoute('#appointment?ref=hero'), 'appointment');
  assert.equal(parseHashRoute('#ADMIN'), 'admin');
  assert.equal(parseHashRoute(''), 'home');
  assert.equal(parseHashRoute('#unknown-route'), 'home');
  assert.equal(formatRouteHash('registration'), '#registration');
});

test('validateAppointment rejects missing fields, bad phone, and past dates', () => {
  const bad = validateAppointment(
    { name: 'A', phone: '123', department: '', preferredDate: '2020-01-01', notes: '' },
    '2026-12-29'
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.department);
  assert.ok(bad.errors.preferredDate);

  const ok = validateAppointment(
    {
      name: 'Imran Siddiqui',
      phone: '+91 94576 05483',
      department: 'General Medicine',
      preferredDate: '2026-12-30',
      notes: 'Morning slot preferred',
    },
    '2026-12-29'
  );
  assert.equal(ok.valid, true);
  assert.equal(Object.keys(ok.errors).length, 0);
});

test('validateContactForm validates message length and phone', () => {
  const invalid = validateContactForm({
    name: '',
    phone: '99',
    subject: 'Complaint',
    message: 'Too short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.message);

  const valid = validateContactForm({
    name: 'Farhana Begum',
    phone: '9068979904',
    subject: 'Billing Estimate',
    message: 'Could reception confirm consultation estimate for antenatal visit?',
  });
  assert.equal(valid.valid, true);
});

test('computeAdminMetrics calculates accurate counts from live records', () => {
  const appointments: AppointmentRecord[] = [
    {
      id: 'RCH-101',
      name: 'Test 1',
      phone: '9457605483',
      department: 'Surgery',
      preferredDate: '2026-12-29',
      notes: '',
      status: 'Confirmed',
      createdAt: 'Today',
    },
    {
      id: 'RCH-102',
      name: 'Test 2',
      phone: '9068979904',
      department: 'General Medicine',
      preferredDate: '2026-12-31',
      notes: '',
      status: 'Scheduled',
      createdAt: 'Today',
    },
    {
      id: 'RCH-103',
      name: 'Test 3',
      phone: '9068979904',
      department: 'Pharmacy',
      preferredDate: '2027-01-05',
      notes: '',
      status: 'Scheduled',
      createdAt: 'Today',
    },
  ];
  const messages: ContactMessageRecord[] = [
    {
      id: 'MSG-1',
      name: 'Sender 1',
      phone: '9457605483',
      subject: 'General Enquiry',
      message: 'Checking diagnostic hours',
      status: 'Open',
      createdAt: 'Today',
    },
    {
      id: 'MSG-2',
      name: 'Sender 2',
      phone: '9068979904',
      subject: 'Complaint',
      message: 'Waiting room feedback resolved',
      status: 'Reviewed',
      createdAt: 'Yesterday',
    },
  ];
  const metrics = computeAdminMetrics(appointments, messages, '2026-12-29');
  assert.equal(metrics.todayAppointments, 1);
  assert.equal(metrics.activeDoctors, 7);
  assert.equal(metrics.patientsThisMonth, 2);
  assert.equal(metrics.pendingMessages, 1);
  assert.equal(generateReferenceId('RCH', 4), 'RCH-105');
});
