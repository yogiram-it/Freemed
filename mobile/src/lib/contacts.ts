export interface EmergencyContactInput {
  name: string;
  phone: string;
  relationship: string;
}

export interface EmergencyContactValidationErrors {
  name?: string;
  phone?: string;
  relationship?: string;
}

export interface EmergencyContactValidationResult {
  valid: boolean;
  errors: EmergencyContactValidationErrors;
  normalized: EmergencyContactInput;
}

export const DEFAULT_CONTACT_RELATIONSHIP = 'Emergency contact';

export function validateEmergencyContactInput(input: EmergencyContactInput): EmergencyContactValidationResult {
  const errors: EmergencyContactValidationErrors = {};
  const name = input.name.trim();
  const phone = input.phone.trim();
  const relationship = input.relationship.trim();

  if (!name) {
    errors.name = 'Contact name is required.';
  } else if (name.length < 2) {
    errors.name = 'Contact name must be at least 2 characters.';
  } else if (name.length > 100) {
    errors.name = 'Contact name must be 100 characters or fewer.';
  }

  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (!/^\+?[0-9()\-\s]+$/.test(phone)) {
    errors.phone = 'Phone number can only contain digits, spaces, +, -, and parentheses.';
  } else {
    const digitCount = phone.replace(/\D/g, '').length;
    if (digitCount < 7 || digitCount > 15) {
      errors.phone = 'Phone number must contain 7 to 15 digits.';
    }
  }

  if (relationship.length > 60) {
    errors.relationship = 'Relationship must be 60 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      name,
      phone,
      relationship: relationship || DEFAULT_CONTACT_RELATIONSHIP,
    },
  };
}

export function normalizePhoneForDialer(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}
