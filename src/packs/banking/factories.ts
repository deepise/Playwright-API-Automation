import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { uniqueRef } from '../../data/factories';

/** Banking entity builders (examples for the banking app; real ones are generated into src/app/data). */
export interface CustomerDraft {
  externalRef: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  email: string;
  mobileNumber: string;
  address: { line1: string; city: string; postalCode: string; country: string };
}

export function customerDraft(prefix: string, overrides: Partial<CustomerDraft> = {}): CustomerDraft {
  return {
    externalRef: uniqueRef(prefix),
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    dateOfBirth: faker.date.birthdate({ min: 21, max: 70, mode: 'age' }).toISOString().slice(0, 10),
    email: `${prefix.toLowerCase()}+${randomUUID().slice(0, 8)}@example.test`,   // RFC 2606 test domain
    mobileNumber: `+9199${faker.string.numeric(8)}`,
    address: { line1: faker.location.streetAddress(), city: faker.location.city(), postalCode: faker.string.numeric(6), country: 'IN' },
    ...overrides,
  };
}

export interface AccountDraft {
  customerId: string;
  productCode: string;
  currency: string;
  nickname: string;
}

export function accountDraft(prefix: string, customerId: string, overrides: Partial<AccountDraft> = {}): AccountDraft {
  return { customerId, productCode: 'SAV-STD', currency: 'INR', nickname: uniqueRef(prefix), ...overrides };
}

