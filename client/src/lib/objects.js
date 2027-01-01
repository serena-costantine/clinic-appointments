import {
  ACCOUNT_STATUSES, APPOINTMENT_STATUSES, APPOINTMENT_TYPES, BLOOD_TYPES, GENDERS, ROLES, SPECIALTIES,
} from '../../../shared/options.js';

// Describes every object. The list, record and form pages are all built from this.

const yesNo = [['true', 'Active'], ['false', 'Inactive']];

export const objects = {
  accounts: {
    key: 'accounts', one: 'Account', many: 'Accounts', color: 'bg-account', icon: 'account',
    adminOnly: false,
    number: 'account_number',
    searchHint: 'Name, email, phone or number',
    columns: [
      { name: 'name', label: 'Name', sort: 'name', link: true },
      { name: 'account_number', label: 'Number', sort: 'account_number' },
      { name: 'phone', label: 'Phone', type: 'phone' },
      { name: 'email', label: 'Email', sort: 'email', type: 'email' },
      { name: 'city', label: 'City', sort: 'city' },
      { name: 'status', label: 'Status', sort: 'status', type: 'badge' },
    ],
    filters: [{ name: 'status', label: 'Status', options: ACCOUNT_STATUSES }],
    highlights: ['phone', 'email', 'status', 'owner_id'],
    sections: [
      { title: 'Client', fields: [
        { name: 'first_name', label: 'First name', required: true },
        { name: 'last_name', label: 'Last name', required: true },
        { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
        { name: 'gender', label: 'Gender', type: 'choice', options: GENDERS },
        { name: 'status', label: 'Status', type: 'choice', options: ACCOUNT_STATUSES, required: true, start: 'Active', badge: true },
        { name: 'owner_id', label: 'Owner', type: 'lookup', object: 'users', nameField: 'owner_name', help: 'Leave empty to own it yourself.' },
      ] },
      { title: 'Contact', fields: [
        { name: 'email', label: 'Email', type: 'email', required: true, help: 'Appointment emails go here.' },
        { name: 'phone', label: 'Phone', type: 'phone', required: true },
        { name: 'second_phone', label: 'Second phone', type: 'phone' },
        { name: 'address', label: 'Address' },
        { name: 'city', label: 'City' },
        { name: 'country', label: 'Country' },
      ] },
      { title: 'Medical', fields: [
        { name: 'blood_type', label: 'Blood type', type: 'choice', options: BLOOD_TYPES },
        { name: 'allergies', label: 'Allergies', type: 'long' },
        { name: 'medical_notes', label: 'Medical notes', type: 'long', wide: true },
      ] },
      { title: 'Emergency contact and insurance', fields: [
        { name: 'emergency_contact_name', label: 'Emergency contact' },
        { name: 'emergency_contact_phone', label: 'Emergency phone', type: 'phone' },
        { name: 'insurance_provider', label: 'Insurance provider' },
        { name: 'insurance_policy_number', label: 'Policy number' },
      ] },
    ],
  },

  appointments: {
    key: 'appointments', one: 'Appointment', many: 'Appointments', color: 'bg-appointment', icon: 'appointment',
    adminOnly: false,
    number: 'appointment_number',
    searchHint: 'Number, client or doctor',
    columns: [
      { name: 'appointment_number', label: 'Number', sort: 'appointment_number', link: true },
      { name: 'date', label: 'Date', sort: 'starts_at', type: 'date' },
      { name: 'start_time', label: 'Time', type: 'span' },
      { name: 'account_name', label: 'Account', sort: 'account_name', type: 'record', object: 'accounts', idField: 'account_id' },
      { name: 'doctor_name', label: 'Doctor', sort: 'doctor_name', type: 'record', object: 'doctors', idField: 'doctor_id' },
      { name: 'type', label: 'Type', sort: 'type' },
      { name: 'status', label: 'Status', sort: 'status', type: 'badge' },
    ],
    filters: [
      { name: 'status', label: 'Status', options: APPOINTMENT_STATUSES },
      { name: 'type', label: 'Type', options: APPOINTMENT_TYPES },
      { name: 'from', label: 'From', type: 'date' },
      { name: 'to', label: 'To', type: 'date' },
    ],
    highlights: ['date', 'start_time', 'doctor_id', 'status'],
    sections: [
      { title: 'Appointment', fields: [
        { name: 'account_id', label: 'Account', type: 'lookup', object: 'accounts', nameField: 'account_name' },
        { name: 'doctor_id', label: 'Doctor', type: 'lookup', object: 'doctors', nameField: 'doctor_name' },
        { name: 'date', label: 'Date', type: 'date' },
        { name: 'start_time', label: 'Time', type: 'span' },
        { name: 'type', label: 'Type' },
        { name: 'status', label: 'Status', type: 'badge' },
        { name: 'room', label: 'Room' },
        { name: 'specialty', label: 'Specialty' },
        { name: 'reason', label: 'Reason', type: 'long', wide: true },
        { name: 'notes', label: 'Notes', type: 'long', wide: true },
        { name: 'cancellation_reason', label: 'Cancellation reason', type: 'long', wide: true, hideEmpty: true },
      ] },
    ],
  },

  doctors: {
    key: 'doctors', one: 'Doctor', many: 'Doctors', color: 'bg-doctor', icon: 'doctor',
    adminOnly: true,
    number: 'license_number',
    searchHint: 'Name, email, specialty or license',
    columns: [
      { name: 'name', label: 'Name', sort: 'name', link: true },
      { name: 'specialty', label: 'Specialty', sort: 'specialty' },
      { name: 'room', label: 'Room', sort: 'room' },
      { name: 'phone', label: 'Phone', type: 'phone' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'is_active', label: 'Status', type: 'active' },
    ],
    filters: [
      { name: 'specialty', label: 'Specialty', options: SPECIALTIES },
      { name: 'is_active', label: 'Status', options: yesNo },
    ],
    highlights: ['specialty', 'room', 'phone', 'is_active'],
    sections: [
      { title: 'Doctor', fields: [
        { name: 'first_name', label: 'First name', required: true },
        { name: 'last_name', label: 'Last name', required: true },
        { name: 'specialty', label: 'Specialty', type: 'choice', options: SPECIALTIES, required: true },
        { name: 'license_number', label: 'License number', required: true },
        { name: 'years_of_experience', label: 'Years of experience', type: 'number' },
        { name: 'is_active', label: 'Active', type: 'active', start: true, help: 'Inactive doctors can’t be booked.' },
      ] },
      { title: 'Contact and clinic', fields: [
        { name: 'email', label: 'Email', type: 'email', required: true, help: 'Appointment emails go here.' },
        { name: 'phone', label: 'Phone', type: 'phone' },
        { name: 'room', label: 'Room' },
        { name: 'consultation_fee', label: 'Consultation fee', type: 'number', step: '0.01' },
        { name: 'bio', label: 'Bio', type: 'long', wide: true },
      ] },
    ],
  },

  users: {
    key: 'users', one: 'User', many: 'Users', color: 'bg-user', icon: 'user',
    adminOnly: true,
    searchHint: 'Name, email or phone',
    columns: [
      { name: 'name', label: 'Name', sort: 'name', link: true },
      { name: 'email', label: 'Email', sort: 'email', type: 'email' },
      { name: 'role', label: 'Role', sort: 'role' },
      { name: 'last_login_at', label: 'Last login', sort: 'last_login_at', type: 'datetime' },
      { name: 'is_active', label: 'Status', type: 'active' },
    ],
    filters: [
      { name: 'role', label: 'Role', options: ROLES },
      { name: 'is_active', label: 'Status', options: yesNo },
    ],
    highlights: ['role', 'email', 'last_login_at', 'is_active'],
    sections: [
      { title: 'User', fields: [
        { name: 'first_name', label: 'First name', required: true },
        { name: 'last_name', label: 'Last name', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true, help: 'Used to log in.' },
        { name: 'phone', label: 'Phone', type: 'phone' },
        { name: 'password', label: 'Password', type: 'password', formOnly: true },
        { name: 'role', label: 'Role', type: 'choice', options: ROLES, required: true, start: 'Regular User' },
        { name: 'is_active', label: 'Active', type: 'active', start: true, help: 'Inactive users can’t log in.' },
        { name: 'last_login_at', label: 'Last login', type: 'datetime', readOnly: true },
      ] },
    ],
  },
};

export const allFields = (object) => object.sections.flatMap((section) => section.fields);
export const recordName = (object, record) => record.name ?? record[object.number];
export const canChange = (object, isAdmin) => isAdmin || !object.adminOnly;
