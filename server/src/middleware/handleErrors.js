const uniqueErrors = {
  users_email_unique: ['email', 'Another user already has this email.'],
  doctors_email_unique: ['email', 'Another doctor already has this email.'],
  doctors_license_unique: ['license_number', 'Another doctor already has this license number.'],
};

const ruleErrors = {
  appointments_doctor_overlap: 'This doctor was just booked at that time. Please choose another time.',
  appointments_account_overlap: 'This account was just booked at that time. Please choose another time.',
  appointments_end_after_start: 'The end time must be after the start time.',
  appointments_same_day: 'The appointment must start and end on the same day.',
  appointments_opening_hours: 'Appointments must be between 8:00 AM and 6:00 PM.',
};

// Express needs all four arguments, even though next is not used.
export function handleErrors(error, req, res, next) {
  if (error.status && error.status < 500) {
    const message = error.type === 'entity.parse.failed' ? 'The request is not valid.' : error.message;
    return res.status(error.status).json({ message, fields: error.fields });
  }
  if (uniqueErrors[error.constraint]) {
    const [field, message] = uniqueErrors[error.constraint];
    return res.status(409).json({ message, fields: { [field]: message } });
  }
  if (ruleErrors[error.constraint]) return res.status(409).json({ message: ruleErrors[error.constraint] });
  if (error.code === '40P01') {
    return res.status(409).json({ message: 'Someone else saved at the same moment. Please try again.' });
  }
  if (error.code === '23503') {
    return res.status(409).json({ message: 'This record is linked to a record that is missing or still in use.' });
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
}
