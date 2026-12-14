import { ProjectSchema, type ProjectConfig } from './project.schema';

/**
 * PROJECT PROFILE — edit this file (plus config/environments/* and src/app/*) to point the
 * framework at a different application. Nothing in the framework core is application-specific.
 *
 * Current application: banking platform (activates the `banking` pack: money in minor units,
 * money-conservation assertions, IBAN/IFSC formats, financial PII masking, banking rules for Claude Code).
 */
const project: ProjectConfig = ProjectSchema.parse({
  appName: 'Banking Platform',
  packs: ['banking'],

  tags: {
    // Your functional areas – keep in step with the OpenAPI tags (kebab-case).
    domains: ['accounts', 'customers', 'payments', 'cards', 'loans', 'beneficiaries', 'statements', 'auth'],
  },

  errorEnvelope: {
    codePath: 'code',
    messagePath: 'message',
    detailsPath: 'details',
    detailFieldKey: 'field',
  },

  sensitiveKeys: [],
  customFormats: {},

  brd: {
    idPatterns: [
      String.raw`\b(?:BRD|REQ|FR|NFR|BR|AC|US)-[A-Z]{2,6}-\d{1,4}(?:\.\d+)?\b`, // BRD-PAY-001, FR-ACC-3.1
      String.raw`\b(?:BRD|REQ|FR|NFR|BR|AC)-\d{1,4}(?:\.\d+)?\b`,                // FR-12
      String.raw`\b(?:FR|BR|NFR)\d{1,4}\b`,                                      // FR12
    ],
  },
});

export default project;
