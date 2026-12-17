import { config } from './config';

export type RequestInput = { subject: string; description: string; category: string };
export type RequestRow = RequestInput & { id: string; status: string; created_at: string };
export type Errors = Partial<Record<keyof RequestInput, string>>;
export const emptyInput: RequestInput = { subject: '', description: '', category: '' };
export function normalize(input: RequestInput): RequestInput {
  return { subject: input.subject.trim(), description: input.description.trim(), category: input.category };
}
export function validate(input: RequestInput): Errors {
  const value = normalize(input);
  const errors: Errors = {};
  if (!value.subject || Array.from(value.subject).length > config.subjectMax)
    errors.subject = `Enter a subject (1–${config.subjectMax} characters).`;
  if (!value.description || Array.from(value.description).length > config.descriptionMax)
    errors.description = `Enter a description (1–${config.descriptionMax} characters).`;
  if (!config.categories.includes(value.category)) errors.category = 'Choose a valid category.';
  return errors;
}
